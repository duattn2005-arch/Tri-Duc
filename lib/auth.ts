import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient, supabaseConfigured } from "./supabase/server";
import type { Profile, Role } from "./types";

export const getProfile = cache(async (): Promise<Profile> => {
  await connection(); // luôn render theo request, kể cả khi build chưa có biến môi trường
  if (!supabaseConfigured) redirect("/dang-nhap");
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) redirect("/dang-nhap");
  const { data } = await supabase.from("profiles").select("*").eq("id", uid).single();
  if (!data || !data.active) redirect("/dang-nhap?loi=khoa");
  return data as Profile;
});

export const isStaff = (role: Role) => role === "admin" || role === "manager";

// Dùng trong server action: ném lỗi nếu không đủ quyền
export async function requireRole(...roles: Role[]) {
  const profile = await getProfile();
  if (!roles.includes(profile.role)) throw new Error("Bạn không có quyền thực hiện thao tác này");
  return profile;
}
