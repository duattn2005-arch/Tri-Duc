"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { normalizePhone, phoneEmail } from "@/lib/phone";
import { issueRecoveryCode } from "@/lib/recovery";

export type SignUpState = { error?: string; ok?: boolean; code?: string } | null;

// Bộ phận được tự chọn (chỉ vai trò nhân viên); khớp danh sách trong handle_new_user
const DEPTS = ["technician", "sales", "warehouse", "accountant", "import_export"];

// Nhân viên tự đăng ký bằng SĐT + mật khẩu, không cần email.
// Tạo qua service role nhưng KHÔNG đặt app_metadata.role -> handle_new_user tạo tài khoản theo bộ phận, khóa chờ duyệt, báo admin.
export async function signUp(_: SignUpState, form: FormData): Promise<SignUpState> {
  if (form.get("website")) return { ok: true }; // ô bẫy chống bot (người thật không thấy ô này)
  const full_name = String(form.get("full_name") ?? "").trim().slice(0, 100);
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  const password = String(form.get("password") ?? "");
  if (full_name.length < 2) return { error: "Nhập họ tên" };
  if (!phone) return { error: "Số điện thoại phải có 10 số, ví dụ 0903123456" };
  if (password.length < 8) return { error: "Mật khẩu tối thiểu 8 ký tự" };
  if (password !== form.get("password2")) return { error: "Mật khẩu nhập lại không khớp" };
  const dept = String(form.get("dept") ?? "");
  if (!DEPTS.includes(dept)) return { error: "Chọn bộ phận" };

  const admin = createServiceClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: phoneEmail(phone),
    password,
    email_confirm: true,
    user_metadata: { full_name, phone, dept },
  });
  if (error) {
    if (/already|registered|exists/i.test(error.message)) return { error: "Số điện thoại này đã được đăng ký" };
    if (/password/i.test(error.message)) return { error: "Mật khẩu quá yếu, hãy dùng chữ hoa, chữ thường và số" };
    return { error: "Không đăng ký được, thử lại sau hoặc liên hệ công ty" };
  }
  return { ok: true, code: await issueRecoveryCode(admin, data.user.id) };
}
