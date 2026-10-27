import { brand } from "@/config/brand";
import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildDashboard, type RawLog, type RawTech, type RawTicket } from "./_dash/data";
import { DashboardView } from "./_dash/View";
import { statusFromTickets } from "@/components/device-anim/models";

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ thang?: string; ngay?: string }> }) {
  const sp = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  // shortcut: tính số liệu trong bộ nhớ, đủ cho vài nghìn phiếu; nhiều hơn thì chuyển sang view SQL
  const [{ data: t }, { data: l }, { data: p }, { count }] = await Promise.all([
    supabase.from("tickets")
      .select("id, code, title, status, priority, technician_id, scheduled_start, scheduled_end, completed_at, created_at, devices(name, location), customers(name), technician:profiles!technician_id(full_name)")
      .order("created_at", { ascending: false }).limit(2000),
    supabase.from("scan_logs").select("technician_id, action, allowed, created_at, devices(name, location, customers(name))").gte("created_at", since).order("created_at", { ascending: false }),
    staff ? supabase.from("profiles").select("id, full_name, avatar_path").eq("role", "technician").eq("active", true).order("full_name") : Promise.resolve({ data: null }),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", profile.id).is("read_at", null),
  ]);

  // Máy mô phỏng trên Hero: thiết bị CS-680 trong database (nếu có), trạng thái theo phiếu đang mở của máy
  const { data: dev } = await supabase.from("devices").select("id").or("name.ilike.%CS-680%,model.ilike.%CS-680%,name.ilike.%CS680%,model.ilike.%CS680%").limit(1).maybeSingle();
  const { data: devOpen } = dev ? await supabase.from("tickets").select("status").eq("device_id", dev.id).not("status", "in", "(done,cancelled)") : { data: [] };
  const machine = statusFromTickets(devOpen ?? []);

  const data = buildDashboard(
    { tickets: (t ?? []) as unknown as RawTicket[], logs: (l ?? []) as unknown as RawLog[], techs: p as RawTech[] | null },
    { month: sp.thang, day: sp.ngay },
  );
  return <DashboardView data={data} name={profile.full_name ?? ""} avatar={profile.avatar_path} unit={brand.companyName} unread={count ?? 0} staff={staff} machine={machine} />;
}
