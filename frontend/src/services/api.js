// Thin frontend service layer — speaks directly to FastAPI.
// Uses Vite proxy locally (API_BASE = "") and VITE_API_URL in production (Vercel -> Render).

export const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export function apiUrl(path) {
  return `${API_BASE}${path}`;
}

export async function fetchHealth() {
  const res = await fetch(apiUrl("/health"));
  if (!res.ok) throw new Error("Backend offline");
  return res.json();
}

export async function fetchDemos() {
  const res = await fetch(apiUrl("/demos"));
  if (!res.ok) throw new Error("Could not load demos");
  return res.json();
}

export async function analyzePr(url, forceRefresh = false) {
  const res = await fetch(apiUrl("/analyze"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ url, force_refresh: forceRefresh }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || err.detail || "Analysis failed");
  }
  return res.json();
}

export async function submitFeedback(reportId, isAccurate) {
  const res = await fetch(apiUrl(`/report/${reportId}/feedback`), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ is_accurate: Boolean(isAccurate) }),
  });
  if (!res.ok) throw new Error("Could not save feedback");
  return res.json();
}

export async function fetchReportById(reportId) {
  const res = await fetch(apiUrl(`/report/${reportId}`));
  if (!res.ok) throw new Error("Report not found");
  return res.json();
}

export async function fetchHistory(limit = 25) {
  const res = await fetch(apiUrl(`/history?limit=${limit}`));
  if (!res.ok) throw new Error("History fetch failed");
  return res.json();
}

export async function fetchValidation(threshold = 66) {
  const res = await fetch(apiUrl(`/validation?threshold=${threshold}`));
  if (!res.ok) throw new Error("Validation failed");
  return res.json();
}

export async function fetchAuthStatus() {
  const res = await fetch(apiUrl("/auth/status"), { credentials: "include" });
  if (!res.ok) return { connected: false, user: null, oauth_configured: false };
  return res.json();
}

export async function logoutGithub() {
  const res = await fetch(apiUrl("/auth/logout"), { method: "POST", credentials: "include" });
  return res.ok;
}
