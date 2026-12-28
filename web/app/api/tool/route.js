import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { timingSafeEqual, createHash } from "node:crypto";
import { verifySessionCookie } from "../auth/route.js";

export const maxDuration = 60;
const TOOLS = [
  "list_clients",
  "add_client",
  "get_client",
  "create_post",
  "validate_draft",
  "review_post",
  "remove_feedback",
];
const hash = (s) => createHash("sha256").update(String(s || "")).digest();
const reply = (body, status = 200) => Response.json(body, { status });

// Simple per-IP sliding window rate limiter (60 requests/min)
const rateBuckets = new Map();
function allowRequest(ip) {
  const now = Date.now();
  const windowMs = 60_000;
  const recent = (rateBuckets.get(ip) || []).filter((t) => now - t < windowMs);
  if (recent.length >= 60) return false;
  recent.push(now);
  rateBuckets.set(ip, recent);
  return true;
}

export async function POST(request) {
  const { MCP_URL, APP_PASSWORD } = process.env;
  if (!MCP_URL || !APP_PASSWORD) return reply({ error: "Set MCP_URL and APP_PASSWORD on the server." }, 500);
  if (MCP_URL.includes("YOUR-APP") || MCP_URL.includes("YOUR_SECRET")) {
    return reply({ error: "MCP_URL in web/.env.local still has the placeholder. Set your real Railway MCP URL and restart." }, 500);
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allowRequest(ip)) return reply({ error: "Too many requests. Please wait a moment." }, 429);

  const cookieOk = verifySessionCookie(request.headers.get("cookie") || "", APP_PASSWORD);
  const given = request.headers.get("x-app-password") || "";
  const headerOk = Boolean(given) && timingSafeEqual(hash(given), hash(APP_PASSWORD));
  if (!cookieOk && !headerOk) return reply({ error: "Session expired or invalid password." }, 401);

  const body = await request.json().catch(() => null);
  const tool = body?.tool;
  const args = body?.args && typeof body.args === "object" ? body.args : {};
  if (!TOOLS.includes(tool)) return reply({ error: "Unknown tool." }, 400);

  const client = new Client({ name: "studio-web", version: "1.0.0" });
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(MCP_URL)));
    const result = await client.callTool({ name: tool, arguments: args }, undefined, { timeout: 55000 });
    const text = (result.content || []).map((c) => c.text || "").join("");
    if (result.isError) return reply({ error: text || "The tool failed." }, 502);
    try { return reply({ data: JSON.parse(text) }); } catch { return reply({ data: text }); }
  } catch {
    // Never send the raw error: it can contain the secret URL.
    return reply({ error: "Could not reach the MCP server, or it took too long. Try again." }, 502);
  } finally {
    await client.close().catch(() => {});
  }
}
