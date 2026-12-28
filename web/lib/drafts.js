export const PLACEHOLDER_RE = /\[[^\]\n]{2,60}\]/g;
const EMOJI_SEQ_RE =
  /(?:[\u{1F1E6}-\u{1F1FF}]{2}|[\u{1F300}-\u{1FAFF}\u2600-\u27BF](?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])?(?:\u200D[\u{1F300}-\u{1FAFF}\u2600-\u27BF](?:\uFE0F|[\u{1F3FB}-\u{1F3FF}])?)*)/gu;

export function countWords(text) {
  return text && text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function countEmojis(text) {
  const matches = (text || "").match(EMOJI_SEQ_RE);
  return matches ? matches.length : 0;
}

export function findPlaceholders(text) {
  return (text || "").match(PLACEHOLDER_RE) || [];
}

/**
 * Derive honest user-facing draft status:
 * Draft | Needs information | Needs revision | Ready for review | Approved
 */
export function getDraftStatus(post) {
  if (!post) return "Draft";
  if (post.approved) return "Approved";
  if (post.needsRevalidation) return "Draft";
  if (
    findPlaceholders(post.draft).length > 0 ||
    Boolean(post.follow_up && post.follow_up.trim()) ||
    post.validation_status === "needs_info"
  ) {
    return "Needs information";
  }
  if (post.validation_status === "failed" || post.validation_status === "skipped") {
    return "Needs revision";
  }
  if (post.validation_status === "passed") return "Ready for review";
  return "Draft";
}
