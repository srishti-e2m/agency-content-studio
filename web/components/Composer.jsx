"use client";

const PLATFORMS = [
  { id: "instagram", label: "Instagram" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "general", label: "General Social" },
];

const CONTENT_TYPES = [
  { id: "social post", label: "Regular Post", needsOffer: false, needsDate: false },
  { id: "event promo", label: "Event / Sale", needsOffer: true, needsDate: true },
  { id: "product launch", label: "Product Launch", needsOffer: true, needsDate: false },
  { id: "customer spotlight", label: "Customer Spotlight", needsOffer: false, needsDate: false },
  { id: "announcement", label: "Announcement", needsOffer: false, needsDate: true },
];

const OBJECTIVES = ["engagement", "awareness", "traffic", "conversions"];

export default function Composer({ clientName, brief, onChange, onGenerate, busy, disabled }) {
  const activeType = CONTENT_TYPES.find((t) => t.id === brief.contentType) || CONTENT_TYPES[0];
  const canSubmit = brief.mode === "freetext"
    ? Boolean(brief.freePrompt.trim())
    : Boolean(brief.mainMessage.trim());

  return (
    <section className="card" aria-labelledby="composer-heading">
      <div className="card-head">
        <h2 id="composer-heading">Content Composer</h2>
        <div className="segmented" role="group" aria-label="Composer mode">
          <button
            type="button"
            className={`seg-btn ${brief.mode === "structured" ? "active" : ""}`}
            onClick={() => onChange({ ...brief, mode: "structured" })}
          >
            Structured
          </button>
          <button
            type="button"
            className={`seg-btn ${brief.mode === "freetext" ? "active" : ""}`}
            onClick={() => onChange({ ...brief, mode: "freetext" })}
          >
            Free-text
          </button>
        </div>
      </div>

      <div className="field">
        <span className="field-label">Target Platform</span>
        <div className="segmented" role="group" aria-label="Target platform">
          {PLATFORMS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`seg-btn ${brief.platform === p.id ? "active" : ""}`}
              onClick={() => onChange({ ...brief, platform: p.id })}
              disabled={busy}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {brief.mode === "freetext" ? (
        <label className="field">
          <span className="field-label">Campaign Prompt for {clientName}</span>
          <textarea
            className="textarea"
            rows={4}
            value={brief.freePrompt}
            onChange={(e) => onChange({ ...brief, freePrompt: e.target.value })}
            placeholder={`Describe the ${brief.platform} post for ${clientName}…`}
            disabled={busy}
          />
        </label>
      ) : (
        <>
          <div className="grid-inputs">
            <label className="field">
              <span className="field-label">Content Type</span>
              <select
                className="input"
                value={brief.contentType}
                onChange={(e) => onChange({ ...brief, contentType: e.target.value })}
                disabled={busy}
              >
                {CONTENT_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span className="field-label">Objective</span>
              <select
                className="input"
                value={brief.objective}
                onChange={(e) => onChange({ ...brief, objective: e.target.value })}
                disabled={busy}
              >
                {OBJECTIVES.map((o) => (
                  <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)}</option>
                ))}
              </select>
            </label>
          </div>

          <label className="field">
            <span className="field-label">Main Message / Topic</span>
            <textarea
              className="textarea"
              rows={3}
              value={brief.mainMessage}
              onChange={(e) => onChange({ ...brief, mainMessage: e.target.value })}
              placeholder={`What is the core message for ${clientName}?`}
              disabled={busy}
            />
          </label>

          {(activeType.needsOffer || activeType.needsDate) && (
            <div className="grid-inputs">
              {activeType.needsOffer && (
                <label className="field">
                  <span className="field-label">Offer / Price (optional)</span>
                  <input
                    className="input"
                    value={brief.offer}
                    onChange={(e) => onChange({ ...brief, offer: e.target.value })}
                    placeholder="e.g., 20% off filter chai"
                    disabled={busy}
                  />
                </label>
              )}
              {activeType.needsDate && (
                <label className="field">
                  <span className="field-label">Event Dates / Hours (optional)</span>
                  <input
                    className="input"
                    value={brief.dates}
                    onChange={(e) => onChange({ ...brief, dates: e.target.value })}
                    placeholder="e.g., Nov 1–5, 8 AM–10 PM"
                    disabled={busy}
                  />
                </label>
              )}
            </div>
          )}

          <div className="grid-inputs">
            <label className="field">
              <span className="field-label">Location (optional)</span>
              <input
                className="input"
                value={brief.location}
                onChange={(e) => onChange({ ...brief, location: e.target.value })}
                placeholder="e.g., Indiranagar café"
                disabled={busy}
              />
            </label>
            <label className="field">
              <span className="field-label">Additional Instructions (optional)</span>
              <input
                className="input"
                value={brief.extra}
                onChange={(e) => onChange({ ...brief, extra: e.target.value })}
                placeholder="e.g., Mention weekend seating"
                disabled={busy}
              />
            </label>
          </div>
        </>
      )}

      <div className="row" style={{ justifyContent: "space-between", marginTop: 4 }}>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onGenerate}
          disabled={busy || disabled || !canSubmit}
        >
          {busy ? "Generating & Validating…" : "Generate Draft"}
        </button>
        {busy && <span className="muted">Running brand recall, generation, and rule validation…</span>}
      </div>
    </section>
  );
}
