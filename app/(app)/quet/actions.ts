"use server";

import { revalidatePath } from "next/cache";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ScanResult = { allowed: boolean; reason: string | null; device: string | null; device_code: string | null; at: string };

const validToken = (t: string) => /^[a-f0-9]{16,64}$/.test(t);

export async function lookupDevice(token: string) {
  await getProfile();
  if (!validToken(token)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("devices").select("code, name, location, customers(name)").eq("qr_token", token).maybeSingle();
  return data as { code: string; name: string; location: string | null; customers: { name: string } | null } | null;
}

// Kiểm quyền + ghi log nằm trong hàm perform_scan (security definer) phía database
export async function scan(token: string, action: "check_in" | "check_out", lat: number | null, lng: number | null, accuracy: number | null): Promise<ScanResult> {
  await getProfile();
  if (action !== "check_in" && action !== "check_out") throw new Error("Thao tác không hợp lệ");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("perform_scan", {
    p_token: token.slice(0, 128), p_action: action, p_lat: lat, p_lng: lng, p_accuracy: accuracy,
  });
  if (error) return { allowed: false, reason: error.code === "P0001" ? error.message : "Không ghi nhận được lượt quét, thử lại sau ít phút.", device: null, device_code: null, at: new Date().toISOString() };
  revalidatePath("/lich-su-quet");
  revalidatePath("/");
  return { ...(data as Omit<ScanResult, "at">), at: new Date().toISOString() };
}
