// Đăng nhập ngoại tuyến: lưu băm PBKDF2 của mật khẩu trên máy (không lưu mật khẩu gốc)
import { getMeta, setMeta, db } from "./db";

export type OfflineProfile = { id: string; full_name: string; role: string };
type Stored = { identifier: string; salt: string; hash: string; profile: OfflineProfile };
const KEY = "offlineAuth";
const SESSION = "triduc-offline-user";
const ITER = 150000;

const norm = (s: string) => s.trim().toLowerCase();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : b)));

async function derive(password: string, salt: Uint8Array) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return b64(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: ITER }, k, 256));
}

export async function saveOfflineLogin(identifier: string, password: string, profile: OfflineProfile) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const v: Stored = { identifier: norm(identifier), salt: b64(salt), hash: await derive(password, salt), profile };
  await setMeta(KEY, v);
}

export async function verifyOfflineLogin(identifier: string, password: string): Promise<OfflineProfile | null> {
  const v = await getMeta<Stored>(KEY);
  if (!v || v.identifier !== norm(identifier)) return null;
  const salt = Uint8Array.from(atob(v.salt), (c) => c.charCodeAt(0));
  return (await derive(password, salt)) === v.hash ? v.profile : null;
}

export function setOfflineSession(p: OfflineProfile) {
  try { sessionStorage.setItem(SESSION, JSON.stringify(p)); } catch {}
}

export function offlineSession(): OfflineProfile | null {
  try { return JSON.parse(sessionStorage.getItem(SESSION) ?? "null"); } catch { return null; }
}

export async function forgetOfflineLogin() {
  try { sessionStorage.removeItem(SESSION); } catch {}
  await db.meta.delete(KEY);
}
