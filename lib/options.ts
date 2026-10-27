import { createClient } from "./supabase/server";

// Danh sách cho các ô chọn: khách hàng, thiết bị, KTV đang hoạt động
export async function getOptions() {
  const supabase = await createClient();
  const [c, d, t] = await Promise.all([
    supabase.from("customers").select("id, name").order("name"),
    supabase.from("devices").select("id, code, name, model, catalog_id, customer_id").order("code"),
    supabase.from("profiles").select("id, full_name").eq("role", "technician").eq("active", true).order("full_name"),
  ]);
  return { customers: c.data ?? [], devices: d.data ?? [], technicians: t.data ?? [] };
}
export type Options = Awaited<ReturnType<typeof getOptions>>;
