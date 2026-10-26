import { Ban, CalendarRange, Crosshair, Plus, Trash2 } from "lucide-react";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Field, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { fmtDateTime, toLocalInput } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { scopeLabel, type ScanScope } from "@/lib/types";
import { createPermission, deletePermission, revokePermission } from "./actions";
import { ScopeFields } from "./ScopeFields";

type Perm = {
  id: string; scope: ScanScope; valid_from: string; valid_to: string; note: string | null;
  technician: { full_name: string } | null; devices: { code: string; name: string } | null;
  customers: { name: string } | null; tickets: { code: string; title: string } | null;
};

export default async function PermissionsPage({ searchParams }: { searchParams: Promise<{ hieu_luc?: string; ktv?: string }> }) {
  const { hieu_luc, ktv } = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const now = new Date().toISOString();

  let query = supabase
    .from("scan_permissions")
    .select("id, scope, valid_from, valid_to, note, technician:profiles!technician_id(full_name), devices(code, name), customers(name), tickets(code, title)")
    .order("valid_to", { ascending: false });
  if (hieu_luc === "con_han") query = query.lte("valid_from", now).gt("valid_to", now);
  if (hieu_luc === "het_han") query = query.lte("valid_to", now);
  if (staff && ktv) query = query.eq("technician_id", ktv);
  const [{ data }, o, { data: tickets }] = await Promise.all([
    query,
    getOptions(),
    staff ? supabase.from("tickets").select("id, code, title").not("status", "in", "(done,cancelled)").order("created_at", { ascending: false }) : { data: [] },
  ]);
  const perms = (data ?? []) as unknown as Perm[];

  const state = (p: Perm) =>
    +new Date(p.valid_to) <= Date.now() ? <Pill className="bg-slate-100 text-slate-600 border-slate-200">Hết hạn</Pill>
      : +new Date(p.valid_from) > Date.now() ? <Pill className="bg-amber-50 text-amber-800 border-amber-200">Chưa hiệu lực</Pill>
        : <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Còn hạn</Pill>;
  const target = (p: Perm) =>
    (p.scope === "device" ? p.devices && `${p.devices.code} · ${p.devices.name}` : p.scope === "customer" ? p.customers?.name : p.tickets && `${p.tickets.code} · ${p.tickets.title}`) || "—";
  const in7days = new Date(Date.now() + 7 * 864e5).toISOString();

  return (
    <>
      <PageHeader
        title="Phân quyền quét"
        subtitle={staff ? "KTV chỉ check-in/check-out được khi có quyền còn hạn theo thiết bị, khách hàng hoặc phiếu" : "Quyền quét QR của bạn"}
        actions={staff && (
          <Modal title="Cấp quyền quét" triggerClassName="fab" label="Cấp quyền" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Cấp quyền</span></>}>
            <ActionForm action={createPermission} submit="Cấp quyền" done="Đã cấp quyền quét">
              <Field label="Kỹ thuật viên *">
                <select name="technician_id" required className="input">
                  <option value="">— Chọn —</option>
                  {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </Field>
              <ScopeFields o={o} tickets={tickets ?? []} />
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Hiệu lực từ"><input type="datetime-local" name="valid_from" defaultValue={toLocalInput(now)} className="input" /></Field>
                <Field label="Đến *"><input type="datetime-local" name="valid_to" required defaultValue={toLocalInput(in7days)} className="input" /></Field>
              </div>
              <Field label="Ghi chú"><input name="note" className="input" placeholder="VD: Bảo trì định kỳ quý 4" /></Field>
            </ActionForm>
          </Modal>
        )}
      />

      <ListToolbar
        active={[hieu_luc, staff && ktv].filter(Boolean).length}
        filters={
          <>
            <label className="block"><span className="label">Hiệu lực</span>
              <select name="hieu_luc" defaultValue={hieu_luc ?? ""} className="input">
                <option value="">Tất cả</option>
                <option value="con_han">Còn hạn</option>
                <option value="het_han">Hết hạn</option>
              </select>
            </label>
            {staff && (
              <label className="block"><span className="label">Kỹ thuật viên</span>
                <select name="ktv" defaultValue={ktv ?? ""} className="input">
                  <option value="">Tất cả KTV</option>
                  {o.technicians.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                </select>
              </label>
            )}
          </>
        }
      />

      <DataTable
        rows={perms}
        empty={hieu_luc || ktv ? "Không có quyền quét nào khớp bộ lọc. Bấm Lọc → Xóa lọc để xem tất cả." : staff ? "Chưa có quyền quét nào. Bấm Cấp quyền để cho KTV check-in/check-out thiết bị." : "Bạn chưa được cấp quyền quét. Liên hệ quản lý để được cấp quyền trước khi check-in."}
        columns={[
          { header: "Kỹ thuật viên", className: "md:whitespace-nowrap", cell: (p) => <span className="font-semibold wrap-break-word">{p.technician?.full_name ?? "—"}</span> },
          { header: "Trạng thái", mobile: "badge", cell: (p) => state(p) },
          { header: "Phạm vi", icon: Crosshair, cell: (p) => <span className="wrap-break-word"><span className="text-subtle">{scopeLabel[p.scope]}:</span> {target(p)}{p.note && <span className="text-subtle"> · {p.note}</span>}</span> },
          { header: "Thời hạn", icon: CalendarRange, className: "md:whitespace-nowrap", cell: (p) => <span className="text-[13px] font-mono">{fmtDateTime(p.valid_from)} → {fmtDateTime(p.valid_to)}</span> },
          ...(staff ? [{
            header: "Thao tác", cell: (p: Perm) => (
              <>
                {+new Date(p.valid_to) > Date.now() && (
                  <ActionButton action={revokePermission.bind(null, p.id)} confirm="Thu hồi quyền này ngay?" done="Đã thu hồi quyền" className="btn-outline px-2.5">
                    <Ban className="w-4 h-4" />Thu hồi
                  </ActionButton>
                )}
                <ActionButton action={deletePermission.bind(null, p.id)} confirm="Xóa hẳn quyền này?" done="Đã xóa quyền" className="btn-outline px-2.5 text-danger">
                  <Trash2 className="w-4 h-4" /><span className="lg:sr-only">Xóa</span>
                </ActionButton>
              </>
            ),
          }] : []),
        ]}
      />
    </>
  );
}
