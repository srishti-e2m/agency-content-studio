import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { timingSafeEqual, createHash } from "node:crypto";

export const maxDuration = 60;
const TOOLS = ["add_client", "get_client", "create_post", "review_post", "remove_feedback"];
const hash = (s) => createHash("sha256").update(s).digest();
const reply = (body, status = 200) => Response.json(body, { status });

export async function POST(request) {
  const { MCP_URL, APP_PASSWORD } = process.env;
  if (!MCP_URL || !APP_PASSWORD) return reply({ error: "Set MCP_URL and APP_PASSWORD on the server." }, 500);
  if (MCP_URL.includes("YOUR-APP") || MCP_URL.includes("YOUR_SECRET")) {
    return reply({ error: "MCP_URL in web/.env.local still has the placeholder. Set your real Railway MCP URL and restart the server." }, 500);
  }
  const given = request.headers.get("x-app-password") || "";
  if (!timingSafeEqual(hash(given), hash(APP_PASSWORD))) return reply({ error: "Wrong password." }, 401);

  const { tool, args } = await request.json().catch(() => ({}));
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
    return reply({ error: "Could not reach the server, or it took too long. Try again." }, 502);
  } finally {
    await client.close().catch(() => {});
  }
}
