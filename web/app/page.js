"use client";
import { useEffect, useMemo, useState } from "react";

const SAMPLE_CLIENTS = [
  {
    client_id: "chai-corner",
    name: "Chai Corner",
    category: "Cafe & Tea Bar",
    color: "#c84b31",
    tone: "warm, witty, cozy",
    audience: "college students and remote workers",
    rules: ["no corporate jargon", "max 2 emojis", "include a question at the end"],
  },
  {
    client_id: "bloom-bakery",
    name: "Bloom Bakery",
    category: "Artisan Bakery",
    color: "#b45309",
    tone: "playful, bright, neighborhood-friendly",
    audience: "local families and weekend brunch lovers",
    rules: ["never use hashtags", "max 1 emoji", "mention sourdough"],
  },
  {
    client_id: "pulse-fitness",
    name: "Pulse Fitness",
    category: "Boutique Gym",
    color: "#2a6f4e",
    tone: "energetic, direct, motivating",
    audience: "busy young professionals",
    rules: ["keep under 45 words", "include a clear CTA", "no cliché hustle quotes"],
  },
  {
    client_id: "luma-skincare",
    name: "Luma Skincare",
    category: "Clean Beauty",
    color: "#6d4c7d",
    tone: "calm, science-backed, minimal",
    audience: "skincare-conscious millennials",
    rules: ["never make medical claims", "max 1 emoji", "highlight ingredients"],
  },
  {
    client_id: "orbit-saas",
    name: "Orbit SaaS",
    category: "B2B Productivity",
    color: "#264653",
    tone: "sharp, clear, zero-fluff",
    audience: "startup founders and product teams",
    rules: ["no exclamation marks", "no emojis", "lead with one concrete benefit"],
  },
  {
    client_id: "tamarind-kitchen",
    name: "Tamarind Kitchen",
    category: "Modern Indian Bistro",
    color: "#9b2226",
    tone: "inviting, sensory, storytelling",
    audience: "foodies and date-night diners",
    rules: ["describe aroma or texture", "max 2 emojis", "never invent prices or hours"],
  },
];

const PRESETS = [
  "Write a rainy-day Instagram post",
  "Write a New Year celebration post",
  "Write a weekend customer spotlight",
  "Write a product launch teaser",
  "Write a festive offer post",
];

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

function avatarColor(id) {
  const found = SAMPLE_CLIENTS.find((c) => c.client_id === id);
  if (found) return found.color;
  const palette = ["#c84b31", "#2a6f4e", "#264653", "#b45309", "#6d4c7d", "#9b2226"];
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return palette[sum % palette.length];
}

function countEmojis(text) {
  const matches = text.match(/\p{Extended_Pictographic}/gu);
  return matches ? matches.length : 0;
}

function countWords(text) {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

function checkRuleLocally(rule, text) {
  const r = rule.toLowerCase();
  const emojis = countEmojis(text);
  const words = countWords(text);

  const maxEmoji = r.match(/max\s+(\d+)\s+emoji/);
  if (maxEmoji) return emojis <= Number(maxEmoji[1]);
  if (r.includes("no emoji")) return emojis === 0;
  if (r.includes("never use hashtags") || r.includes("no hashtag")) return !/#\w+/.test(text);
  if (r.includes("no exclamation")) return !text.includes("!");
  if (r.includes("question at the end")) return text.trim().endsWith("?") || /\?[\s\p{Extended_Pictographic}]*$/u.test(text.trim());
  const maxWords = r.match(/under\s+(\d+)\s+words/);
  if (maxWords) return words <= Number(maxWords[1]);
  return null; // semantic rule checked by Gemini
}

export default function Home() {
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [passInput, setPassInput] = useState("");

  const [roster, setRoster] = useState(SAMPLE_CLIENTS);
  const [view, setView] = useState("home"); // home | studio
  const [search, setSearch] = useState("");
  const [clientId, setClientId] = useState("chai-corner");
  const [customId, setCustomId] = useState("");

  const [profile, setProfile] = useState(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [savedMap, setSavedMap] = useState({});
  const [lastSynced, setLastSynced] = useState("");

  const [ask, setAsk] = useState("");
  const [genStep, setGenStep] = useState(0); // 0 idle, 1 recall, 2 write, 3 check
  const [post, setPost] = useState(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [previewMode, setPreviewMode] = useState("instagram"); // instagram | linkedin | raw
  const [note, setNote] = useState("");
  const [followUpAnswer, setFollowUpAnswer] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState("");
  const [liveSync, setLiveSync] = useState(true);
  const [history, setHistory] = useState([]);

  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ client_id: "", name: "", tone: "", audience: "", rules: "" });

  useEffect(() => {
    const savedPass = sessionStorage.getItem("studio_password");
    if (savedPass) {
      setPassword(savedPass);
      setUnlocked(true);
    }
    try {
      const extra = JSON.parse(localStorage.getItem("studio_extra_clients") || "[]");
      if (Array.isArray(extra) && extra.length) {
        setRoster((prev) => {
          const ids = new Set(prev.map((c) => c.client_id));
          return [...prev, ...extra.filter((c) => !ids.has(c.client_id))];
        });
      }
    } catch {}
  }, []);

  const filteredRoster = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      (c) =>
        c.client_id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        (c.category || "").toLowerCase().includes(q)
    );
  }, [roster, search]);

  const activeMeta = useMemo(
    () => roster.find((c) => c.client_id === clientId) || { client_id: clientId, name: clientId, category: "Client" },
    [roster, clientId]
  );

  function rememberCustomClient(entry) {
    setRoster((prev) => {
      const exists = prev.some((c) => c.client_id === entry.client_id);
      const next = exists
        ? prev.map((c) => (c.client_id === entry.client_id ? { ...c, ...entry } : c))
        : [...prev, entry];
      const extras = next.filter((c) => !SAMPLE_CLIENTS.some((s) => s.client_id === c.client_id));
      localStorage.setItem("studio_extra_clients", JSON.stringify(extras));
      return next;
    });
  }

  async function call(tool, args, targetId = clientId, pw = password) {
    setBusy(true);
    try {
      const res = await fetch("/api/tool", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-app-password": pw },
        body: JSON.stringify({ tool, args: { client_id: targetId.trim(), ...args } }),
      });
      const text = await res.text();
      let body = {};
      try {
        body = JSON.parse(text);
      } catch {
        throw new Error("Unexpected server response.");
      }
      if (!res.ok) {
        if (res.status === 401) {
          sessionStorage.removeItem("studio_password");
          setUnlocked(false);
        }
        throw new Error(body.error || "Request failed.");
      }
      return body.data;
    } finally {
      setBusy(false);
    }
  }

  async function loadClient(cid = clientId, pw = password, openStudio = true) {
    const clean = cid.trim();
    if (!clean) return;
    setClientId(clean);
    if (openStudio) setView("studio");
    setPost(null);
    setEditingDraft(false);
    setProfileMissing(false);
    setStatus({ type: "info", text: `Syncing ${clean} via MCP…` });
    try {
      const data = await call("get_client", {}, clean, pw);
      setProfile(data);
      setSavedMap((m) => ({ ...m, [clean]: true }));
      rememberCustomClient({ client_id: clean, name: data.name || clean });
      setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
      setStatus(null);
    } catch (e) {
      setProfile(null);
      if ((e.message || "").includes("Unknown client")) {
        setProfileMissing(true);
        setSavedMap((m) => ({ ...m, [clean]: false }));
        setStatus(null);
      } else {
        setStatus({ type: "error", text: e.message });
      }
    }
  }

  useEffect(() => {
    if (unlocked && password) {
      loadClient(clientId, password);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked]);

  useEffect(() => {
    if (!unlocked || !password) return;
    const onFocus = () => {
      if (!busy && !modalOpen && !editingDraft) loadClient(clientId, password);
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlocked, password, clientId, busy, modalOpen, editingDraft]);

  // Real-time 2-way MCP polling for side-by-side Claude + Web demo
  useEffect(() => {
    if (!unlocked || !password || !liveSync) return;
    const id = setInterval(async () => {
      if (busy || modalOpen || editingDraft) return;
      try {
        const res = await fetch("/api/tool", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-app-password": password },
          body: JSON.stringify({ tool: "get_client", args: { client_id: clientId } }),
        });
        if (!res.ok) return;
        const body = await res.json();
        if (body?.data) {
          setProfile(body.data);
          setProfileMissing(false);
          setSavedMap((m) => ({ ...m, [clientId]: true }));
          setLastSynced(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }));
        }
      } catch {}
    }, 5000);
    return () => clearInterval(id);
  }, [unlocked, password, liveSync, clientId, busy, modalOpen, editingDraft]);

  async function handleUnlock(e) {
    e.preventDefault();
    if (!passInput.trim()) return;
    setStatus({ type: "info", text: "Verifying studio access…" });
    try {
      await call("get_client", {}, clientId, passInput.trim());
      sessionStorage.setItem("studio_password", passInput.trim());
      setPassword(passInput.trim());
      setUnlocked(true);
      setStatus(null);
    } catch (err) {
      if ((err.message || "").includes("Unknown client")) {
        sessionStorage.setItem("studio_password", passInput.trim());
        setPassword(passInput.trim());
        setUnlocked(true);
        setStatus(null);
      } else {
        setStatus({ type: "error", text: err.message });
      }
    }
  }

  function handleLock() {
    sessionStorage.removeItem("studio_password");
    setPassword("");
    setPassInput("");
    setUnlocked(false);
    setProfile(null);
    setPost(null);
    setStatus(null);
  }

  async function seedClient(sample) {
    setStatus({ type: "info", text: `Initializing ${sample.name} in Supermemory…` });
    try {
      await call(
        "add_client",
        { name: sample.name, tone: sample.tone, audience: sample.audience, rules: sample.rules },
        sample.client_id
      );
      await loadClient(sample.client_id);
      setStatus({ type: "info", text: `${sample.name} is ready in Supermemory.` });
    } catch (e) {
      setStatus({ type: "error", text: e.message });
    }
  }

  async function seedAllSamples() {
    setStatus({ type: "info", text: "Syncing all 6 agency clients to Supermemory…" });
    try {
      for (const s of SAMPLE_CLIENTS) {
        await call("add_client", { name: s.name, tone: s.tone, audience: s.audience, rules: s.rules }, s.client_id);
        setSavedMap((m) => ({ ...m, [s.client_id]: true }));
      }
      await loadClient(clientId);
      setStatus({ type: "info", text: "All 6 agency clients are live in Supermemory." });
    } catch (e) {
      setStatus({ type: "error", text: e.message });
    }
  }

  async function handleDraft() {
    if (!ask.trim()) return;
    setPost(null);
    setEditingDraft(false);
    setCopied(false);
    setGenStep(1);
    const t1 = setTimeout(() => setGenStep(2), 900);
    const t2 = setTimeout(() => setGenStep(3), 2400);
    try {
      const data = await call("create_post", { request: ask });
      if (data?.draft) {
        setPost({ ...data, client: clientId, request: ask });
        setStatus(null);
      } else {
        setStatus({ type: "error", text: "No draft returned." });
      }
    } catch (e) {
      setStatus({ type: "error", text: e.message });
    } finally {
      clearTimeout(t1);
      clearTimeout(t2);
      setGenStep(0);
    }
  }

  async function handleReview(approved) {
    if (!post) return;
    setStatus({ type: "info", text: approved ? "Saving approved post & feedback to Supermemory…" : "Saving feedback…" });
    try {
      await call("review_post", { draft: post.draft, approved, feedback: note.trim() });
      setHistory((prev) => [
        {
          client: post.client,
          name: profile?.name || post.client,
          draft: post.draft,
          approved,
          feedback: note.trim(),
          at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
        ...prev.slice(0, 7),
      ]);
      setPost(null);
      setEditingDraft(false);
      setNote("");
      await loadClient(clientId);
      setStatus({
        type: "info",
        text: approved ? "Approved and stored in Supermemory." : "Rejected. Feedback saved for future drafts.",
      });
    } catch (e) {
      setStatus({ type: "error", text: e.message });
    }
  }

  async function handleAnswerFollowUp() {
    if (!post || !followUpAnswer.trim()) return;
    const answer = followUpAnswer.trim();
    setStatus({ type: "info", text: "Saving answer to Brand Rulebook & redrafting…" });
    try {
      await call("review_post", { draft: post.draft, approved: false, feedback: answer });
      setFollowUpAnswer("");
      await loadClient(clientId, password, true);
      const redraft = await call("create_post", { request: post.request || ask });
      if (redraft?.draft) {
        setPost({ ...redraft, client: clientId, request: post.request || ask });
        setStatus({ type: "info", text: "Saved to Brand Rulebook and regenerated draft!" });
      }
    } catch (e) {
      setStatus({ type: "error", text: e.message });
    }
  }
  async function handleRemoveFeedback(feedback) {
    setStatus({ type: "info", text: "Removing feedback…" });
    try {
      await call("remove_feedback", { feedback });
      await loadClient(clientId);
      setStatus({ type: "info", text: "Feedback removed." });
    } catch (e) {
      setStatus({ type: "error", text: e.message });
    }
  }

  function openNewClientModal() {
    setForm({ client_id: "", name: "", tone: "", audience: "", rules: "" });
    setModalOpen(true);
  }

  function openEditClientModal() {
    const sample = SAMPLE_CLIENTS.find((s) => s.client_id === clientId);
    setForm({
      client_id: clientId,
      name: profile?.name || sample?.name || "",
      tone: profile?.tone || sample?.tone || "",
      audience: profile?.audience || sample?.audience || "",
      rules: (profile?.rules || sample?.rules || []).join("\n"),
    });
    setModalOpen(true);
  }

  async function handleSaveClient(e) {
    e.preventDefault();
    const target = form.client_id.trim();
    if (!target || !form.name.trim() || !form.tone.trim() || !form.audience.trim()) return;
    const rules = form.rules.split("\n").map((r) => r.trim()).filter(Boolean);
    setStatus({ type: "info", text: `Saving ${form.name}…` });
    try {
      await call(
        "add_client",
        { name: form.name.trim(), tone: form.tone.trim(), audience: form.audience.trim(), rules },
        target
      );
      setModalOpen(false);
      rememberCustomClient({ client_id: target, name: form.name.trim(), category: "Custom Brand" });
      await loadClient(target);
      setStatus({ type: "info", text: `Saved ${form.name}.` });
    } catch (err) {
      setStatus({ type: "error", text: err.message });
    }
  }

  async function copyDraft() {
    if (!post?.draft) return;
    await navigator.clipboard.writeText(post.draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function copyClaudePrompt(label, text) {
    await navigator.clipboard.writeText(text);
    setCopiedPrompt(label);
    setTimeout(() => setCopiedPrompt(""), 1800);
  }

  function claudeUrl(prompt) {
    return `https://claude.ai/new?q=${encodeURIComponent(prompt)}`;
  }

  if (!unlocked) {
    return (
      <div className="lock-page">
        <form className="lock-card" onSubmit={handleUnlock}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
            <div className="studio-seal">A</div>
            <div>
              <div className="studio-name" style={{ color: "#161513", fontSize: 18 }}>Agency Content Studio</div>
              <div className="muted">Editorial AI Workbench · LangGraph &amp; Supermemory</div>
            </div>
          </div>
          {status && <div className={`alert ${status.type === "error" ? "alert-error" : "alert-info"}`}>{status.text}</div>}
          <label className="field">
            <span className="field-label">Studio Access Password</span>
            <input
              className="input"
              type="password"
              value={passInput}
              onChange={(e) => setPassInput(e.target.value)}
              placeholder="Enter APP_PASSWORD"
              autoFocus
            />
          </label>
          <button className="btn btn-primary" style={{ width: "100%" }} type="submit" disabled={busy || !passInput.trim()}>
            {busy ? "Connecting…" : "Enter Studio"}
          </button>
        </form>
      </div>
    );
  }

  const sampleMatch = SAMPLE_CLIENTS.find((s) => s.client_id === clientId);

  return (
    <div className="shell">
      {/* LEFT RAIL */}
      <aside className="rail">
        <div className="studio-mark">
          <div className="studio-seal">A</div>
          <div>
            <div className="studio-name">Agency Studio</div>
            <div className="studio-sub">Brand Memory &amp; Copy</div>
          </div>
        </div>

        <button
          type="button"
          className={`roster-btn ${view === "home" ? "active" : ""}`}
          onClick={() => setView("home")}
        >
          <div className="avatar" style={{ background: "#2d2a26" }}>⌂</div>
          <div className="roster-info">
            <div className="roster-name">Agency Home</div>
            <div className="roster-sub">All clients &amp; overview</div>
          </div>
        </button>

        <input
          className="rail-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter brands…"
        />

        <div className="rail-section">
          <span>Roster ({filteredRoster.length})</span>
          <button
            type="button"
            className="btn btn-rail btn-sm"
            style={{ padding: "2px 8px", fontSize: 11 }}
            onClick={openNewClientModal}
            disabled={busy}
          >
            + New
          </button>
        </div>

        <div className="roster">
          {filteredRoster.map((c) => (
            <button
              key={c.client_id}
              type="button"
              className={`roster-btn ${view === "studio" && c.client_id === clientId ? "active" : ""}`}
              onClick={() => loadClient(c.client_id)}
              disabled={busy}
            >
              <div className="avatar" style={{ background: avatarColor(c.client_id) }}>
                {initials(c.name)}
              </div>
              <div className="roster-info">
                <div className="roster-name">{c.name}</div>
                <div className="roster-sub">
                  <span className={`status-dot ${savedMap[c.client_id] ? "live" : ""}`} />
                  <span>{c.category || c.client_id}</span>
                </div>
              </div>
            </button>
          ))}
        </div>

        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (customId.trim()) {
              loadClient(customId.trim());
              setCustomId("");
            }
          }}
        >
          <input
            className="rail-search"
            style={{ flex: 1 }}
            value={customId}
            onChange={(e) => setCustomId(e.target.value)}
            placeholder="Load client_id…"
            disabled={busy}
          />
          <button className="btn btn-rail btn-sm" type="submit" disabled={busy || !customId.trim()}>
            Load
          </button>
        </form>

        <div className="rail-footer">
          <button className="btn btn-rail btn-sm" onClick={seedAllSamples} disabled={busy}>
            Sync All 6 Sample Brands
          </button>
          <button className="btn btn-rail btn-sm" onClick={handleLock}>
            Lock Studio
          </button>
        </div>
      </aside>

      {/* MAIN STAGE */}
      <div className="stage">
        {view === "home" ? (
          <>
            <header className="topbar">
              <div className="client-banner">
                <div className="studio-seal">A</div>
                <div>
                  <h1>Agency Content Studio</h1>
                  <div className="muted">Home · {roster.length} brand workspaces</div>
                </div>
              </div>
              <div className="row">
                <div className="mcp-status">
                  <span className="mcp-pulse" />
                  2-Way MCP: Web ⇄ Railway ⇄ Claude
                </div>
                <button className="btn btn-secondary btn-sm" onClick={seedAllSamples} disabled={busy}>
                  Sync All 6 Brands
                </button>
                <button className="btn btn-secondary btn-sm" onClick={openNewClientModal} disabled={busy}>
                  + New Brand
                </button>
                <a className="btn btn-primary btn-sm" href="https://claude.ai/new" target="_blank" rel="noreferrer">
                  Open Claude ↗
                </a>
              </div>
            </header>

            <main className="workspace">
              {status && (
                <div className={`alert ${status.type === "error" ? "alert-error" : "alert-info"}`} role="status">
                  <span>{status.text}</span>
                  <button className="icon-btn" onClick={() => setStatus(null)}>×</button>
                </div>
              )}

              <section className="hero">
                <div className="hero-eyebrow">Digital Agency Workbench</div>
                <h1>Brand-aware copy that never forgets client feedback.</h1>
                <p>
                  Every client lives in its own isolated Supermemory v5 namespace. Draft posts through our LangGraph quality loop here, or work directly inside Claude—both stay synced in real time through the same Railway MCP server.
                </p>
                <div className="row">
                  <button className="btn btn-primary" onClick={() => loadClient(clientId)}>
                    Open {activeMeta.name} Studio →
                  </button>
                  <button className="btn btn-secondary" onClick={seedAllSamples} disabled={busy}>
                    Initialize All 6 Sample Brands
                  </button>
                  <a
                    className="btn btn-secondary"
                    href={claudeUrl(`Use Agency Content Studio to list or inspect ${clientId} and draft a post.`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Use in Claude ↗
                  </a>
                </div>

                <div className="stat-strip">
                  <div className="stat-item">
                    <div className="stat-k">Workflow Engine</div>
                    <div className="stat-v">LangGraph (Max 2 Rewrites)</div>
                  </div>
                  <div className="stat-item">
                    <div className="stat-k">Long-Term Memory</div>
                    <div className="stat-v">Supermemory v5 Namespaces</div>
                  </div>
                  <div className="stat-item">
                    <div className="stat-k">2-Way Integration</div>
                    <div className="stat-v">FastMCP ⇄ Claude &amp; Web</div>
                  </div>
                </div>
              </section>

              <div className="card-head" style={{ marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontFamily: "var(--serif)", fontSize: 19 }}>Client Brand Workspaces</h2>
                <span className="muted">Click any brand to open its studio</span>
              </div>

              <div className="brand-grid">
                {filteredRoster.map((c) => (
                  <div className="brand-card" key={c.client_id}>
                    <div>
                      <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                        <div className="row">
                          <div className="avatar" style={{ background: avatarColor(c.client_id) }}>
                            {initials(c.name)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 15 }}>{c.name}</div>
                            <div className="muted" style={{ fontSize: 11.5 }}>{c.category || c.client_id}</div>
                          </div>
                        </div>
                        <span className={`pill ${savedMap[c.client_id] ? "pill-sage" : ""}`}>
                          {savedMap[c.client_id] ? "Live" : "Starter"}
                        </span>
                      </div>

                      {c.tone && (
                        <div className="muted" style={{ marginBottom: 8 }}>
                          <b>Tone:</b> {c.tone}
                        </div>
                      )}
                      {(c.rules || []).length > 0 && (
                        <div className="chips" style={{ marginBottom: 0 }}>
                          {c.rules.slice(0, 3).map((r) => (
                            <span className="pill" key={r}>{r}</span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="row" style={{ justifyContent: "space-between", paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                      <button className="btn btn-primary btn-sm" onClick={() => loadClient(c.client_id)} disabled={busy}>
                        Open Studio →
                      </button>
                      <a
                        className="btn btn-secondary btn-sm"
                        href={claudeUrl(`Use Agency Content Studio to write a post for ${c.client_id}.`)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Claude ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </main>
          </>
        ) : (
          <>
        <header className="topbar">
          <div className="client-banner">
            <button className="btn btn-secondary btn-sm" onClick={() => setView("home")}>
              ← Home
            </button>
            <div className="avatar" style={{ background: avatarColor(clientId), width: 38, height: 38, fontSize: 15 }}>
              {initials(profile?.name || activeMeta.name)}
            </div>
            <div>
              <h1>{profile?.name || activeMeta.name}</h1>
              <div className="muted">
                <code>{clientId}</code> · {activeMeta.category || "Brand Workspace"}
                {lastSynced ? ` · Synced ${lastSynced}` : ""}
              </div>
            </div>
          </div>

          <div className="row">
            <div className="mcp-status">
              <span className="mcp-pulse" />
              2-Way MCP: Web ⇄ Railway ⇄ Claude
            </div>
            <button
              type="button"
              className={`btn btn-sm ${liveSync ? "btn-sage" : "btn-secondary"}`}
              onClick={() => setLiveSync((v) => !v)}
              title="Automatically sync changes made in Claude every 5 seconds"
            >
              {liveSync ? "Live Sync: ON" : "Live Sync: OFF"}
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => loadClient(clientId)} disabled={busy}>
              Sync Now
            </button>
            <a
              className="btn btn-primary btn-sm"
              href={claudeUrl(`Use Agency Content Studio to inspect ${clientId} and help me write a post.`)}
              target="_blank"
              rel="noreferrer"
            >
              Open in Claude ↗
            </a>
            {profile && (
              <button className="btn btn-secondary btn-sm" onClick={openEditClientModal} disabled={busy}>
                Edit Brand
              </button>
            )}
          </div>
        </header>

        <main className="workspace">
          {status && (
            <div className={`alert ${status.type === "error" ? "alert-error" : "alert-info"}`} role="status">
              <span>{status.text}</span>
              <button className="icon-btn" onClick={() => setStatus(null)}>×</button>
            </div>
          )}

          {profileMissing && (
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-head">
                <h2>{sampleMatch ? `${sampleMatch.name} isn’t saved in Supermemory yet` : `"${clientId}" not found`}</h2>
                <span className="pill pill-ochre">Not initialized</span>
              </div>
              {sampleMatch ? (
                <>
                  <p className="muted" style={{ marginTop: 0 }}>
                    Initialize this starter brand in Supermemory with one click to start drafting and testing feedback loops.
                  </p>
                  <div className="chips">
                    <span className="pill">Tone: {sampleMatch.tone}</span>
                    <span className="pill">Audience: {sampleMatch.audience}</span>
                    {sampleMatch.rules.map((r) => (
                      <span className="pill" key={r}>{r}</span>
                    ))}
                  </div>
                  <button className="btn btn-primary" onClick={() => seedClient(sampleMatch)} disabled={busy}>
                    Initialize {sampleMatch.name}
                  </button>
                </>
              ) : (
                <button className="btn btn-primary" onClick={openEditClientModal} disabled={busy}>
                  Create {clientId}
                </button>
              )}
            </div>
          )}

          <div className="grid">
            {/* LEFT: Composer & Draft Review */}
            <div>
              <section className="card">
                <div className="card-head">
                  <h2>Creative Brief</h2>
                  <span className="pill pill-accent">LangGraph Pipeline</span>
                </div>

                <div className="chips">
                  {PRESETS.map((p) => (
                    <button key={p} type="button" className="chip" onClick={() => setAsk(p)} disabled={busy}>
                      {p}
                    </button>
                  ))}
                </div>

                <label className="field">
                  <span className="field-label">What should we write for {profile?.name || clientId}?</span>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={ask}
                    onChange={(e) => setAsk(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && ask.trim() && !busy && !profileMissing) {
                        handleDraft();
                      }
                    }}
                    placeholder="Describe the campaign, channel, or occasion…"
                    disabled={busy}
                  />
                </label>

                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div className="row">
                    <button
                      className="btn btn-primary"
                      onClick={handleDraft}
                      disabled={busy || !ask.trim() || profileMissing}
                    >
                      {genStep > 0 ? "Running Pipeline…" : "Generate Draft"}
                    </button>
                    <a
                      className="btn btn-secondary"
                      href={claudeUrl(
                        `Use Agency Content Studio to ${ask.trim() || `write a post for ${clientId}`} (client_id: ${clientId}).`
                      )}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Run in Claude ↗
                    </a>
                  </div>
                  <span className="muted">Press Ctrl / Cmd + Enter</span>
                </div>

                {genStep > 0 && (
                  <div className="stepper">
                    <div className={`step-box ${genStep === 1 ? "active" : "done"}`}>
                      <span className="step-num">{genStep > 1 ? "✓" : "1"}</span>
                      <span>Recall Memory</span>
                    </div>
                    <div className={`step-box ${genStep === 2 ? "active" : genStep > 2 ? "done" : ""}`}>
                      <span className="step-num">{genStep > 2 ? "✓" : "2"}</span>
                      <span>Write with Gemini</span>
                    </div>
                    <div className={`step-box ${genStep === 3 ? "active" : ""}`}>
                      <span className="step-num">3</span>
                      <span>Check Rules</span>
                    </div>
                  </div>
                )}
              </section>

              <section className="card">
                <div className="card-head">
                  <h2>Draft Review</h2>
                  {post && (
                    <div className="row">
                      <div className="segmented">
                        {["instagram", "linkedin", "raw"].map((m) => (
                          <button
                            key={m}
                            type="button"
                            className={`seg-btn ${previewMode === m ? "active" : ""}`}
                            onClick={() => setPreviewMode(m)}
                          >
                            {m === "instagram" ? "Instagram" : m === "linkedin" ? "LinkedIn" : "Plain"}
                          </button>
                        ))}
                      </div>
                      <button className="btn btn-secondary btn-sm" onClick={() => setEditingDraft((v) => !v)}>
                        {editingDraft ? "Done Editing" : "Edit Copy"}
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={copyDraft}>
                        {copied ? "Copied!" : "Copy"}
                      </button>
                    </div>
                  )}
                </div>

                {!post || post.client !== clientId ? (
                  <div className="empty-box">
                    <div style={{ fontFamily: "var(--serif)", fontSize: 16, color: "var(--ink)", marginBottom: 4 }}>
                      Ready when you are
                    </div>
                    <div className="muted">
                      Pick a preset or write a brief above. LangGraph will recall {profile?.name || clientId}’s rules, draft the post, and check it up to 2 times.
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="row" style={{ marginBottom: 10 }}>
                      <span className={`pill ${post.rewrites > 0 ? "pill-ochre" : "pill-sage"}`}>
                        {post.rewrites === 0 ? "Passed 1st check" : `Rewritten ${post.rewrites} / 2`}
                      </span>
                      {profile?.feedback?.length > 0 && (
                        <span className="pill">Applied {profile.feedback.length} saved feedback note(s)</span>
                      )}
                    </div>

                    {String(post.unresolved_issues || "") && (
                      <div className="alert alert-warn">
                        <span><b>Rule check note:</b> {String(post.unresolved_issues)}</span>
                      </div>
                    )}

                    {(post.follow_up || /\[[^\]]+\]/.test(post.draft)) && (
                      <div className="card" style={{ background: "var(--ochre-soft)", borderColor: "#fde68a", padding: 14, marginBottom: 14 }}>
                        <div style={{ fontWeight: 700, color: "#92400e", marginBottom: 4 }}>
                          Follow-Up Needed (No Guessing)
                        </div>
                        <div style={{ fontSize: 13, color: "#78350f", marginBottom: 10 }}>
                          {post.follow_up || "Some details are in [brackets] because the brand book didn't have them. Add them below to save to Supermemory and redraft."}
                        </div>
                        <div className="row">
                          <input
                            className="input"
                            style={{ flex: 1 }}
                            value={followUpAnswer}
                            onChange={(e) => setFollowUpAnswer(e.target.value)}
                            placeholder="e.g., 20% off filter chai, Oct 28–Nov 2, open 8 AM–10 PM"
                            disabled={busy}
                          />
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={handleAnswerFollowUp}
                            disabled={busy || !followUpAnswer.trim()}
                          >
                            Save to Book &amp; Redraft
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mockup">
                      <div className="mockup-head">
                        <div className="row">
                          <div className="avatar" style={{ background: avatarColor(clientId), width: 28, height: 28, fontSize: 11 }}>
                            {initials(profile?.name || clientId)}
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 13 }}>{profile?.name || clientId}</div>
                            <div className="muted" style={{ fontSize: 11 }}>
                              {previewMode === "instagram"
                                ? `@${clientId} · Instagram`
                                : previewMode === "linkedin"
                                  ? `${activeMeta.category || "Brand"} · LinkedIn`
                                  : "Plain text copy"}
                            </div>
                          </div>
                        </div>
                        <span className="muted" style={{ fontSize: 11 }}>Just now</span>
                      </div>

                      {editingDraft ? (
                        <div style={{ padding: 12 }}>
                          <textarea
                            className="textarea"
                            rows={5}
                            value={post.draft}
                            onChange={(e) => setPost({ ...post, draft: e.target.value })}
                          />
                        </div>
                      ) : (
                        <div className={`mockup-body ${previewMode === "raw" ? "" : "editorial"}`}>{post.draft}</div>
                      )}

                      <div className="mockup-foot">
                        <span>{countWords(post.draft)} words · {post.draft.length} chars · {countEmojis(post.draft)} emojis</span>
                        {previewMode !== "raw" && <span>♡ Like · 💬 Comment · ↗ Share</span>}
                      </div>
                    </div>

                    {(profile?.rules || []).length > 0 && (
                      <div className="rule-checks">
                        {profile.rules.map((r) => {
                          const ok = checkRuleLocally(r, post.draft);
                          return (
                            <span key={r} className={`rule-pill ${ok === true ? "pass" : ok === false ? "warn" : ""}`}>
                              <span>{ok === true ? "✓" : ok === false ? "!" : "•"}</span>
                              <span>{r}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    <label className="field">
                      <span className="field-label">Feedback to remember in Supermemory (optional)</span>
                      <input
                        className="input"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g., Always mention our filter chai"
                        disabled={busy}
                      />
                    </label>

                    <div className="row">
                      <button className="btn btn-sage" onClick={() => handleReview(true)} disabled={busy}>
                        Approve &amp; Save to Memory
                      </button>
                      <button className="btn btn-danger-outline" onClick={() => handleReview(false)} disabled={busy}>
                        Reject &amp; Save Feedback
                      </button>
                    </div>
                  </>
                )}
              </section>
            </div>

            {/* RIGHT: Rulebook + 2-Way Claude MCP + Activity */}
            <div>
              <section className="card">
                <div className="card-head">
                  <h2>Brand Rulebook</h2>
                  <span className="pill pill-sage">Supermemory v5</span>
                </div>

                {!profile ? (
                  <p className="muted" style={{ margin: 0 }}>
                    {profileMissing ? "Initialize this brand to inspect its rulebook." : "Loading profile…"}
                  </p>
                ) : (
                  <>
                    <div className="meta-row">
                      <div className="meta-k">Tone of Voice</div>
                      <div>{profile.tone}</div>
                    </div>
                    <div className="meta-row">
                      <div className="meta-k">Target Audience</div>
                      <div>{profile.audience}</div>
                    </div>
                    <div className="meta-row">
                      <div className="meta-k">Guardrails</div>
                      <div className="chips" style={{ marginBottom: 0 }}>
                        {(profile.rules || []).length ? (
                          profile.rules.map((r) => (
                            <span className="pill" key={r}>{r}</span>
                          ))
                        ) : (
                          <span className="muted">No rules configured</span>
                        )}
                      </div>
                    </div>
                    <div className="meta-row" style={{ marginBottom: 0 }}>
                      <div className="meta-k">Remembered Feedback (newest wins)</div>
                      {(profile.feedback || []).length ? (
                        <ul className="feedback-list">
                          {profile.feedback.map((f) => (
                            <li className="feedback-item" key={f}>
                              <span>{f}</span>
                              <button
                                className="icon-btn"
                                title="Remove feedback"
                                onClick={() => handleRemoveFeedback(f)}
                                disabled={busy}
                              >
                                ×
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted" style={{ margin: "4px 0 0" }}>No feedback remembered yet.</p>
                      )}
                    </div>
                  </>
                )}
              </section>

              <section className="card">
                <div className="card-head">
                  <h2>Use in Claude (2-Way MCP)</h2>
                  <span className="pill pill-sage">{liveSync ? "Live sync every 5s" : "Manual sync"}</span>
                </div>
                <p className="muted" style={{ marginTop: 0 }}>
                  Click any action below to open Claude with a pre-filled MCP prompt. Any client or feedback you update in Claude automatically appears here in <b>Brand Rulebook</b>.
                </p>
                <div className="row">
                  <a
                    className="btn btn-primary btn-sm"
                    href={claudeUrl(`Use Agency Content Studio to write a rainy-day Instagram post for ${clientId}.`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Draft in Claude ↗
                  </a>
                  <a
                    className="btn btn-secondary btn-sm"
                    href={claudeUrl(`Use Agency Content Studio to get_client for ${clientId} and show its rules and feedback.`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Inspect in Claude ↗
                  </a>
                  <a
                    className="btn btn-secondary btn-sm"
                    href={claudeUrl(`Use Agency Content Studio to save feedback for ${clientId}: "Keep sentences short and punchy."`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Add Feedback in Claude ↗
                  </a>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      copyClaudePrompt(
                        "draft",
                        `Use Agency Content Studio to write a rainy-day Instagram post for ${clientId}.`
                      )
                    }
                  >
                    {copiedPrompt === "draft" ? "Copied!" : "Copy Prompt"}
                  </button>
                </div>
              </section>

              {history.length > 0 && (
                <section className="card">
                  <div className="card-head">
                    <h2>Session Activity</h2>
                    <span className="muted">{history.length} recent</span>
                  </div>
                  {history.map((h, i) => (
                    <div className="history-item" key={i}>
                      <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                        <b>{h.name}</b>
                        <span className={`pill ${h.approved ? "pill-sage" : "pill-ochre"}`}>
                          {h.approved ? "Approved" : "Rejected"} · {h.at}
                        </span>
                      </div>
                      <div style={{ color: "var(--ink-2)" }}>{h.draft}</div>
                      {h.feedback && <div className="muted" style={{ marginTop: 4 }}>Feedback: “{h.feedback}”</div>}
                    </div>
                  ))}
                </section>
              )}
            </div>
          </div>
        </main>
          </>
        )}
      </div>

      {/* ADD / EDIT BRAND MODAL */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => !busy && setModalOpen(false)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSaveClient}>
            <div className="card-head">
              <h2>{profile && form.client_id === clientId ? "Edit Brand Profile" : "Add New Brand"}</h2>
              <button type="button" className="icon-btn" onClick={() => setModalOpen(false)}>×</button>
            </div>
            <label className="field">
              <span className="field-label">Client ID (lowercase letters, numbers, - or _)</span>
              <input
                className="input"
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                placeholder="e.g., bloom-bakery"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Brand Name</span>
              <input
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Bloom Bakery"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Tone of Voice</span>
              <input
                className="input"
                value={form.tone}
                onChange={(e) => setForm({ ...form, tone: e.target.value })}
                placeholder="e.g., warm, witty, cozy"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Target Audience</span>
              <input
                className="input"
                value={form.audience}
                onChange={(e) => setForm({ ...form, audience: e.target.value })}
                placeholder="e.g., college students and remote workers"
                required
              />
            </label>
            <label className="field">
              <span className="field-label">Rules (one per line)</span>
              <textarea
                className="textarea"
                rows={4}
                value={form.rules}
                onChange={(e) => setForm({ ...form, rules: e.target.value })}
                placeholder={"no corporate jargon\nmax 2 emojis\ninclude a question at the end"}
              />
            </label>
            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)} disabled={busy}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? "Saving…" : "Save Brand"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
