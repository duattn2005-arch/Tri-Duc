"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type SignUpState = { error?: string; ok?: boolean } | null;

// KTV tự đăng ký: tài khoản tạo ở trạng thái chờ duyệt (xem handle_new_user), admin duyệt mới dùng được
export async function signUp(_: SignUpState, form: FormData): Promise<SignUpState> {
  const full_name = String(form.get("full_name") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (full_name.length < 2) return { error: "Nhập họ tên" };
  if (!/^[0-9 +.]{9,15}$/.test(phone)) return { error: "Số điện thoại không hợp lệ" };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Email không hợp lệ" };
  if (password.length < 8) return { error: "Mật khẩu tối thiểu 8 ký tự" };
  if (password !== form.get("password2")) return { error: "Mật khẩu nhập lại không khớp" };

  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name, phone }, emailRedirectTo: `${origin}/dang-nhap?da_xac_nhan=1` },
  });
  if (error) {
    if (/already|registered/i.test(error.message)) return { error: "Email này đã được đăng ký" };
    if (/rate|limit/i.test(error.message)) return { error: "Hệ thống đang bận gửi email, thử lại sau ít phút" };
    if (/not authorized/i.test(error.message)) return { error: "Hệ thống chưa gửi được email xác nhận tới địa chỉ này, hãy báo quản trị viên" };
    if (/invalid/i.test(error.message)) return { error: "Email không hợp lệ hoặc không tồn tại" };
    if (/password/i.test(error.message)) return { error: "Mật khẩu quá yếu, hãy dùng chữ hoa, chữ thường và số" };
    return { error: error.message };
  }
  // Chưa được duyệt thì không giữ phiên đăng nhập
  if (data.session) await supabase.auth.signOut();
  return { ok: true };
}
