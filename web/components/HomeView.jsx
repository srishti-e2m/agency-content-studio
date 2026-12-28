"use client";
import { useState } from "react";
import { avatarColor, initials, SAMPLE_TEMPLATES } from "../lib/clients";

export default function HomeView({
  liveClients,
  profilesByClient,
  connectionState,
  onOpenClient,
  onNewClient,
  onUseTemplate,
  onOpenIntegrations,
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filteredClients = liveClients.filter(
    (c) =>
      (c.name || "").toLowerCase().includes(q) ||
      (c.category || "").toLowerCase().includes(q) ||
      c.client_id.toLowerCase().includes(q)
  );

  // Aggregate only real persisted drafts across loaded client profiles
  const recentPersistedDrafts = Object.entries(profilesByClient)
    .flatMap(([cid, prof]) =>
      (prof?.drafts || []).map((d) => ({
        ...d,
        client_id: cid,
        client_name: prof?.name || cid,
      }))
    )
    .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")))
    .slice(0, 6);

  const liveIds = new Set(liveClients.map((c) => c.client_id));
  const availableTemplates = SAMPLE_TEMPLATES.filter((t) => !liveIds.has(t.client_id));

  return (
    <main className="workspace">
      <section className="hero">
        <div className="hero-head">
          <div>
            <h1>Agency Content Studio</h1>
            <p className="muted" style={{ fontSize: 15, margin: "6px 0 0", maxWidth: 640 }}>
              Manage client brand guidelines, draft platform-specific campaigns, and review copy with enforced brand guardrails.
            </p>
          </div>
          <div className="row">
            <button type="button" className="btn btn-primary" onClick={onNewClient}>
              + New Client
            </button>
            <button type="button" className="btn btn-secondary" onClick={onOpenIntegrations}>
              Integration Settings
            </button>
          </div>
        </div>

        <div className="search-bar-wrap">
          <label className="sr-only" htmlFor="home-client-search">Search client directory</label>
          <input
            id="home-client-search"
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved clients by brand name or category…"
          />
        </div>
      </section>

      <section style={{ marginBottom: 28 }}>
        <div className="card-head" style={{ marginBottom: 14 }}>
          <h2 style={{ margin: 0, fontFamily: "var(--serif)", fontSize: 19 }}>
            Client Directory ({filteredClients.length})
          </h2>
          <span className="muted">
            {connectionState === "connected" ? "Synced with studio registry" : `Status: ${connectionState}`}
          </span>
        </div>

        {filteredClients.length === 0 ? (
          <div className="empty-box">
            <div style={{ fontWeight: 600, color: "var(--ink)", marginBottom: 4 }}>
              {liveClients.length === 0 ? "No active agency clients yet" : "No clients match your search"}
            </div>
            <div className="muted" style={{ marginBottom: 14 }}>
              Create a client workspace or start from a sample brand template below.
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={onNewClient}>
              + Create First Client
            </button>
          </div>
        ) : (
          <div className="brand-grid">
            {filteredClients.map((c) => {
              const prof = profilesByClient[c.client_id];
              return (
                <article className="brand-card" key={c.client_id}>
                  <div>
                    <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
                      <div className="row">
                        <div className="avatar" style={{ background: avatarColor(c.client_id) }} aria-hidden="true">
                          {initials(c.name || c.client_id)}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 15 }}>{c.name || c.client_id}</div>
                          <div className="muted" style={{ fontSize: 12 }}>{c.category || "Agency client"}</div>
                        </div>
                      </div>
                      <span className="pill pill-sage">Active</span>
                    </div>

                    {prof ? (
                      <>
                        <div className="muted" style={{ marginBottom: 8 }}>
                          <b>Tone:</b> {prof.tone}
                        </div>
                        <div className="muted">
                          {prof.rules?.length || 0} guardrails · {prof.feedback?.length || 0} editorial notes
                        </div>
                      </>
                    ) : (
                      <div className="muted">Open workspace to load brand guidelines and draft history.</div>
                    )}
                  </div>

                  <div className="brand-card-foot">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onOpenClient(c.client_id)}
                    >
                      Open Workspace →
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {recentPersistedDrafts.length > 0 && (
        <section style={{ marginBottom: 28 }}>
          <div className="card-head" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontFamily: "var(--serif)", fontSize: 19 }}>
              Recent Persisted Reviews
            </h2>
          </div>
          <div className="card">
            {recentPersistedDrafts.map((d, i) => (
              <div className="history-item" key={`${d.id}-${i}`} style={{ marginTop: i === 0 ? 0 : 8 }}>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => onOpenClient(d.client_id)}
                  >
                    {d.client_name}
                  </button>
                  <span className={`pill ${d.approved ? "pill-sage" : "pill-ochre"}`}>
                    {d.approved ? "Approved" : "Needs revision"} · {d.platform || "general"}
                  </span>
                </div>
                <div style={{ color: "var(--ink-2)" }}>{d.draft}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {availableTemplates.length > 0 && (
        <section>
          <div className="card-head" style={{ marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontFamily: "var(--serif)", fontSize: 18 }}>
              Sample Demo Templates
            </h2>
            <span className="muted">Optional starter brands for testing</span>
          </div>
          <div className="brand-grid">
            {availableTemplates.map((t) => (
              <article className="brand-card" key={t.client_id}>
                <div>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                    <div className="row">
                      <div className="avatar" style={{ background: t.color }} aria-hidden="true">
                        {initials(t.name)}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: 14 }}>{t.name}</div>
                        <div className="muted" style={{ fontSize: 12 }}>{t.category}</div>
                      </div>
                    </div>
                    <span className="pill">Template</span>
                  </div>
                  <div className="muted"><b>Tone:</b> {t.tone}</div>
                </div>
                <div className="brand-card-foot">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onUseTemplate(t)}
                  >
                    Add as Demo Client
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
