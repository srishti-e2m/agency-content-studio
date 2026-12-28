export const PLACEHOLDER_RE = /\[[^\]\n]{2,60}\]/g;

export function countWords(text) {
  return text && text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function countEmojis(text) {
  const matches = (text || "").match(/\p{Extended_Pictographic}/gu);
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
  if (findPlaceholders(post.draft).length > 0 || post.validation_status === "needs_info") {
    return "Needs information";
  }
  if (post.validation_status === "failed") return "Needs revision";
  if (post.validation_status === "skipped") return "Needs revision";
  if (post.validation_status === "passed") return "Ready for review";
  return "Draft";
}
