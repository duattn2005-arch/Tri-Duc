import { MapPin } from "lucide-react";
import { FilterPanel } from "@/components/FilterPanel";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Pill } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { dayKey, fmtDateTime } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "./ExportExcel";

type Log = {
  id: string; action: "check_in" | "check_out"; allowed: boolean; reason: string | null; lat: number | null; lng: number | null; accuracy: number | null; created_at: string;
  technician: { full_name: string } | null; devices: { code: string; name: string } | null; tickets: { code: string } | null;
};

const actionLabel = { check_in: "Check-in", check_out: "Check-out" };

export default async function ScanHistoryPage({ searchParams }: { searchParams: Promise<{ tu?: string; den?: string; ktv?: string; ket_qua?: string; hanh_dong?: string; thiet_bi?: string }> }) {
  const f = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const isDate = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

  let query = supabase
    .from("scan_logs")
    .select("id, action, allowed, reason, lat, lng, accuracy, created_at, technician:profiles!technician_id(full_name), devices(code, name), tickets(code)")
    .order("created_at", { ascending: false })
    .limit(1000); // shortcut: tối đa 1000 dòng mới nhất, cần phân trang nếu nhiều hơn
  if (isDate(f.tu)) query = query.gte("created_at", `${f.tu}T00:00:00+07:00`);
  if (isDate(f.den)) query = query.lte("created_at", `${f.den}T23:59:59.999+07:00`);
  if (staff && f.ktv) query = query.eq("technician_id", f.ktv);
  if (f.thiet_bi) query = query.eq("device_id", f.thiet_bi);
  if (f.ket_qua === "cho_phep") query = query.eq("allowed", true);
  if (f.ket_qua === "tu_choi") query = query.eq("allowed", false);
  if (f.hanh_dong === "check_in" || f.hanh_dong === "check_out") query = query.eq("action", f.hanh_dong);
  const [{ data }, o] = await Promise.all([query, getOptions()]);
  const logs = (data ?? []) as unknown as Log[];
  const gps = (l: Log) => (l.lat != null && l.lng != null ? `${l.lat.toFixed(5)}, ${l.lng.toFixed(5)}` : "");

  return (
    <>
      <PageHeader
        title="Lịch sử quét"
        subtitle="Nhật ký check-in / check-out, gồm cả lượt bị từ chối"
        actions={
          <ExportExcel
            fileName={`lich-su-quet-${dayKey(new Date())}.xlsx`}
            header={["Thời gian", "Kỹ thuật viên", "Mã thiết bị", "Thiết bị", "Phiếu", "Thao tác", "Kết quả", "Lý do", "Vĩ độ", "Kinh độ", "Sai số GPS (m)"]}
            rows={logs.map((l) => [
              fmtDateTime(l.created_at), l.technician?.full_name ?? "", l.devices?.code ?? "", l.devices?.name ?? "", l.tickets?.code ?? "",
              actionLabel[l.action], l.allowed ? "Cho phép" : "Từ chối", l.reason ?? "",
              l.lat?.toString() ?? "", l.lng?.toString() ?? "", l.accuracy != null ? Math.round(l.accuracy).toString() : "",
            ])}
          />
        }
      />

      <FilterPanel active={[f.tu, f.den, staff && f.ktv, f.thiet_bi, f.hanh_dong, f.ket_qua].filter(Boolean).length}>
        <label className="text-xs text-[#505f76]">Từ ngày<input type="date" name="tu" defaultValue={f.tu} className="input mt-0.5" /></label>
        <label className="text-xs text-[#505f76]">Đến ngày<input type="date" name="den" defaultValue={f.den} className="input mt-0.5" /></label>
        {staff && (
          <select name="ktv" defaultValue={f.ktv ?? ""} className="input" aria-label="Kỹ thuật viên">
            <option value="">Tất cả KTV</option>
            {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        )}
        <select name="thiet_bi" defaultValue={f.thiet_bi ?? ""} className="input" aria-label="Thiết bị">
          <option value="">Tất cả thiết bị</option>
          {o.devices.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
        </select>
        <select name="hanh_dong" defaultValue={f.hanh_dong ?? ""} className="input" aria-label="Thao tác">
          <option value="">Mọi thao tác</option>
          <option value="check_in">Check-in</option>
          <option value="check_out">Check-out</option>
        </select>
        <select name="ket_qua" defaultValue={f.ket_qua ?? ""} className="input" aria-label="Kết quả">
          <option value="">Mọi kết quả</option>
          <option value="cho_phep">Cho phép</option>
          <option value="tu_choi">Từ chối</option>
        </select>
      </FilterPanel>

      <DataTable
        rows={logs}
        empty="Không có lượt quét nào"
        columns={[
          { header: "Thời gian", cell: (l) => <span className="font-mono text-xs">{fmtDateTime(l.created_at)}</span> },
          { header: "Kỹ thuật viên", cell: (l) => l.technician?.full_name ?? "—" },
          { header: "Thiết bị", cell: (l) => <>{l.devices ? `${l.devices.code} · ${l.devices.name}` : "Mã không hợp lệ"}{l.tickets && <p className="text-xs text-[#64748b]">{l.tickets.code}</p>}</> },
          { header: "Loại", mobile: "badge", cell: (l) => <span className="text-xs font-semibold text-[#505f76]">{actionLabel[l.action]}</span> },
          {
            header: "Kết quả", mobile: "badge", cell: (l) => (
              <>
                <Pill className={l.allowed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-rose-50 text-rose-700 border-rose-200"}>{l.allowed ? "Cho phép" : "Từ chối"}</Pill>
                {l.reason && <p className="text-xs text-rose-700 mt-1">{l.reason}</p>}
              </>
            ),
          },
          {
            header: "GPS", cell: (l) => gps(l)
              ? <a href={`https://www.google.com/maps?q=${l.lat},${l.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#0e7c86] hover:underline"><MapPin className="w-3.5 h-3.5" />{gps(l)}</a>
              : <span className="text-xs text-[#94a3b8]">Không có</span>,
          },
        ]}
      />
    </>
  );
}
