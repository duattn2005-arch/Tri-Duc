"use server";

import { revalidatePath } from "next/cache";
import { backupSoon } from "@/lib/backup";
import { getProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type ScanResult = { allowed: boolean; reason: string | null; device: string | null; device_code: string | null; at: string };

export type DeviceLookup = { code: string; name: string; location: string | null; qr_token: string; customers: { name: string } | null };

export async function lookupDevice(tokenOrCode: string): Promise<DeviceLookup | null> {
  await getProfile();
  const raw = tokenOrCode.trim();
  if (!raw) return null;
  const supabase = await createClient();
  // 1. Thử theo QR token
  if (/^[a-f0-9]{16,64}$/i.test(raw)) {
    const { data } = await supabase.from("devices").select("code, name, location, qr_token, customers(name)").eq("qr_token", raw).maybeSingle();
    if (data) return data as unknown as DeviceLookup;
  }
  // 2. Thử theo mã thiết bị (VD: TB-0001)
  const { data } = await supabase.from("devices").select("code, name, location, qr_token, customers(name)").ilike("code", raw).maybeSingle();
  return (data as unknown as DeviceLookup) ?? null;
}

// Kiểm quyền + ghi log nằm trong hàm perform_scan (security definer) phía database
export async function scan(
  token: string,
  action: "check_in" | "check_out",
  lat: number | null,
  lng: number | null,
  accuracy: number | null,
  ticketId?: string | null
): Promise<ScanResult> {
  await getProfile();
  backupSoon();
  if (action !== "check_in" && action !== "check_out") throw new Error("Thao tác không hợp lệ");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("perform_scan", {
    p_token: token.slice(0, 128),
    p_action: action,
    p_lat: lat,
    p_lng: lng,
    p_accuracy: accuracy,
    p_ticket_id: ticketId || null,
  });
  if (error) return { allowed: false, reason: error.code === "P0001" ? error.message : "Không ghi nhận được lượt quét, thử lại sau ít phút.", device: null, device_code: null, at: new Date().toISOString() };
  revalidatePath("/lich-su-quet");
  revalidatePath("/");
  if (ticketId) revalidatePath(`/phieu/${ticketId}`);
  return { ...(data as Omit<ScanResult, "at">), at: new Date().toISOString() };
}
