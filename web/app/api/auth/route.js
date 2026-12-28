import { createHmac, timingSafeEqual, createHash } from "node:crypto";

const COOKIE_NAME = "studio_session";
const TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

const hash = (s) => createHash("sha256").update(String(s || "")).digest();

function signToken(exp, secret) {
  const payload = String(exp);
  const sig = createHmac("sha256", hash(secret)).update(payload).digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionCookie(cookieHeader, secret) {
  if (!cookieHeader || !secret) return false;
  const match = cookieHeader.match(/(?:^|;\s*)studio_session=([^;]+)/);
  if (!match) return false;
  const [payload, sig] = decodeURIComponent(match[1]).split(".");
  if (!payload || !sig) return false;
  const exp = Number(payload);
  if (!Number.isFinite(exp) || Date.now() > exp) return false;
  const expected = createHmac("sha256", hash(secret)).update(payload).digest("hex");
  return sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export async function GET(request) {
  const secret = process.env.APP_PASSWORD || "";
  if (!secret) return Response.json({ authenticated: false, configured: false }, { status: 500 });
  const ok = verifySessionCookie(request.headers.get("cookie") || "", secret);
  return Response.json({ authenticated: ok, configured: true });
}

export async function POST(request) {
  const secret = process.env.APP_PASSWORD || "";
  if (!secret) return Response.json({ error: "APP_PASSWORD is not configured." }, { status: 500 });
  const { password } = await request.json().catch(() => ({}));
  if (!password || !timingSafeEqual(hash(password), hash(secret))) {
    return Response.json({ error: "Invalid studio password." }, { status: 401 });
  }
  const exp = Date.now() + TTL_MS;
  const token = signToken(exp, secret);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return new Response(JSON.stringify({ authenticated: true }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(TTL_MS / 1000)}${secure}`,
    },
  });
}

export async function DELETE() {
  return new Response(JSON.stringify({ authenticated: false }), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Set-Cookie": `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    },
  });
}
