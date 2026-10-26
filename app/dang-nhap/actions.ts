"use server";

import { redirect } from "next/navigation";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { getProfile } from "@/lib/auth";
import { issueRecoveryCode } from "@/lib/recovery";
import { loginEmail } from "@/lib/phone";

export async function signIn(_: string | null, form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: loginEmail(String(form.get("email") ?? "")),
    password: String(form.get("password")),
  });
  if (error) return "Số điện thoại/email hoặc mật khẩu không đúng";
  // Tài khoản chờ duyệt hoặc bị khóa: không cho giữ phiên
  const { data: p } = await supabase.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!p?.active) {
    await supabase.auth.signOut();
    return "Tài khoản đang chờ quản trị viên duyệt hoặc đã bị khóa";
  }
  const next = String(form.get("next") || "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function changePassword(fd: FormData) {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Mật khẩu tối thiểu 8 ký tự" };
  if (password !== fd.get("password2")) return { error: "Mật khẩu nhập lại không khớp" };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: /same|different/i.test(error.message) ? "Mật khẩu mới phải khác mật khẩu cũ" : "Không đổi được mật khẩu, thử đăng nhập lại" };
}

// Người đang đăng nhập tự tạo mã khôi phục mới (mã cũ hết hiệu lực)
export async function issueMyRecoveryCode() {
  const profile = await getProfile();
  return issueRecoveryCode(createServiceClient(), profile.id);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/dang-nhap");
}
