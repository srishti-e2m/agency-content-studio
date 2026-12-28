"use client";
import { useState } from "react";
import { countEmojis, countWords, findPlaceholders, getDraftStatus } from "../lib/drafts";
import { avatarColor, initials } from "../lib/clients";

const STATUS_CLASS = {
  "Approved": "pill-sage",
  "Ready for review": "pill-sage",
  "Needs information": "pill-ochre",
  "Needs revision": "pill-ochre",
  "Draft": "",
};

export default function DraftReview({
  clientId,
  clientName,
  post,
  busy,
  onEditDraft,
  onRecheck,
  onRegenerate,
  onAnswerFollowUp,
  onReview,
}) {
  const [editing, setEditing] = useState(false);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [followUpText, setFollowUpText] = useState("");
  const [copied, setCopied] = useState(false);

  if (!post) {
    return (
      <section className="card" aria-labelledby="draft-heading">
        <div className="card-head">
          <h2 id="draft-heading">Draft Review</h2>
          <span className="pill">Draft</span>
        </div>
        <div className="empty-box">
          <div style={{ fontFamily: "var(--serif)", fontSize: 16, color: "var(--ink)", marginBottom: 4 }}>
            No draft generated yet
          </div>
          <div className="muted">
            Fill out the brief above and click <b>Generate Draft</b> to create and validate copy for {clientName}.
          </div>
        </div>
      </section>
    );
  }

  const statusLabel = getDraftStatus(post);
  const placeholders = findPlaceholders(post.draft);
  const hasFollowUp = Boolean(post.follow_up && post.follow_up.trim());
  const canApprove =
    !busy &&
    !post.approved &&
    !post.needsRevalidation &&
    post.validation_status === "passed" &&
    !hasFollowUp &&
    placeholders.length === 0;

  async function handleCopy() {
    await navigator.clipboard.writeText(post.draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="card" aria-labelledby="draft-heading">
      <div className="card-head">
        <div className="row">
          <h2 id="draft-heading">Draft Review</h2>
          <span className={`pill ${STATUS_CLASS[statusLabel] || ""}`}>{statusLabel}</span>
          {post.rewrites > 0 && <span className="pill">Revisions: {post.rewrites}/2</span>}
        </div>
        <div className="row">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setEditing((v) => !v)}
            disabled={busy || post.approved}
          >
            {editing ? "Done Editing" : "Edit Copy"}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRegenerate} disabled={busy}>
            Regenerate
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>

      {post.memory_status === "degraded" && (
        <div className="alert alert-warn" role="status">
          <span>Historical post recall was temporarily unavailable; draft used your Brand Guidelines only.</span>
        </div>
      )}

      {post.needsRevalidation && (
        <div className="alert alert-warn" role="status">
          <span>Draft was edited manually. Recheck rules before approving.</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onRecheck} disabled={busy}>
            Recheck Draft
          </button>
        </div>
      )}

      {!post.needsRevalidation && post.validation_status === "skipped" && (
        <div className="alert alert-warn" role="status">
          <span>AI tone evaluation was skipped due to a temporary model error. Please recheck before approving.</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onRecheck} disabled={busy}>
            Recheck Draft
          </button>
        </div>
      )}

      {!post.needsRevalidation && post.validation_status === "failed" && post.unresolved_issues && (
        <div className="alert alert-error" role="alert">
          <span><b>Validation failed:</b> {post.unresolved_issues}</span>
        </div>
      )}

      {(post.follow_up || placeholders.length > 0) && !post.approved && (
        <div className="callout-warn">
          <div style={{ fontWeight: 700, color: "#92400e", marginBottom: 4 }}>
            Missing Campaign Details
          </div>
          <div style={{ fontSize: 13, color: "#78350f", marginBottom: 10 }}>
            {post.follow_up || `Unresolved placeholders: ${placeholders.join(", ")}`}
          </div>
          <label className="sr-only" htmlFor="followup-answer">Provide missing details</label>
          <input
            id="followup-answer"
            className="input"
            style={{ marginBottom: 8 }}
            value={followUpText}
            onChange={(e) => setFollowUpText(e.target.value)}
            placeholder="e.g., 20% off filter chai, Oct 28–Nov 2, open 8 AM–10 PM"
            disabled={busy}
          />
          <div className="row">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || !followUpText.trim()}
              onClick={() => {
                onAnswerFollowUp(followUpText.trim(), false);
                setFollowUpText("");
              }}
            >
              Use for This Campaign Only &amp; Redraft
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={busy || !followUpText.trim()}
              onClick={() => {
                onAnswerFollowUp(followUpText.trim(), true);
                setFollowUpText("");
              }}
            >
              Save as Permanent Fact &amp; Redraft
            </button>
          </div>
        </div>
      )}

      <div className="mockup">
        <div className="mockup-head">
          <div className="row">
            <div className="avatar" style={{ background: avatarColor(clientId), width: 28, height: 28, fontSize: 11 }} aria-hidden="true">
              {initials(clientName)}
            </div>
            <div>
              <div style={{ fontWeight: 700, fontSize: 13 }}>{clientName}</div>
              <div className="muted" style={{ fontSize: 11 }}>
                {post.platform || "general"} · {post.contentType || "social post"}
              </div>
            </div>
          </div>
        </div>

        {editing ? (
          <div style={{ padding: 12 }}>
            <label className="sr-only" htmlFor="draft-editor">Edit draft text</label>
            <textarea
              id="draft-editor"
              className="textarea"
              rows={6}
              value={post.draft}
              onChange={(e) => onEditDraft(e.target.value)}
            />
          </div>
        ) : (
          <div className="mockup-body editorial">{post.draft}</div>
        )}

        <div className="mockup-foot">
          <span>{countWords(post.draft)} words · {post.draft.length} chars · {countEmojis(post.draft)} emojis</span>
          <span>{post.needsRevalidation ? "Validation invalidated" : `Check: ${post.validation_status}`}</span>
        </div>
      </div>

      {Array.isArray(post.rule_results) && post.rule_results.length > 0 && (
        <div className="rule-checks" aria-label="Rule validation results">
          {post.rule_results.map((r, idx) => (
            <span
              key={`${r.rule}-${idx}`}
              className={`rule-pill ${post.needsRevalidation ? "" : r.passed ? "pass" : "warn"}`}
              title={r.reason}
            >
              <span>{post.needsRevalidation ? "?" : r.passed ? "✓" : "!"}</span>
              <span>{r.rule}{r.reason ? ` (${r.reason})` : ""}</span>
            </span>
          ))}
        </div>
      )}

      {!post.approved && (
        <>
          <label className="field">
            <span className="field-label">Long-term editorial preference to remember (optional)</span>
            <input
              className="input"
              value={feedbackNote}
              onChange={(e) => setFeedbackNote(e.target.value)}
              placeholder="e.g., Always keep sentences short and punchy"
              disabled={busy}
            />
          </label>

          <div className="row">
            <button
              type="button"
              className="btn btn-sage"
              onClick={() => {
                onReview(true, feedbackNote.trim());
                setFeedbackNote("");
              }}
              disabled={!canApprove}
              title={!canApprove ? "Draft must pass validation without placeholders before approval" : ""}
            >
              Approve &amp; Save
            </button>
            <button
              type="button"
              className="btn btn-danger-outline"
              onClick={() => {
                onReview(false, feedbackNote.trim());
                setFeedbackNote("");
              }}
              disabled={busy}
            >
              Request Revision
            </button>
          </div>
        </>
      )}
    </section>
  );
}
