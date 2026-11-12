import { redirect } from "next/navigation";
import { CalendarClock, CircleCheck, ClipboardList, Wrench } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { PeriodTabs, readPeriod } from "@/components/PeriodTabs";
import { PrintPreview } from "@/components/PrintPreview";
import { MiniStat } from "@/components/StatTiles";
import { Card, DataTable } from "@/components/ui";
import { isStaff, requireTech } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";
import { BarList } from "../kho/Charts";

type T = { id: string; technician_id: string | null; status: string; created_at: string; completed_at: string | null; scheduled_end: string | null; maintenance_plan_id: string | null };

// Báo cáo kỹ thuật tuần/tháng/quý: phiếu nhận, hoàn thành, bảo dưỡng, quá hạn, đề nghị theo từng KTV
export default async function TechReport({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const profile = await requireTech();
  if (!isStaff(profile.role)) redirect("/");
  const p = readPeriod(params, ["tuan", "thang", "quy"], "thang");
  const fromTs = new Date(`${p.from}T00:00:00+07:00`).toISOString(), toTs = new Date(`${p.to}T23:59:59+07:00`).toISOString();
  const supabase = await createClient();
  const [{ data: tk }, { data: staff }, { data: rq }] = await Promise.all([
    supabase.from("tickets").select("id, technician_id, status, created_at, completed_at, scheduled_end, maintenance_plan_id").or(`and(created_at.gte.${fromTs},created_at.lte.${toTs}),and(completed_at.gte.${fromTs},completed_at.lte.${toTs})`).limit(10000),
    supabase.from("profiles").select("id, full_name").eq("role", "technician"),
    supabase.from("tech_requests").select("created_by").gte("request_date", p.from).lte("request_date", p.to).limit(5000),
  ]);
  const tickets = (tk ?? []) as T[];
  const now = new Date().toISOString();
  const inRange = (v: string | null) => !!v && new Date(v).toISOString() >= fromTs && new Date(v).toISOString() <= toTs;
  const names = new Map((staff ?? []).map((s) => [s.id as string, s.full_name as string]));
  const rows = [...new Set([...names.keys(), ...tickets.map((t) => t.technician_id ?? "")])].map((id) => {
    const mine = tickets.filter((t) => (t.technician_id ?? "") === id);
    return {
      id: id || "none", name: id ? names.get(id) ?? "Nhân viên khác" : "Chưa phân công",
      received: mine.filter((t) => inRange(t.created_at)).length,
      done: mine.filter((t) => t.status === "done" && inRange(t.completed_at)).length,
      maintenance: mine.filter((t) => t.maintenance_plan_id && t.status === "done" && inRange(t.completed_at)).length,
      overdue: mine.filter((t) => !["done", "cancelled"].includes(t.status) && t.scheduled_end && t.scheduled_end < now).length,
      requests: (rq ?? []).filter((r) => (r.created_by ?? "") === id).length,
    };
  }).filter((r) => r.received || r.done || r.overdue || r.requests || r.id !== "none").sort((a, b) => b.done - a.done);
  const tot = (k: "received" | "done" | "maintenance" | "overdue" | "requests") => rows.reduce((a, r) => a + r[k], 0);
  const header = ["Kỹ thuật viên", "Phiếu nhận", "Hoàn thành", "Bảo dưỡng xong", "Đang quá hạn", "Đề nghị"];
  const table = [...rows.map((r) => [r.name, r.received, r.done, r.maintenance, r.overdue, r.requests]), ["Tổng cộng", tot("received"), tot("done"), tot("maintenance"), tot("overdue"), tot("requests")]];

  return (
    <>
      <PageHeader title="Báo cáo kỹ thuật" subtitle="Tổng hợp công việc kỹ thuật theo kỳ và theo kỹ thuật viên"
        actions={<>
          <PrintPreview title={`Báo cáo kỹ thuật ${p.label}`} header={header} rows={table} fileName={`Bao-cao-ky-thuat-${p.from}`} />
          <ExportExcel fileName={`Bao-cao-ky-thuat-${p.from}.xlsx`} header={header} rows={table} />
        </>} />
      <PeriodTabs path="/bao-cao-ky-thuat" params={params} kinds={["tuan", "thang", "quy"]} {...p} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Phiếu nhận trong kỳ" value={tot("received")} icon={ClipboardList} tone="primary" href="/phieu" />
        <MiniStat label="Hoàn thành" value={tot("done")} note={`${tot("maintenance")} phiếu bảo dưỡng`} icon={CircleCheck} tone="emerald" />
        <MiniStat label="Đang quá hạn" value={tot("overdue")} icon={CalendarClock} tone="rose" alert={tot("overdue") > 0} />
        <MiniStat label="Đề nghị kỹ thuật" value={tot("requests")} icon={Wrench} tone="amber" href="/de-nghi-ky-thuat" />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Hoàn thành theo kỹ thuật viên" icon={CircleCheck}><BarList data={rows.map((r) => ({ label: r.name, value: r.done, sub: `${r.received} nhận` }))} count empty="Chưa có phiếu hoàn thành trong kỳ" /></Card>
        <DataTable rows={rows} empty="Chưa có dữ liệu trong kỳ"
          columns={[
            { header: "Kỹ thuật viên", cell: (r) => r.name },
            { header: "Nhận", label: true, className: "text-right tabular-nums", cell: (r) => r.received },
            { header: "Xong", label: true, className: "text-right tabular-nums", cell: (r) => r.done },
            { header: "Quá hạn", label: true, className: "text-right tabular-nums", cell: (r) => r.overdue },
            { header: "Đề nghị", label: true, className: "text-right tabular-nums", cell: (r) => r.requests },
          ]} />
      </div>
    </>
  );
}
