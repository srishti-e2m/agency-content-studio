"use client";
import { useCallback, useEffect, useState } from "react";
import { callTool, checkAuth, login, logout } from "../lib/api";
import { useClientSync } from "../hooks/useClientSync";
import Sidebar from "../components/Sidebar";
import HomeView from "../components/HomeView";
import BrandWorkspace from "../components/BrandWorkspace";
import IntegrationsView from "../components/IntegrationsView";
import ClientModal from "../components/ClientModal";

const DEFAULT_BRIEF = {
  mode: "structured",
  platform: "instagram",
  contentType: "social post",
  objective: "engagement",
  mainMessage: "",
  offer: "",
  dates: "",
  location: "",
  extra: "",
  freePrompt: "",
};

function makeEmptyWorkspace() {
  return { brief: { ...DEFAULT_BRIEF }, post: null, campaignClarifications: [] };
}

function buildRequestFromBrief(brief) {
  if (brief.mode === "freetext") {
    return { request: brief.freePrompt.trim(), campaignDetails: "" };
  }
  const details = [
    brief.offer ? `Offer/Price: ${brief.offer.trim()}` : "",
    brief.dates ? `Dates/Hours: ${brief.dates.trim()}` : "",
    brief.location ? `Location: ${brief.location.trim()}` : "",
    brief.extra ? `Notes: ${brief.extra.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" | ");
  return { request: brief.mainMessage.trim(), campaignDetails: details };
}

export default function Home() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [passInput, setPassInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  const [view, setView] = useState("home"); // home | studio | integrations
  const [activeClientId, setActiveClientId] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [liveSync, setLiveSync] = useState(true);

  // Per-client workspace state so switching clients or syncing NEVER deletes or leaks drafts
  const [workspaceByClient, setWorkspaceByClient] = useState({});
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState(null);

  const [modal, setModal] = useState({ open: false, mode: "create", initial: null, error: "" });

  const handleUnauthorized = useCallback(() => {
    setAuthenticated(false);
  }, []);

  useEffect(() => {
    checkAuth()
      .then((res) => setAuthenticated(Boolean(res?.authenticated)))
      .catch(() => setAuthenticated(false))
      .finally(() => setAuthChecked(true));
  }, []);

  const {
    liveClients,
    profilesByClient,
    missingClients,
    connectionState,
    syncError,
    lastSynced,
    syncNow,
  } = useClientSync({
    authenticated,
    activeClientId: view === "studio" ? activeClientId : "",
    liveSync,
    onUnauthorized: handleUnauthorized,
  });

  // Unsaved-change protection if user has an unapproved edited draft
  useEffect(() => {
    const hasUnsaved = Object.values(workspaceByClient).some(
      (ws) => ws?.post && !ws.post.approved && ws.post.needsRevalidation
    );
    if (!hasUnsaved) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [workspaceByClient]);

  async function handleSignIn(e) {
    e.preventDefault();
    if (!passInput.trim()) return;
    setAuthBusy(true);
    setAuthError("");
    try {
      await login(passInput.trim());
      setPassInput("");
      setAuthenticated(true);
    } catch (err) {
      setAuthError(err.message || "Invalid studio password.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    await logout();
    setAuthenticated(false);
    setView("home");
  }

  function openClient(cid) {
    setActiveClientId(cid);
    setView("studio");
    setBanner(null);
  }

  const currentWs = workspaceByClient[activeClientId] || makeEmptyWorkspace();

  function updateBrief(nextBrief) {
    setWorkspaceByClient((prev) => ({
      ...prev,
      [activeClientId]: { ...(prev[activeClientId] || makeEmptyWorkspace()), brief: nextBrief },
    }));
  }

  async function handleGenerate(extraTemporaryClarification = "") {
    const targetId = activeClientId;
    const ws = workspaceByClient[targetId] || makeEmptyWorkspace();
    const { request, campaignDetails } = buildRequestFromBrief(ws.brief);
    const nextClarifications = extraTemporaryClarification
      ? [...(ws.campaignClarifications || []), extraTemporaryClarification]
      : ws.campaignClarifications || [];
    const combinedDetails = [campaignDetails, ...nextClarifications].filter(Boolean).join(" | ");
    if (!request) return;

    setBusy(true);
    setBanner(null);
    try {
      const res = await callTool("create_post", {
        client_id: targetId,
        request,
        platform: ws.brief.platform,
        content_type: ws.brief.contentType,
        objective: ws.brief.objective,
        campaign_details: combinedDetails,
      });
      setWorkspaceByClient((prev) => ({
        ...prev,
        [targetId]: {
          ...(prev[targetId] || makeEmptyWorkspace()),
          campaignClarifications: nextClarifications,
          post: {
            ...res,
            request,
            campaignDetails: combinedDetails,
            platform: ws.brief.platform,
            contentType: ws.brief.contentType,
            needsRevalidation: false,
            approved: false,
          },
        },
      }));
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  function handleEditDraft(newText) {
    const targetId = activeClientId;
    setWorkspaceByClient((prev) => {
      const ws = prev[targetId];
      if (!ws?.post) return prev;
      return {
        ...prev,
        [targetId]: {
          ...ws,
          post: { ...ws.post, draft: newText, needsRevalidation: true, approved: false },
        },
      };
    });
  }

  async function handleRecheck() {
    const targetId = activeClientId;
    const ws = workspaceByClient[targetId];
    if (!ws?.post) return;
    setBusy(true);
    setBanner(null);
    try {
      const check = await callTool("validate_draft", {
        client_id: targetId,
        draft: ws.post.draft,
        request: ws.post.request || "",
        platform: ws.post.platform || "general",
        campaign_details: ws.post.campaignDetails || "",
      });
      setWorkspaceByClient((prev) => {
        const cur = prev[targetId];
        if (!cur?.post) return prev;
        return {
          ...prev,
          [targetId]: {
            ...cur,
            post: {
              ...cur.post,
              validation_status: check.validation_status,
              rule_results: check.rule_results,
              unresolved_issues: check.issues,
              follow_up: check.follow_up,
              needsRevalidation: false,
            },
          },
        };
      });
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleAnswerFollowUp(answer, savePermanently) {
    const targetId = activeClientId;
    const ws = workspaceByClient[targetId];
    if (!ws?.post) return;
    if (savePermanently) {
      setBusy(true);
      try {
        await callTool("review_post", {
          client_id: targetId,
          draft: ws.post.draft,
          approved: false,
          fact: answer,
          fact_source: "follow-up clarification",
          platform: ws.post.platform,
        });
        await syncNow(targetId, { quiet: true });
      } catch (err) {
        setBanner({ type: "error", text: err.message });
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    await handleGenerate(savePermanently ? "" : answer);
  }

  async function handleReview(approved, feedback) {
    const targetId = activeClientId;
    const ws = workspaceByClient[targetId];
    if (!ws?.post) return;
    setBusy(true);
    setBanner(null);
    try {
      const msg = await callTool("review_post", {
        client_id: targetId,
        draft: ws.post.draft,
        approved,
        feedback,
        platform: ws.post.platform,
      });
      setWorkspaceByClient((prev) => {
        const cur = prev[targetId];
        if (!cur?.post) return prev;
        return {
          ...prev,
          [targetId]: {
            ...cur,
            post: approved ? { ...cur.post, approved: true } : cur.post,
          },
        };
      });
      await syncNow(targetId, { quiet: true });
      setBanner({
        type: "info",
        text: approved
          ? msg === "Already approved."
            ? "This draft version was already approved."
            : "Draft approved and saved to client history."
          : "Revision requested. Editorial preference saved.",
      });
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveFeedback(feedback) {
    const targetId = activeClientId;
    setBusy(true);
    try {
      await callTool("remove_feedback", { client_id: targetId, feedback });
      await syncNow(targetId, { quiet: true });
    } catch (err) {
      setBanner({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveClient(payload) {
    setBusy(true);
    setModal((m) => ({ ...m, error: "" }));
    try {
      await callTool("add_client", payload);
      setModal({ open: false, mode: "create", initial: null, error: "" });
      setActiveClientId(payload.client_id);
      setView("studio");
      await syncNow(payload.client_id);
      setBanner({ type: "info", text: `Saved ${payload.name}.` });
    } catch (err) {
      setModal((m) => ({ ...m, error: err.message || "Could not save client." }));
    } finally {
      setBusy(false);
    }
  }

  if (!authChecked) {
    return (
      <div className="lock-page">
        <div className="lock-card">
          <div className="muted">Checking studio session…</div>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="lock-page">
        <form className="lock-card" onSubmit={handleSignIn}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
            <div className="studio-seal" aria-hidden="true">A</div>
            <div>
              <div className="studio-name" style={{ color: "var(--ink)", fontSize: 18 }}>Agency Content Studio</div>
              <div className="muted">Editorial Brand &amp; Copy Workspace</div>
            </div>
          </div>
          {authError && (
            <div className="alert alert-error" role="alert">
              <span>{authError}</span>
            </div>
          )}
          <label className="field">
            <span className="field-label">Studio Password</span>
            <input
              className="input"
              type="password"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              placeholder="Enter studio password"
              autoFocus
            />
          </label>
          <button className="btn btn-primary" style={{ width: "100%" }} type="submit" disabled={authBusy || !passInput.trim()}>
            {authBusy ? "Signing in…" : "Sign In"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="shell">
      <Sidebar
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        view={view}
        onSelectHome={() => setView("home")}
        liveClients={liveClients}
        activeClientId={activeClientId}
        onSelectClient={openClient}
        onNewClient={() => setModal({ open: true, mode: "create", initial: null, error: "" })}
        onSelectTemplate={(t) => setModal({ open: true, mode: "create", initial: t, error: "" })}
        onOpenIntegrations={() => setView("integrations")}
        onLock={handleSignOut}
        connectionState={connectionState}
      />

      <div className="stage">
        <div className="topbar mobile-only" style={{ justifyContent: "space-between" }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
          >
            ☰ Menu
          </button>
          <span style={{ fontFamily: "var(--serif)", fontWeight: 700 }}>Agency Studio</span>
          <span className="pill">{connectionState}</span>
        </div>

        {banner && (
          <div className="workspace" style={{ paddingBottom: 0 }}>
            <div className={`alert ${banner.type === "error" ? "alert-error" : "alert-info"}`} role="status">
              <span>{banner.text}</span>
              <button type="button" className="icon-btn" aria-label="Dismiss message" onClick={() => setBanner(null)}>
                ×
              </button>
            </div>
          </div>
        )}

        {view === "home" && (
          <HomeView
            liveClients={liveClients}
            profilesByClient={profilesByClient}
            connectionState={connectionState}
            onOpenClient={openClient}
            onNewClient={() => setModal({ open: true, mode: "create", initial: null, error: "" })}
            onUseTemplate={(t) => setModal({ open: true, mode: "create", initial: t, error: "" })}
            onOpenIntegrations={() => setView("integrations")}
          />
        )}

        {view === "studio" && activeClientId && (
          <BrandWorkspace
            key={activeClientId}
            clientId={activeClientId}
            profile={profilesByClient[activeClientId]}
            missing={Boolean(missingClients[activeClientId])}
            workspace={currentWs}
            busy={busy}
            connectionState={connectionState}
            lastSynced={lastSynced}
            onBackHome={() => setView("home")}
            onSyncNow={() => syncNow(activeClientId)}
            onEditBrand={() => {
              const prof = profilesByClient[activeClientId];
              setModal({
                open: true,
                mode: "edit",
                initial: { ...prof, client_id: activeClientId },
                error: "",
              });
            }}
            onCreateMissing={() =>
              setModal({ open: true, mode: "create", initial: { client_id: activeClientId }, error: "" })
            }
            onUpdateBrief={updateBrief}
            onGenerate={() => handleGenerate("")}
            onEditDraft={handleEditDraft}
            onRecheck={handleRecheck}
            onAnswerFollowUp={handleAnswerFollowUp}
            onReview={handleReview}
            onRemoveFeedback={handleRemoveFeedback}
          />
        )}

        {view === "integrations" && (
          <IntegrationsView
            connectionState={connectionState}
            syncError={syncError}
            lastSynced={lastSynced}
            liveSync={liveSync}
            onToggleLiveSync={() => setLiveSync((v) => !v)}
            onSyncNow={() => syncNow(activeClientId)}
            onBackHome={() => setView("home")}
          />
        )}
      </div>

      <ClientModal
        open={modal.open}
        mode={modal.mode}
        initialData={modal.initial}
        busy={busy}
        error={modal.error}
        onClose={() => setModal({ open: false, mode: "create", initial: null, error: "" })}
        onSubmit={handleSaveClient}
      />
    </div>
  );
}
