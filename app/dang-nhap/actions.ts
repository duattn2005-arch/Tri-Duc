"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(_: string | null, form: FormData) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email")),
    password: String(form.get("password")),
  });
  if (error) return /confirm/i.test(error.message) ? "Email chưa được xác nhận, hãy bấm link trong email đăng ký" : "Email hoặc mật khẩu không đúng";
  // Tài khoản chờ duyệt hoặc bị khóa: không cho giữ phiên
  const { data: p } = await supabase.from("profiles").select("active").eq("id", data.user.id).maybeSingle();
  if (!p?.active) {
    await supabase.auth.signOut();
    return "Tài khoản đang chờ quản trị viên duyệt hoặc đã bị khóa";
  }
  const next = String(form.get("next") || "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/dang-nhap");
}
