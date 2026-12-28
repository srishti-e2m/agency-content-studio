export const SAMPLE_TEMPLATES = [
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
];

export function slugifyClientId(name) {
  return (name || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

export function avatarColor(id) {
  const found = SAMPLE_TEMPLATES.find((c) => c.client_id === id);
  if (found) return found.color;
  const palette = ["#c84b31", "#2a6f4e", "#264653", "#b45309", "#6d4c7d", "#9b2226"];
  let sum = 0;
  for (let i = 0; i < (id || "").length; i++) sum += id.charCodeAt(i);
  return palette[sum % palette.length];
}
