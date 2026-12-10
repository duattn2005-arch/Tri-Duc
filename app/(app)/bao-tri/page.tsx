import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { CalendarClock, Building2, Pause, Pencil, Play, Plus, Trash2, UserRound, Wrench } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Field, Modal } from "@/components/forms";
import { MoreMenu } from "@/components/MoreMenu";
import { DataTable, Pill, StatusBadge } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { dayKey, fmtDate } from "@/lib/format";
import { getOptions, type Options } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { statusLabel, type TicketStatus } from "@/lib/types";
import { categoryFor, imageFor, type Product } from "@/lib/catalog";
import { getProducts } from "@/lib/products";
import { deletePlan, savePlan, setPlanActive } from "./actions";
import { DevicePicker } from "./DevicePicker";

type Plan = {
  id: string; title: string; customer_id: string; device_id: string | null; technician_id: string | null; interval_months: number;
  next_due: string; lead_days: number; active: boolean; note: string | null;
  customers: { name: string } | null; devices: { code: string; name: string; model: string | null; catalog_id: string | null } | null; technician: { full_name: string } | null;
};
type PlanTicket = { id: string; code: string; status: TicketStatus; maintenance_plan_id: string; completed_at: string | null };
type Row = Plan & { open: PlanTicket | null; lastDone: string | null; days: number };

const intervals = [1, 2, 3, 6, 12, 24];
const daysUntil = (d: string, today: string) => Math.round((Date.parse(d) - Date.parse(today)) / 864e5);

function PlanFields({ o, p, products }: { o: Options; p?: Plan; products: Product[] }) {
  return (
    <>
      <Field label="Tên kế hoạch *"><input name="title" required defaultValue={p?.title} className="input" placeholder="VD: Bảo dưỡng máy thở khoa ICU" /></Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <DevicePicker customers={o.customers} customerId={p?.customer_id} deviceId={p?.device_id ?? ""}
          devices={o.devices.map((d) => ({ id: d.id, code: d.code, name: d.name, customer_id: d.customer_id, img: imageFor(d, products), cat: categoryFor(d, products) }))} />
        <Field label="Chu kỳ *">
          <select name="interval_months" defaultValue={p?.interval_months ?? 3} className="input">
            {intervals.map((m) => <option key={m} value={m}>{m} tháng/lần</option>)}
          </select>
        </Field>
        <Field label="Ngày bảo trì tới *"><input type="date" name="next_due" required defaultValue={p?.next_due ?? dayKey(new Date())} className="input" /></Field>
        <Field label="Tạo phiếu trước (ngày)"><input type="number" name="lead_days" min={0} max={60} defaultValue={p?.lead_days ?? 7} className="input" /></Field>
        <Field label="KTV phụ trách">
          <select name="technician_id" defaultValue={p?.technician_id ?? ""} className="input">
            <option value="">— Phân công sau —</option>
            {o.technicians.map((t) => <option key={t.id} value={t.id}>{t.full_name}</option>)}
          </select>
        </Field>
      </div>
      <Field label="Nội dung bảo trì / ghi chú"><textarea name="note" rows={3} defaultValue={p?.note ?? ""} className="input" placeholder="VD: Vệ sinh, thay lọc khí, kiểm tra cảm biến lưu lượng, hiệu chuẩn" /></Field>
      {p && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p.active} className="accent-primary" />Đang áp dụng (bỏ chọn để tạm dừng)</label>}
    </>
  );
}

export default async function MaintenancePage() {
  const profile = await getProfile();
  if (!isStaff(profile.role)) redirect("/");
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  // Dự phòng khi Cron chưa chạy: tạo phiếu cho kế hoạch tới hạn (không tạo trùng)
  if (staff) await supabase.rpc("generate_maintenance_tickets");
  const [{ data: p }, { data: t }, o, products] = await Promise.all([
    supabase.from("maintenance_plans").select("*, customers(name), devices(code, name, model, catalog_id), technician:profiles!technician_id(full_name)").order("next_due"),
    supabase.from("tickets").select("id, code, status, maintenance_plan_id, completed_at").not("maintenance_plan_id", "is", null).order("created_at", { ascending: false }).limit(2000),
    staff ? getOptions() : null,
    getProducts(),
  ]);
  const today = dayKey(new Date());
  const tickets = (t ?? []) as PlanTicket[];
  const rows: Row[] = ((p ?? []) as unknown as Plan[]).map((x) => {
    const mine = tickets.filter((k) => k.maintenance_plan_id === x.id);
    return {
      ...x,
      open: mine.find((k) => k.status !== "done" && k.status !== "cancelled") ?? null,
      lastDone: mine.filter((k) => k.completed_at).map((k) => k.completed_at!).sort().pop() ?? null,
      days: daysUntil(x.next_due, today),
    };
  });
  const active = rows.filter((r) => r.active);
  const soon = active.filter((r) => r.days <= 30).length;
  const doing = active.filter((r) => r.open).length;
  const header = ["Kế hoạch", "Chu kỳ (tháng)", "Bệnh viện", "Thiết bị", "Lần tới", "Lần gần nhất", "KTV", "Tình trạng", "Phiếu đang mở", "Trạng thái phiếu"];
  const table = rows.map((r) => [r.title, r.interval_months, r.customers?.name ?? "", r.devices ? `${r.devices.code} · ${r.devices.name}` : "", fmtDate(r.next_due), r.lastDone ? fmtDate(r.lastDone) : "", r.technician?.full_name ?? "", !r.active ? "Tạm dừng" : r.days < 0 ? `Quá hạn ${-r.days} ngày` : r.days <= 30 ? `Còn ${r.days} ngày` : "Đúng lịch", r.open?.code ?? "", r.open ? statusLabel[r.open.status] : ""]);

  return (
    <>
      <PageHeader
        title="Bảo trì định kỳ"
        actions={<>
          <ListExport title="Kế hoạch bảo trì định kỳ" header={header} rows={table} fileName="Ke-hoach-bao-tri" landscape />
          {staff && o && (
            <Modal title="Thêm kế hoạch bảo trì" triggerClassName="fab" label="Thêm kế hoạch" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm kế hoạch</span></>}>
            <ActionForm action={savePlan.bind(null, null)} submit="Tạo kế hoạch" resetOnSuccess><PlanFields o={o} products={products} /></ActionForm>
          </Modal>
          )}
        </>}
      />

      <div className="grid grid-cols-3 gap-3 mb-4">
        {([["Đang áp dụng", active.length, "text-fg"], ["Tới hạn trong 30 ngày", soon, soon ? "text-amber-700" : "text-fg"], ["Đang có phiếu bảo trì", doing, "text-primary"]] as const).map(([label, n, tone]) => (
          <div key={label} className="card p-3 lg:p-4">
            <p className={`text-[26px] font-bold leading-none tabular-nums ${tone}`}>{n}</p>
            <p className="text-[13px] text-muted mt-1.5 leading-tight">{label}</p>
          </div>
        ))}
      </div>

      <DataTable
        rows={rows}
        empty={staff ? "Chưa có kế hoạch bảo trì. Bấm “Thêm kế hoạch” để tạo kế hoạch đầu tiên cho bệnh viện." : "Chưa có kế hoạch bảo trì."}
        columns={[
          { header: "Kế hoạch", className: "min-w-[240px]", cell: (r) => <span className="font-semibold leading-snug">{r.title}</span> },
          { header: "Chu kỳ", label: true, className: "whitespace-nowrap", cell: (r) => `${r.interval_months} tháng` },
          {
            header: "Tình trạng", mobile: "badge", cell: (r) => !r.active
              ? <Pill className="bg-slate-100 text-slate-600 border-slate-200">Tạm dừng</Pill>
              : r.days < 0 ? <Pill className="bg-danger-soft text-danger border-danger/30">Quá hạn {-r.days} ngày</Pill>
              : r.days <= 30 ? <Pill className="bg-amber-50 text-amber-800 border-amber-200">Còn {r.days} ngày</Pill>
              : <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Đúng lịch</Pill>,
          },
          { header: "Bệnh viện", icon: Building2, className: "min-w-[160px]", cell: (r) => r.customers?.name ?? "—" },
          { header: "Mã thiết bị", label: true, className: "whitespace-nowrap", cell: (r) => (r.devices ? <span className="font-mono text-xs">{r.devices.code}</span> : <span className="text-subtle">Toàn bộ</span>) },
          { header: "Lần trước", label: true, className: "whitespace-nowrap", cell: (r) => (r.lastDone ? fmtDate(r.lastDone) : <span className="text-subtle">—</span>) },
          { header: "Lần tới", icon: CalendarClock, className: "whitespace-nowrap", cell: (r) => fmtDate(r.next_due) },
          { header: "KTV", icon: UserRound, className: "whitespace-nowrap", cell: (r) => r.technician?.full_name ?? <span className="text-subtle">Phân công sau</span> },
          // Mã phiếu và trạng thái phiếu: 2 cột riêng
          {
            header: "Phiếu bảo trì", icon: Wrench, cell: (r) => r.open
              ? <Link href={`/phieu/${r.open.id}`} className="font-mono text-xs whitespace-nowrap text-primary hover:underline">{r.open.code}</Link>
              : <span className="text-subtle whitespace-nowrap" title={`Hệ thống tự tạo phiếu trước ${r.lead_days} ngày`}>Chưa tạo</span>,
          },
          { header: "Trạng thái phiếu", mobile: "badge", cell: (r) => (r.open ? <StatusBadge s={r.open.status} /> : <span className="text-subtle">—</span>) },
          ...(staff && o ? [{
            header: "Thao tác", cell: (r: Row) => (
              <MoreMenu label="Thao tác kế hoạch">
                <Modal title={`Sửa · ${r.title}`} triggerClassName="btn-outline w-full" label="Sửa kế hoạch" trigger={<><Pencil className="w-4 h-4" />Sửa kế hoạch</>}>
                  <ActionForm action={savePlan.bind(null, r.id)}><PlanFields o={o} p={r} products={products} /></ActionForm>
                </Modal>
                <ActionButton action={setPlanActive.bind(null, r.id, !r.active)} className="btn-outline w-full" done={r.active ? "Đã tạm dừng" : "Đã áp dụng lại"}>
                  {r.active ? <><Pause className="w-4 h-4" />Tạm dừng</> : <><Play className="w-4 h-4" />Áp dụng lại</>}
                </ActionButton>
                <ActionButton action={deletePlan.bind(null, r.id)} done="Đã xóa kế hoạch" confirm={`Xóa kế hoạch “${r.title}”? Các phiếu đã tạo vẫn được giữ.`} className="btn-outline w-full text-danger hover:text-danger hover:bg-danger-soft hover:border-danger/30">
                  <Trash2 className="w-4 h-4" />Xóa kế hoạch
                </ActionButton>
              </MoreMenu>
            ),
          }] : []),
        ]}
      />
    </>
  );
}
