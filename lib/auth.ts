import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient, supabaseConfigured } from "./supabase/server";
import type { Profile, Role } from "./types";
import type { Levels, ModKey } from "./records";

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
// Phân hệ kinh doanh (khớp can_sell()/is_sales_lead() trong schema.sql)
export const canSell = (role: Role) => role === "admin" || role === "sales_manager" || role === "sales";
export const isSalesLead = (role: Role) => role === "admin" || role === "sales_manager";
// Bộ phận kinh doanh không dùng các trang kỹ thuật
export const isSalesOnly = (role: Role) => role === "sales_manager" || role === "sales";
// Phân hệ kho (khớp can_stock()/is_stock_keeper() trong schema.sql)
export const canStock = (role: Role) => role === "admin" || role === "manager" || role === "warehouse";
export const isStockKeeper = (role: Role) => role === "admin" || role === "warehouse";

// Trang kỹ thuật: nhân viên kinh doanh về Tổng quan kinh doanh (dữ liệu vẫn được RLS chặn)
export async function requireTech() {
  const profile = await getProfile();
  if (isSalesOnly(profile.role)) redirect("/kinh-doanh");
  if (profile.role === "warehouse") redirect("/kho");
  return profile;
}

// Dùng trong server action: ném lỗi nếu không đủ quyền
export async function requireRole(...roles: Role[]) {
  const profile = await getProfile();
  if (!roles.includes(profile.role)) throw new Error("Bạn không có quyền thực hiện thao tác này");
  return profile;
}

// Mức quyền từng phân hệ TRÍ ĐỨC ONE (0 không, 1 xem, 2 nhập, 3 duyệt) – khớp module_level() trong schema.sql
export const getLevels = cache(async (): Promise<Levels> => {
  await getProfile();
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_module_levels");
  return (data ?? {}) as Levels;
});

// Trang thuộc phân hệ: không đủ quyền xem thì về trang chính của vai trò
export async function requireModule(mod: ModKey, min = 1) {
  const [profile, levels] = await Promise.all([getProfile(), getLevels()]);
  const level = levels[mod] ?? 0;
  if (level < min) redirect(isSalesOnly(profile.role) ? "/kinh-doanh" : profile.role === "warehouse" ? "/kho" : "/");
  return { profile, level, levels };
}
