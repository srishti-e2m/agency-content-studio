"use client";
import { useEffect, useRef, useState } from "react";
import { slugifyClientId } from "../lib/clients";

export default function ClientModal({ open, mode, initialData, busy, error, onClose, onSubmit }) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [clientId, setClientId] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [tone, setTone] = useState("");
  const [audience, setAudience] = useState("");
  const [rules, setRules] = useState("");
  const [localError, setLocalError] = useState("");

  const firstInputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setName(initialData?.name || "");
    setCategory(initialData?.category || "");
    setClientId(initialData?.client_id || "");
    setTone(initialData?.tone || "");
    setAudience(initialData?.audience || "");
    setRules((initialData?.rules || []).join("\n"));
    setShowAdvanced(false);
    setLocalError("");
    setTimeout(() => firstInputRef.current?.focus(), 20);
  }, [open, initialData]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const isEdit = mode === "edit";
  const effectiveId = isEdit ? clientId : (clientId.trim() || slugifyClientId(name));

  function handleFormSubmit(e) {
    e.preventDefault();
    if (!name.trim() || !tone.trim() || !audience.trim()) {
      setLocalError("Please fill in Brand Name, Tone of Voice, and Target Audience.");
      return;
    }
    if (!/^[a-z0-9_-]{1,50}$/.test(effectiveId)) {
      setLocalError("Client identifier must contain lowercase letters, numbers, hyphens, or underscores.");
      return;
    }
    setLocalError("");
    onSubmit({
      client_id: effectiveId,
      name: name.trim(),
      category: category.trim(),
      tone: tone.trim(),
      audience: audience.trim(),
      rules: rules.split("\n").map((r) => r.trim()).filter(Boolean),
      overwrite: isEdit,
    });
  }

  return (
    <div
      className="modal-backdrop"
      onClick={() => !busy && onClose()}
      role="dialog"
      aria-modal="true"
      aria-labelledby="client-modal-title"
    >
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleFormSubmit}>
        <div className="card-head">
          <h2 id="client-modal-title">{isEdit ? "Edit Brand Guidelines" : "Onboard New Client"}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={busy}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        {(localError || error) && (
          <div className="alert alert-error" role="alert">
            <span>{localError || error}</span>
          </div>
        )}

        <label className="field">
          <span className="field-label">Brand Name</span>
          <input
            ref={firstInputRef}
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Chai Corner"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Industry / Category</span>
          <input
            className="input"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="e.g., Cafe & Tea Bar"
          />
        </label>

        <label className="field">
          <span className="field-label">Tone of Voice</span>
          <input
            className="input"
            value={tone}
            onChange={(e) => setTone(e.target.value)}
            placeholder="e.g., warm, witty, cozy"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Target Audience</span>
          <input
            className="input"
            value={audience}
            onChange={(e) => setAudience(e.target.value)}
            placeholder="e.g., college students and remote workers"
            required
          />
        </label>

        <label className="field">
          <span className="field-label">Mandatory Guardrails (one rule per line)</span>
          <textarea
            className="textarea"
            rows={4}
            value={rules}
            onChange={(e) => setRules(e.target.value)}
            placeholder={"no corporate jargon\nmax 2 emojis\ninclude a question at the end"}
          />
        </label>

        {!isEdit && (
          <div style={{ marginBottom: 14 }}>
            <button
              type="button"
              className="link-btn"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced ? "Hide internal identifier" : `Internal ID: ${effectiveId || "auto-generated"} (Customize)`}
            </button>
            {showAdvanced && (
              <label className="field" style={{ marginTop: 8, marginBottom: 0 }}>
                <span className="field-label">Client Identifier</span>
                <input
                  className="input"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder={slugifyClientId(name) || "e.g., chai-corner"}
                />
              </label>
            )}
          </div>
        )}

        <div className="row" style={{ justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? "Saving…" : isEdit ? "Save Changes" : "Create Client"}
          </button>
        </div>
      </form>
    </div>
  );
}
