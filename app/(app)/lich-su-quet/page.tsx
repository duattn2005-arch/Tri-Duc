import { redirect } from "next/navigation";
import { Clock, Cpu, MapPin } from "lucide-react";
import { ListToolbar } from "@/components/ListToolbar";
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
  if (!isStaff(profile.role)) redirect("/");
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

      <ListToolbar
        active={[f.tu, f.den, staff && f.ktv, f.thiet_bi, f.hanh_dong, f.ket_qua].filter(Boolean).length}
        filters={
          <>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Từ ngày</span><input type="date" name="tu" defaultValue={f.tu} className="input" /></label>
              <label className="block"><span className="label">Đến ngày</span><input type="date" name="den" defaultValue={f.den} className="input" /></label>
            </div>
            {staff && (
              <label className="block"><span className="label">Kỹ thuật viên</span>
                <select name="ktv" defaultValue={f.ktv ?? ""} className="input">
                  <option value="">Tất cả KTV</option>
                  {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </label>
            )}
            <label className="block"><span className="label">Thiết bị</span>
              <select name="thiet_bi" defaultValue={f.thiet_bi ?? ""} className="input">
                <option value="">Tất cả thiết bị</option>
                {o.devices.map((d) => <option key={d.id} value={d.id}>{d.code} · {d.name}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block"><span className="label">Thao tác</span>
                <select name="hanh_dong" defaultValue={f.hanh_dong ?? ""} className="input">
                  <option value="">Tất cả</option>
                  <option value="check_in">Check-in</option>
                  <option value="check_out">Check-out</option>
                </select>
              </label>
              <label className="block"><span className="label">Kết quả</span>
                <select name="ket_qua" defaultValue={f.ket_qua ?? ""} className="input">
                  <option value="">Tất cả</option>
                  <option value="cho_phep">Cho phép</option>
                  <option value="tu_choi">Từ chối</option>
                </select>
              </label>
            </div>
          </>
        }
      />

      <DataTable
        rows={logs}
        empty={[f.tu, f.den, f.ktv, f.thiet_bi, f.hanh_dong, f.ket_qua].some(Boolean) ? "Không có lượt quét nào khớp bộ lọc. Bấm Lọc → Xóa lọc để xem tất cả." : "Chưa có lượt quét nào. Lượt check-in/check-out bằng mã QR sẽ hiện ở đây."}
        columns={[
          { header: "Kỹ thuật viên", className: "md:whitespace-nowrap", cell: (l) => <span className="font-semibold">{l.technician?.full_name ?? "—"}</span> },
          { header: "Loại", mobile: "badge", cell: (l) => <Pill className={l.action === "check_in" ? "bg-primary-soft text-primary-strong border-primary-line" : "bg-sky-50 text-sky-700 border-sky-200"}>{actionLabel[l.action]}</Pill> },
          { header: "Thời gian", icon: Clock, className: "md:whitespace-nowrap", cell: (l) => <span className="font-mono text-[13px]">{fmtDateTime(l.created_at)}</span> },
          { header: "Thiết bị", icon: Cpu, cell: (l) => <span className="wrap-break-word">{l.devices ? `${l.devices.code} · ${l.devices.name}` : <span className="text-danger">Không xác định thiết bị (mã QR sai hoặc thiết bị đã xóa)</span>}{l.tickets && <span className="text-subtle"> · Phiếu {l.tickets.code}</span>}</span> },
          {
            header: "Kết quả", mobile: "badge", cell: (l) => (
              <>
                <Pill className={l.allowed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-danger-soft text-danger border-danger/30"}>{l.allowed ? "Cho phép" : "Từ chối"}</Pill>
                {l.reason && <p className="text-[13px] text-danger mt-1 basis-full wrap-break-word">{l.reason}</p>}
              </>
            ),
          },
          {
            header: "GPS", icon: MapPin, cell: (l) => gps(l)
              ? <a href={`https://www.google.com/maps?q=${l.lat},${l.lng}`} target="_blank" rel="noreferrer" className="text-[13px] text-primary hover:underline">{gps(l)}</a>
              : <span className="text-[13px] text-subtle">Không có GPS</span>,
          },
        ]}
      />
    </>
  );
}
