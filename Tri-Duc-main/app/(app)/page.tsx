import { requireTech, isStaff } from "@/lib/auth";
import { getProducts } from "@/lib/products";
import { createClient } from "@/lib/supabase/server";
import { buildDashboard, type RawDevice, type RawPlan, type RawTech, type RawTicket } from "./_dash/data";
import { DashboardView } from "./_dash/View";

export default async function DashboardPage() {
  const profile = await requireTech();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  // shortcut: tính số liệu trong bộ nhớ, đủ cho vài nghìn phiếu/thiết bị; nhiều hơn thì chuyển sang view SQL
  let plans = supabase.from("maintenance_plans").select("id, title, next_due, technician_id, customers(name), devices(name)").eq("active", true).order("next_due").limit(50);
  if (!staff) plans = plans.eq("technician_id", profile.id);
  const [{ data: t }, { data: p }, { data: d }, { data: m }, { count }, products] = await Promise.all([
    supabase.from("tickets")
      .select("id, code, title, status, priority, technician_id, device_id, scheduled_start, scheduled_end, completed_at, created_at, devices(name, location, catalog_id, model), customers(name), technician:profiles!technician_id(full_name)")
      .order("created_at", { ascending: false }).limit(2000),
    staff ? supabase.from("profiles").select("id, full_name, avatar_path").eq("role", "technician").eq("active", true).order("full_name") : Promise.resolve({ data: null }),
    supabase.from("devices").select("id, code, name, model, location, catalog_id, customers(name)").limit(5000),
    plans,
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("read_at", null),
    getProducts(),
  ]);

  const data = buildDashboard({
    tickets: (t ?? []) as unknown as RawTicket[], techs: p as RawTech[] | null,
    devices: (d ?? []) as unknown as RawDevice[], plans: (m ?? []) as unknown as RawPlan[],
  });
  return <DashboardView data={data} name={profile.full_name ?? ""} avatar={profile.avatar_path} unread={count ?? 0} staff={staff} products={products} />;
}
