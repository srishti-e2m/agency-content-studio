export async function checkAuth() {
  const res = await fetch("/api/auth", { cache: "no-store" });
  return res.json();
}

export async function login(password) {
  const res = await fetch("/api/auth", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Sign in failed.");
  return body;
}

export async function logout() {
  await fetch("/api/auth", { method: "DELETE" }).catch(() => {});
}

export async function callTool(tool, args = {}, { signal } = {}) {
  const res = await fetch("/api/tool", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tool, args }),
    signal,
  });
  const text = await res.text();
  let body = {};
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error("Unexpected server response.");
  }
  if (!res.ok) {
    const err = new Error(body.error || "Request failed.");
    err.status = res.status;
    throw err;
  }
  return body.data;
}
