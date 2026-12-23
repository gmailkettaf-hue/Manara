export type AmalSession = { accessToken: string; refreshToken: string; tokenType: "Bearer"; expiresIn: number; user: { id: string; phone: string; displayName: string; roles: string[] } };
let accessToken: string | null = null;
let refreshInFlight: Promise<AmalSession | null> | null = null;
const REFRESH_KEY = "amal.refresh.v1";
const configuredApiBase = (import.meta as ImportMeta & { env?: { VITE_API_BASE_URL?: string } }).env?.VITE_API_BASE_URL?.trim();
const API_BASE = configuredApiBase ? configuredApiBase.replace(/\/+$/, "") : "";
export function getRefreshToken(): string | null { try { return localStorage.getItem(REFRESH_KEY); } catch { return null; } }
export function setSession(session: AmalSession): void { accessToken = session.accessToken; try { localStorage.setItem(REFRESH_KEY, session.refreshToken); } catch { /* storage may be unavailable */ } }
export function clearSession(): void { accessToken = null; refreshInFlight = null; try { localStorage.removeItem(REFRESH_KEY); } catch { /* storage may be unavailable */ } }
export function hasSession(): boolean { return Boolean(accessToken || getRefreshToken()); }
export async function restoreSession(): Promise<AmalSession | null> {
  const token = getRefreshToken();
  if (!token) return null;
  if (!refreshInFlight) refreshInFlight = fetch(`${API_BASE}/api/v1/accounts/refresh`, { method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" }, body: JSON.stringify({ refreshToken: token }) })
    .then(async response => { if (!response.ok) throw new Error("انتهت الجلسة، يرجى تسجيل الدخول مجدداً"); const session = await response.json() as AmalSession; setSession(session); return session; })
    .catch(error => { clearSession(); throw error; })
    .finally(() => { refreshInFlight = null; });
  return refreshInFlight;
}
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  let response = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (response.status === 401 && getRefreshToken() && path !== "/api/v1/accounts/refresh") {
    try { const session = await restoreSession(); if (session) { headers.set("Authorization", `Bearer ${session.accessToken}`); response = await fetch(`${API_BASE}${path}`, { ...init, headers }); } } catch { /* the original 401 is returned below */ }
  }
  if (!response.ok) {
    let message = `تعذر إكمال الطلب (${response.status})`;
    try { const body = await response.json() as { detail?: string; title?: string; message?: string }; message = body.detail ?? body.title ?? body.message ?? message; } catch { /* non-JSON error */ }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return await response.json() as T;
}
export async function authenticate(path: "/api/v1/accounts/login" | "/api/v1/accounts/verify-otp", body: unknown): Promise<AmalSession> {
  const session = await api<AmalSession>(path, { method: "POST", body: JSON.stringify(body) });
  setSession(session);
  return session;
}
export async function logout(): Promise<void> {
  const token = getRefreshToken();
  try { if (token) await fetch(`${API_BASE}/api/v1/accounts/logout`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: token }) }); } finally { clearSession(); }
}
