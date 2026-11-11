import { randomInt, scryptSync, timingSafeEqual } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

// Bỏ ký tự dễ nhầm (0/O, 1/I/L) để đọc/chép tay không sai
const ALPHA = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const pick = (n: number) => Array.from({ length: n }, () => ALPHA[randomInt(ALPHA.length)]).join("");

export const newRecoveryCode = () => { const c = pick(8); return `TD-${c.slice(0, 4)}-${c.slice(4)}`; };
export const tempPassword = () => `Td${pick(8).toLowerCase()}`;

// Người dùng gõ "td-7k4m 92qx" hay "7K4M92QX" đều được: lấy 8 ký tự cuối
const normalize = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-8);
// Muối = user id: cùng mã ở 2 tài khoản cho ra hash khác nhau
const hash = (code: string, userId: string) => scryptSync(normalize(code), userId, 32);

export const codeMatches = (code: string, userId: string, stored: string) =>
  normalize(code).length === 8 && timingSafeEqual(hash(code, userId), Buffer.from(stored, "hex"));

// Cấp mã mới (mã cũ hết hiệu lực), trả về mã dạng chữ để hiện cho người dùng MỘT lần
export async function issueRecoveryCode(admin: SupabaseClient, userId: string) {
  const code = newRecoveryCode();
  const { error } = await admin.from("account_recovery").upsert({
    user_id: userId, code_hash: hash(code, userId).toString("hex"), failed: 0, locked_until: null, updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Không tạo được mã khôi phục");
  return code;
}
