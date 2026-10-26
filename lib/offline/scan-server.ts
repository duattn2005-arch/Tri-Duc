import "server-only";
import { createHash, createPrivateKey, createPublicKey, sign, verify } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

export const GRANT_FIELDS = "id, technician_id, scope, device_id, customer_id, ticket_id, valid_from, valid_to";
const KEYS = ["id", "technician_id", "scope", "device_id", "customer_id", "ticket_id", "valid_from", "valid_to"] as const;

// Chuỗi chuẩn để ký: giống hệt phía máy khách (lib/offline/grants.ts)
export const canonical = (g: Record<string, unknown>) => JSON.stringify(KEYS.map((k) => g[k] ?? null));

const privateKey = () => createPrivateKey({
  key: Buffer.concat([
    Buffer.from("302e020100300506032b657004220420", "hex"),
    createHash("sha256").update(process.env.SUPABASE_SERVICE_ROLE_KEY + ":offline-scan").digest(),
  ]),
  format: "der", type: "pkcs8",
});

export const signGrant = (g: Record<string, unknown>) => sign(null, Buffer.from(canonical(g)), privateKey()).toString("base64");

export const verifyGrant = (g: Record<string, unknown>, sig: string) =>
  verify(null, Buffer.from(canonical(g)), createPublicKey(privateKey()), Buffer.from(sig, "base64"));

// Khóa công khai thô 32 byte (base64) cho WebCrypto
export const publicKeyRaw = () =>
  (createPublicKey(privateKey()).export({ format: "der", type: "spki" }) as Buffer).subarray(-32).toString("base64");

type ScanPayload = { token: string; action: "check_in" | "check_out"; lat: number | null; lng: number | null; accuracy: number | null; at: string; grant_id?: string | null; sig?: string | null };

// Gọi từ /api/sync cho op kind "scan"; ném lỗi = op thất bại, trả về = đã xử lý (kể cả bị từ chối, đã ghi log)
export async function applyOfflineScan(supabase: SupabaseClient, payload: Record<string, unknown>, opId: string) {
  const p = payload as unknown as ScanPayload;
  const at = Date.parse(p.at);
  if (!/^[a-f0-9]{16,64}$/.test(p.token ?? "") || (p.action !== "check_in" && p.action !== "check_out") || !Number.isFinite(at))
    throw new Error("Lượt quét không hợp lệ");
  if (at > Date.now() + 5 * 60_000) throw new Error("Giờ quét nằm ở tương lai, máy sai giờ");
  if (at < Date.now() - 7 * 86_400_000) throw new Error("Lượt quét quá 7 ngày, không đồng bộ được");
  // Chữ ký chỉ để phát hiện quyền bị sửa trên máy; quyền thật được perform_scan_offline kiểm lại tại thời điểm quét
  if (p.grant_id && p.sig) {
    const { data } = await supabase.from("scan_permissions").select(GRANT_FIELDS).eq("id", p.grant_id).maybeSingle();
    if (data && !verifyGrant(data as Record<string, unknown>, p.sig)) throw new Error("Chữ ký quyền quét không hợp lệ");
  }
  const { data, error } = await supabase.rpc("perform_scan_offline", {
    p_token: p.token, p_action: p.action, p_lat: p.lat, p_lng: p.lng, p_accuracy: p.accuracy, p_at: p.at,
  });
  if (error) throw new Error(error.message);
  return { opId, result: data };
}
