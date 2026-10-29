import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildDashboard, type RawTech, type RawTicket } from "./_dash/data";
import { DashboardView } from "./_dash/View";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ thang?: string; ngay?: string }> }) {
  const sp = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  // shortcut: tính số liệu trong bộ nhớ, đủ cho vài nghìn phiếu; nhiều hơn thì chuyển sang view SQL
  const [{ data: t }, { data: p }, { count }] = await Promise.all([
    supabase.from("tickets")
      .select("id, code, title, status, priority, technician_id, scheduled_start, scheduled_end, completed_at, created_at, devices(name, location), customers(name), technician:profiles!technician_id(full_name)")
      .order("created_at", { ascending: false }).limit(2000),
    staff ? supabase.from("profiles").select("id, full_name, avatar_path").eq("role", "technician").eq("active", true).order("full_name") : Promise.resolve({ data: null }),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("read_at", null),
  ]);

  const data = buildDashboard({ tickets: (t ?? []) as unknown as RawTicket[], techs: p as RawTech[] | null }, { month: sp.thang, day: sp.ngay });
  return <DashboardView data={data} name={profile.full_name ?? ""} avatar={profile.avatar_path} unread={count ?? 0} staff={staff} />;
}
