"use client";
import { useState } from "react";
import { avatarColor, initials, SAMPLE_TEMPLATES } from "../lib/clients";

export default function Sidebar({
  open,
  onClose,
  view,
  onSelectHome,
  liveClients,
  activeClientId,
  onSelectClient,
  onNewClient,
  onSelectTemplate,
  onOpenIntegrations,
  onLock,
  connectionState,
}) {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();

  const filteredLive = liveClients.filter(
    (c) =>
      c.client_id.toLowerCase().includes(q) ||
      (c.name || "").toLowerCase().includes(q) ||
      (c.category || "").toLowerCase().includes(q)
  );

  const liveIds = new Set(liveClients.map((c) => c.client_id));
  const unseededTemplates = SAMPLE_TEMPLATES.filter(
    (t) =>
      !liveIds.has(t.client_id) &&
      (t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q))
  );

  return (
    <>
      {open && <div className="drawer-backdrop" onClick={onClose} aria-hidden="true" />}
      <aside className={`rail ${open ? "open" : ""}`} aria-label="Studio navigation">
        <div className="studio-mark">
          <div className="studio-seal" aria-hidden="true">A</div>
          <div style={{ flex: 1 }}>
            <div className="studio-name">Agency Studio</div>
            <div className="studio-sub">Editorial Workspace</div>
          </div>
          <button
            type="button"
            className="btn btn-rail btn-sm mobile-only"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        <nav className="rail-nav">
          <button
            type="button"
            className={`roster-btn ${view === "home" ? "active" : ""}`}
            onClick={() => {
              onSelectHome();
              onClose();
            }}
          >
            <div className="avatar" style={{ background: "#2d2a26" }} aria-hidden="true">⌂</div>
            <div className="roster-info">
              <div className="roster-name">Agency Home</div>
              <div className="roster-sub">Directory &amp; recent drafts</div>
            </div>
          </button>

          <button
            type="button"
            className={`roster-btn ${view === "integrations" ? "active" : ""}`}
            onClick={() => {
              onOpenIntegrations();
              onClose();
            }}
          >
            <div className="avatar" style={{ background: "#264653" }} aria-hidden="true">⇄</div>
            <div className="roster-info">
              <div className="roster-name">Integrations</div>
              <div className="roster-sub">
                <span className={`status-dot ${connectionState === "connected" ? "live" : ""}`} />
                <span>Claude &amp; API status</span>
              </div>
            </div>
          </button>
        </nav>

        <label className="sr-only" htmlFor="sidebar-client-search">Search clients</label>
        <input
          id="sidebar-client-search"
          className="rail-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search clients…"
        />

        <div className="rail-section">
          <span>Clients ({filteredLive.length})</span>
          <button
            type="button"
            className="btn btn-rail btn-sm"
            style={{ padding: "2px 8px", fontSize: 11 }}
            onClick={() => {
              onNewClient();
              onClose();
            }}
          >
            + New
          </button>
        </div>

        <div className="roster">
          {filteredLive.length === 0 ? (
            <div className="muted" style={{ padding: "6px 8px", color: "#8f897f" }}>
              No saved clients match.
            </div>
          ) : (
            filteredLive.map((c) => (
              <button
                key={c.client_id}
                type="button"
                className={`roster-btn ${view === "studio" && c.client_id === activeClientId ? "active" : ""}`}
                onClick={() => {
                  onSelectClient(c.client_id);
                  onClose();
                }}
              >
                <div className="avatar" style={{ background: avatarColor(c.client_id) }} aria-hidden="true">
                  {initials(c.name || c.client_id)}
                </div>
                <div className="roster-info">
                  <div className="roster-name">{c.name || c.client_id}</div>
                  <div className="roster-sub">
                    <span className="status-dot live" />
                    <span>{c.category || "Active client"}</span>
                  </div>
                </div>
              </button>
            ))
          )}

          {unseededTemplates.length > 0 && (
            <>
              <div className="rail-section" style={{ marginTop: 12 }}>
                <span>Sample Templates</span>
              </div>
              {unseededTemplates.map((t) => (
                <button
                  key={t.client_id}
                  type="button"
                  className="roster-btn"
                  onClick={() => {
                    onSelectTemplate(t);
                    onClose();
                  }}
                >
                  <div className="avatar" style={{ background: t.color, opacity: 0.75 }} aria-hidden="true">
                    {initials(t.name)}
                  </div>
                  <div className="roster-info">
                    <div className="roster-name">{t.name}</div>
                    <div className="roster-sub">
                      <span className="status-dot" />
                      <span>Demo template</span>
                    </div>
                  </div>
                </button>
              ))}
            </>
          )}
        </div>

        <div className="rail-footer">
          <button type="button" className="btn btn-rail btn-sm" onClick={onLock}>
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
