"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { normalizePhone, phoneEmail } from "@/lib/phone";
import { codeMatches, issueRecoveryCode } from "@/lib/recovery";

export type RecoverState = { error?: string; newCode?: string; requested?: boolean } | null;

const MAX_FAILS = 5;
const LOCK_MIN = 15;

// Tìm tài khoản theo SĐT (đăng nhập bằng SĐT) hoặc theo số điện thoại trong hồ sơ
async function findUser(phone: string) {
  const admin = createServiceClient();
  const { data } = await admin.from("profiles").select("id, full_name, reset_requested_at")
    .or(`email.eq.${phoneEmail(phone)},phone.eq.${phone}`).limit(1).maybeSingle();
  return { admin, user: data };
}

// Cách 1: SĐT + mã khôi phục -> đặt mật khẩu mới, cấp mã khôi phục mới
export async function recoverWithCode(_: RecoverState, form: FormData): Promise<RecoverState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "");
  const password = String(form.get("password") ?? "");
  if (!phone) return { error: "Số điện thoại phải có 10 số" };
  if (password.length < 8) return { error: "Mật khẩu mới tối thiểu 8 ký tự" };
  if (password !== form.get("password2")) return { error: "Mật khẩu nhập lại không khớp" };

  const wrong = { error: "Số điện thoại hoặc mã khôi phục không đúng" };
  const { admin, user } = await findUser(phone);
  if (!user) return wrong;
  const { data: rec } = await admin.from("account_recovery").select("*").eq("user_id", user.id).maybeSingle();
  if (!rec) return { error: "Tài khoản này chưa có mã khôi phục. Hãy chọn mục “Không có mã” để gửi yêu cầu cho quản trị viên" };
  if (rec.locked_until && new Date(rec.locked_until) > new Date())
    return { error: `Nhập sai quá nhiều lần, thử lại sau ${LOCK_MIN} phút hoặc gửi yêu cầu cho quản trị viên` };

  if (!codeMatches(code, user.id, rec.code_hash)) {
    const failed = rec.failed + 1;
    await admin.from("account_recovery").update(
      failed >= MAX_FAILS
        ? { failed: 0, locked_until: new Date(Date.now() + LOCK_MIN * 60000).toISOString() }
        : { failed },
    ).eq("user_id", user.id);
    return failed >= MAX_FAILS ? { error: `Nhập sai ${MAX_FAILS} lần, tạm khóa ${LOCK_MIN} phút` } : wrong;
  }

  const { error } = await admin.auth.admin.updateUserById(user.id, { password });
  if (error) return { error: /password/i.test(error.message) ? "Mật khẩu quá yếu" : "Không đặt được mật khẩu, thử lại sau" };
  await admin.from("profiles").update({ reset_requested_at: null }).eq("id", user.id);
  // Mã đã dùng thì bỏ, cấp mã mới
  return { newCode: await issueRecoveryCode(admin, user.id) };
}

// Cách 2: gửi yêu cầu cho admin. Luôn trả lời giống nhau để không lộ SĐT nào có tài khoản.
export async function requestReset(_: RecoverState, form: FormData): Promise<RecoverState> {
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { error: "Số điện thoại phải có 10 số" };
  const { admin, user } = await findUser(phone);
  // Chống spam: mỗi tài khoản báo admin tối đa 1 lần / 10 phút
  if (user && (!user.reset_requested_at || Date.now() - +new Date(user.reset_requested_at) > 10 * 60000)) {
    await admin.from("profiles").update({ reset_requested_at: new Date().toISOString() }).eq("id", user.id);
    const { data: admins } = await admin.from("profiles").select("id").eq("role", "admin").eq("active", true);
    if (admins?.length)
      await admin.from("notifications").insert(admins.map((a) => ({
        user_id: a.id,
        title: "Yêu cầu cấp lại mật khẩu",
        body: `${user.full_name} (${phone}) quên mật khẩu`,
        link: "/ky-thuat-vien?vai_tro=cap_lai_mk",
      })));
  }
  return { requested: true };
}
