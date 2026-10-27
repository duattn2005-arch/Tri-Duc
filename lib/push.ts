import crypto from "node:crypto";

// Khóa VAPID + khóa gọi webhook suy ra cố định từ SUPABASE_SERVICE_ROLE_KEY: không cần thêm biến môi trường.
// Đổi service role key thì mọi máy phải bật lại thông báo (đăng ký cũ hết hiệu lực).
const seed = (label: string) => crypto.createHash("sha256").update(`${process.env.SUPABASE_SERVICE_ROLE_KEY}:${label}`).digest();

export const pushConfigured = () => !!process.env.SUPABASE_SERVICE_ROLE_KEY;
export const pushSecret = () => seed("push-webhook").toString("hex");

export function vapidKeys() {
  const priv = seed("vapid");
  const ecdh = crypto.createECDH("prime256v1");
  ecdh.setPrivateKey(priv);
  return { publicKey: ecdh.getPublicKey().toString("base64url"), privateKey: priv.toString("base64url") };
}

export const secretMatches = (given: string | null) => {
  const a = Buffer.from(given ?? ""), b = Buffer.from(pushSecret());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
