"use client";

export default function IntegrationsView({
  connectionState,
  syncError,
  lastSynced,
  liveSync,
  onToggleLiveSync,
  onSyncNow,
  onBackHome,
}) {
  return (
    <>
      <header className="topbar">
        <div className="client-banner">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onBackHome}>
            ← Home
          </button>
          <div>
            <h1>Integrations &amp; System Status</h1>
            <div className="muted">Claude MCP connector, synchronization, and runtime status</div>
          </div>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onSyncNow}>
          Test Connection
        </button>
      </header>

      <main className="workspace">
        <div className="grid">
          <section className="card">
            <div className="card-head">
              <h2>MCP Server Connection</h2>
              <span className={`pill ${connectionState === "connected" ? "pill-sage" : "pill-ochre"}`}>
                {connectionState}
              </span>
            </div>

            {syncError && (
              <div className="alert alert-error" role="alert">
                <span>{syncError}</span>
              </div>
            )}

            <div className="meta-row">
              <div className="meta-k">Last Verified Sync</div>
              <div>{lastSynced || "Not synced yet"}</div>
            </div>

            <div className="meta-row">
              <div className="meta-k">Background Sync (10s when tab is active)</div>
              <div className="row" style={{ marginTop: 6 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${liveSync ? "btn-sage" : "btn-secondary"}`}
                  onClick={onToggleLiveSync}
                >
                  {liveSync ? "Auto-Sync: Enabled" : "Auto-Sync: Paused"}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={onSyncNow}>
                  Sync Now
                </button>
              </div>
            </div>

            <div className="callout-neutral" style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 600, marginBottom: 4 }}>Security Note</div>
              <div className="muted">
                Authentication uses an HttpOnly session cookie managed by the server. The MCP server secret URL is kept strictly on the server and never sent to the browser.
              </div>
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Claude Desktop / Web Connector</h2>
              <span className="pill">Unverified externally</span>
            </div>
            <p className="muted" style={{ marginTop: 0 }}>
              Because Claude runs in its own workspace, this web app cannot directly verify whether you have enabled the connector inside your Claude account.
            </p>
            <ol style={{ paddingLeft: 18, margin: "0 0 16px", color: "var(--ink-2)" }}>
              <li>Open <b>Claude → Settings → Connectors</b> and add your Railway MCP endpoint.</li>
              <li>Enable <b>Agency Content Studio</b> in a new Claude chat.</li>
              <li>Create or update a client in Claude, then click <b>Sync Now</b> here to see it appear.</li>
            </ol>
            <a className="btn btn-primary btn-sm" href="https://claude.ai/new" target="_blank" rel="noreferrer">
              Open Claude ↗
            </a>
          </section>
        </div>
      </main>
    </>
  );
}
