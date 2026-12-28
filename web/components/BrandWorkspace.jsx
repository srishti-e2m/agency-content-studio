"use client";
import { useState } from "react";
import Composer from "./Composer";
import DraftReview from "./DraftReview";
import { avatarColor, initials } from "../lib/clients";

const TABS = [
  { id: "create", label: "Create Content" },
  { id: "guidelines", label: "Brand Guidelines" },
  { id: "library", label: "Draft Library" },
  { id: "integrations", label: "Integrations" },
];

export default function BrandWorkspace({
  clientId,
  profile,
  missing,
  workspace,
  busy,
  connectionState,
  lastSynced,
  onBackHome,
  onSyncNow,
  onEditBrand,
  onCreateMissing,
  onUpdateBrief,
  onGenerate,
  onEditDraft,
  onRecheck,
  onAnswerFollowUp,
  onReview,
  onRemoveFeedback,
}) {
  const [tab, setTab] = useState("create");
  const name = profile?.name || clientId;

  return (
    <>
      <header className="topbar">
        <div className="client-banner">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackHome}>
            ← Home
          </button>
          <div className="avatar" style={{ background: avatarColor(clientId), width: 36, height: 36 }} aria-hidden="true">
            {initials(name)}
          </div>
          <div>
            <h1>{name}</h1>
            <div className="muted">
              {profile?.category || "Client Workspace"}
              {lastSynced ? ` · Synced ${lastSynced}` : ""}
            </div>
          </div>
        </div>

        <div className="row">
          <span className={`pill ${connectionState === "connected" ? "pill-sage" : "pill-ochre"}`}>
            {connectionState === "connected" ? "Synced" : connectionState}
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onSyncNow} disabled={busy}>
            Sync Now
          </button>
          {profile && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onEditBrand} disabled={busy}>
              Edit Brand
            </button>
          )}
        </div>
      </header>

      <main className="workspace">
        {missing ? (
          <div className="card">
            <div className="card-head">
              <h2>Client profile not found</h2>
              <span className="pill pill-ochre">Not initialized</span>
            </div>
            <p className="muted">No saved guidelines were found for this client yet.</p>
            <button type="button" className="btn btn-primary" onClick={onCreateMissing} disabled={busy}>
              Set Up Client Profile
            </button>
          </div>
        ) : (
          <>
            <div className="tab-bar" role="tablist" aria-label="Client workspace sections">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={`tab-btn ${tab === t.id ? "active" : ""}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === "create" && (
              <div className="grid">
                <div>
                  <Composer
                    clientName={name}
                    brief={workspace.brief}
                    onChange={onUpdateBrief}
                    onGenerate={onGenerate}
                    busy={busy}
                    disabled={!profile}
                  />
                  <DraftReview
                    clientId={clientId}
                    clientName={name}
                    post={workspace.post}
                    busy={busy}
                    onEditDraft={onEditDraft}
                    onRecheck={onRecheck}
                    onRegenerate={onGenerate}
                    onAnswerFollowUp={onAnswerFollowUp}
                    onReview={onReview}
                  />
                </div>

                <div>
                  <section className="card">
                    <div className="card-head">
                      <h2>Active Brand Context</h2>
                      <button type="button" className="link-btn" onClick={() => setTab("guidelines")}>
                        View all
                      </button>
                    </div>
                    {profile ? (
                      <>
                        <div className="meta-row">
                          <div className="meta-k">Tone of Voice</div>
                          <div>{profile.tone}</div>
                        </div>
                        <div className="meta-row">
                          <div className="meta-k">Mandatory Guardrails</div>
                          <div className="chips" style={{ marginBottom: 0 }}>
                            {(profile.rules || []).length ? (
                              profile.rules.map((r) => <span className="pill" key={r}>{r}</span>)
                            ) : (
                              <span className="muted">None</span>
                            )}
                          </div>
                        </div>
                        <div className="meta-row" style={{ marginBottom: 0 }}>
                          <div className="meta-k">Editorial Preferences ({profile.feedback?.length || 0})</div>
                          {(profile.feedback || []).length ? (
                            <ul className="feedback-list">
                              {profile.feedback.map((f) => (
                                <li className="feedback-item" key={f}>
                                  <span>{f}</span>
                                  <button
                                    type="button"
                                    className="icon-btn"
                                    aria-label={`Remove preference: ${f}`}
                                    onClick={() => onRemoveFeedback(f)}
                                    disabled={busy}
                                  >
                                    ×
                                  </button>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <div className="muted">No editorial preferences saved yet.</div>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="muted">Loading brand guidelines…</div>
                    )}
                  </section>
                </div>
              </div>
            )}

            {tab === "guidelines" && profile && (
              <div className="grid">
                <section className="card">
                  <div className="card-head">
                    <h2>Permanent Identity &amp; Guardrails</h2>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={onEditBrand}>
                      Edit
                    </button>
                  </div>
                  <div className="meta-row">
                    <div className="meta-k">Brand Name</div>
                    <div>{profile.name}</div>
                  </div>
                  <div className="meta-row">
                    <div className="meta-k">Tone of Voice</div>
                    <div>{profile.tone}</div>
                  </div>
                  <div className="meta-row">
                    <div className="meta-k">Target Audience</div>
                    <div>{profile.audience}</div>
                  </div>
                  <div className="meta-row" style={{ marginBottom: 0 }}>
                    <div className="meta-k">Mandatory Guardrails (highest priority)</div>
                    <div className="chips" style={{ marginBottom: 0 }}>
                      {(profile.rules || []).map((r) => <span className="pill" key={r}>{r}</span>)}
                    </div>
                  </div>
                </section>

                <section className="card">
                  <div className="card-head">
                    <h2>Verified Business Facts</h2>
                  </div>
                  {(profile.facts || []).length ? (
                    <ul className="feedback-list">
                      {profile.facts.map((f, idx) => (
                        <li className="feedback-item" key={idx}>
                          <div>
                            <div>{typeof f === "string" ? f : f.text}</div>
                            {f.source && <div className="muted">Source: {f.source}</div>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted" style={{ margin: 0 }}>
                      No permanent business facts recorded yet. You can save verified facts when answering follow-up prompts.
                    </p>
                  )}
                </section>
              </div>
            )}

            {tab === "library" && (
              <section className="card">
                <div className="card-head">
                  <h2>Draft &amp; Approval History</h2>
                  <span className="muted">{profile?.drafts?.length || 0} recorded</span>
                </div>
                {(profile?.drafts || []).length === 0 ? (
                  <div className="empty-box">No approved or reviewed drafts saved for this client yet.</div>
                ) : (
                  profile.drafts.map((d, i) => (
                    <div className="history-item" key={`${d.id}-${i}`} style={{ marginTop: i === 0 ? 0 : 10 }}>
                      <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                        <span className={`pill ${d.approved ? "pill-sage" : "pill-ochre"}`}>
                          {d.approved ? "Approved" : "Needs revision"} · {d.platform || "general"}
                        </span>
                        <span className="muted">{d.at ? new Date(d.at).toLocaleString() : ""}</span>
                      </div>
                      <div style={{ whiteSpace: "pre-wrap" }}>{d.draft}</div>
                      {d.feedback && <div className="muted" style={{ marginTop: 6 }}>Preference saved: “{d.feedback}”</div>}
                    </div>
                  ))
                )}
              </section>
            )}

            {tab === "integrations" && (
              <section className="card">
                <div className="card-head">
                  <h2>Claude MCP Integration</h2>
                  <span className="pill">Shared Backend</span>
                </div>
                <p className="muted" style={{ marginTop: 0 }}>
                  Claude and this web workspace connect to the same MCP server. Any client or feedback saved in Claude appears here after syncing.
                </p>
                <div className="callout-neutral">
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Client Identifier for Claude Prompts</div>
                  <div>Ask Claude: <code>Use Agency Content Studio to write an Instagram post for {clientId}</code></div>
                </div>
                <div className="row" style={{ marginTop: 14 }}>
                  <a className="btn btn-primary btn-sm" href="https://claude.ai/new" target="_blank" rel="noreferrer">
                    Open Claude ↗
                  </a>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onSyncNow} disabled={busy}>
                    Refresh from Server
                  </button>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
