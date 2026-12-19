export const API_BASE = window.BNQ_API_BASE || "";

export async function apiRequest(endpoint, method = "GET", body = null) {
  const token = localStorage.getItem("bnq_session") || "";
  const user = localStorage.getItem("bnq_user") || "guest";
  const opts = {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-BNQ-User": user,
      ...(token ? { "X-BNQ-Session": token } : {}),
    },
  };
  if (body && method !== "GET") {
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}${endpoint}`, opts);
  return res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
}
