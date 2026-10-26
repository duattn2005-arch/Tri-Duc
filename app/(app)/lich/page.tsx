import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { getProfile, isStaff } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { Calendar, type CalTicket } from "./Calendar";

const addDays = (d: string, n: number) => {
  const x = new Date(`${d}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + n);
  return x.toISOString().slice(0, 10);
};

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ tuan?: string }> }) {
  const { tuan } = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const base = tuan && /^\d{4}-\d{2}-\d{2}$/.test(tuan) ? tuan : dayKey(new Date());
  const monday = addDays(base, -((new Date(`${base}T00:00:00Z`).getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const supabase = await createClient();
  const cols = "id, code, title, status, priority, technician_id, scheduled_start";
  const [{ data: week }, { data: pool }, o] = await Promise.all([
    supabase.from("tickets").select(cols).gte("scheduled_start", `${monday}T00:00:00+07:00`).lt("scheduled_start", `${addDays(monday, 7)}T00:00:00+07:00`).neq("status", "cancelled"),
    staff ? supabase.from("tickets").select(cols).is("scheduled_start", null).not("status", "in", "(done,cancelled)").order("created_at") : { data: [] },
    staff ? getOptions() : null,
  ]);
  const techs = staff ? o!.technicians : [{ id: profile.id, full_name: profile.full_name }];

  return (
    <>
      <PageHeader
        title="Lịch làm việc"
        subtitle={staff ? "Kéo thả phiếu để phân công kỹ thuật viên và đổi ngày" : "Lịch được phân công cho bạn"}
        actions={
          <div className="flex flex-wrap items-center gap-1.5">
            <Link href={`/lich?tuan=${addDays(monday, -7)}`} className="btn-outline px-2" aria-label="Tuần trước"><ChevronLeft className="w-4 h-4" /></Link>
            <Link href="/lich" className="btn-outline">Tuần này</Link>
            <Link href={`/lich?tuan=${addDays(monday, 7)}`} className="btn-outline px-2" aria-label="Tuần sau"><ChevronRight className="w-4 h-4" /></Link>
            <span className="text-sm font-mono text-muted ml-1">{monday.slice(8)}/{monday.slice(5, 7)} – {days[6].slice(8)}/{days[6].slice(5, 7)}/{days[6].slice(0, 4)}</span>
          </div>
        }
      />
      <Calendar days={days} techs={techs} tickets={(week ?? []) as CalTicket[]} unscheduled={(pool ?? []) as CalTicket[]} canEdit={staff} />
    </>
  );
}
