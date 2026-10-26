import { BarChart3, MapPin, Pencil, Phone, UserCheck, UserPlus } from "lucide-react";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Field, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { dayKey, fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { roleLabel, type Profile, type Role } from "@/lib/types";
import { isPhoneEmail } from "@/lib/phone";
import { approveUser, createUser, updateUser } from "./actions";
import { TempPasswordButton } from "./TempPasswordButton";

const RoleSelect = ({ value = "technician" }: { value?: Role }) => (
  <select name="role" defaultValue={value} className="input">
    {Object.entries(roleLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
);

type Row = Profile & { open: number; doneMonth: number; scansMonth: number; onSite: string | null };

export default async function TechniciansPage({ searchParams }: { searchParams: Promise<{ vai_tro?: string; q?: string }> }) {
  const { vai_tro, q } = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const admin = profile.role === "admin";
  const supabase = await createClient();
  const month = dayKey(new Date()).slice(0, 7);
  const monthStart = `${month}-01T00:00:00+07:00`;

  let pq = supabase.from("profiles").select("*").order("role").order("full_name");
  if (vai_tro && vai_tro in roleLabel) pq = pq.eq("role", vai_tro);
  if (vai_tro === "cho_duyet") pq = pq.eq("active", false);
  if (vai_tro === "cap_lai_mk") pq = pq.not("reset_requested_at", "is", null);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  if (term) pq = pq.or(`full_name.ilike.%${term}%,phone.ilike.%${term}%`);
  const [{ data: people }, { data: tickets }, { data: logs }] = await Promise.all([
    pq,
    staff ? supabase.from("tickets").select("technician_id, status, completed_at").not("technician_id", "is", null) : { data: [] },
    staff ? supabase.from("scan_logs").select("technician_id, action, allowed, created_at, devices(name)").gte("created_at", monthStart).order("created_at", { ascending: false }) : { data: [] },
  ]);

  const rows: Row[] = ((people ?? []) as Profile[]).map((p) => {
    const mine = (tickets ?? []).filter((t) => t.technician_id === p.id);
    const myLogs = (logs ?? []).filter((l) => l.technician_id === p.id);
    const last = myLogs.find((l) => l.allowed);
    return {
      ...p,
      open: mine.filter((t) => t.status !== "done" && t.status !== "cancelled").length,
      doneMonth: mine.filter((t) => t.completed_at && dayKey(t.completed_at).startsWith(month)).length,
      scansMonth: myLogs.filter((l) => l.allowed).length,
      onSite: last?.action === "check_in" ? `${(last.devices as unknown as { name: string } | null)?.name ?? "thiết bị"} · ${fmtDateTime(last.created_at)}` : null,
    };
  });

  return (
    <>
      <PageHeader
        title="Kỹ thuật viên"
        subtitle="Nhân sự, khối lượng công việc và trạng thái hiện trường"
        actions={admin && (
          <Modal title="Thêm tài khoản" triggerClassName="fab" label="Thêm tài khoản" trigger={<><UserPlus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm tài khoản</span></>}>
            <ActionForm action={createUser} submit="Tạo tài khoản">
              <Field label="Họ tên *"><input name="full_name" required className="input" /></Field>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Email (không bắt buộc)"><input name="email" type="email" className="input" placeholder="Bỏ trống nếu đăng nhập bằng số điện thoại" /></Field>
                <Field label="Mật khẩu *"><input name="password" type="text" required minLength={8} className="input" /></Field>
                <Field label="Số điện thoại *"><input name="phone" required type="tel" className="input" placeholder="0903123456" /></Field>
                <Field label="Vai trò"><RoleSelect /></Field>
              </div>
            </ActionForm>
          </Modal>
        )}
      />

      <ListToolbar
        search="Tìm tên, số điện thoại..."
        active={vai_tro ? 1 : 0}
        filters={
          <label className="block"><span className="label">Vai trò / tình trạng</span>
            <select name="vai_tro" defaultValue={vai_tro ?? ""} className="input">
              <option value="">Tất cả</option>
              {Object.entries(roleLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              <option value="cho_duyet">Chờ duyệt / Đã khóa</option>
              <option value="cap_lai_mk">Yêu cầu cấp lại mật khẩu</option>
            </select>
          </label>
        }
      />

      <DataTable
        rows={rows}
        columns={[
          {
            header: "Nhân sự", className: "md:whitespace-nowrap", cell: (p) => (
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-primary-soft text-primary-strong flex items-center justify-center text-sm font-bold shrink-0">{p.full_name.trim().split(" ").pop()?.[0]?.toUpperCase() || "?"}</span>
                <div className="min-w-0">
                  <p className="font-semibold">{p.full_name || "—"}</p>
                  <p className="text-[13px] text-muted font-normal">{roleLabel[p.role]}</p>
                </div>
              </div>
            ),
          },
          {
            header: "Tình trạng", mobile: "badge", cell: (p) => (
              <>
                {!p.active && <Pill className="bg-amber-50 text-amber-800 border-amber-200">Chờ duyệt / Đã khóa</Pill>}
                {p.reset_requested_at && <Pill className="bg-danger-soft text-danger border-danger/30">Quên mật khẩu · {fmtDateTime(p.reset_requested_at)}</Pill>}
                {p.active && !p.reset_requested_at && <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Hoạt động</Pill>}
              </>
            ),
          },
          { header: "Liên hệ", icon: Phone, cell: (p) => <><span className="whitespace-nowrap">{p.phone ?? "—"}</span><span className="block text-subtle">{isPhoneEmail(p.email) ? "Đăng nhập bằng SĐT" : p.email || "—"}</span></> },
          ...(staff ? [
            { header: "Công việc", icon: BarChart3, cell: (p: Row) => <span className="flex flex-wrap gap-x-3"><span className="whitespace-nowrap">{p.open} đang mở</span><span className="whitespace-nowrap">{p.doneMonth} xong tháng này</span><span className="whitespace-nowrap">{p.scansMonth} lượt quét</span></span> },
            {
              header: "Hiện trường", icon: MapPin, cell: (p: Row) => p.onSite
                ? <span className="text-emerald-700 font-medium">Đang check-in · {p.onSite}</span>
                : <span className="text-subtle whitespace-nowrap">Không ở hiện trường</span>,
            },
          ] : []),
          ...(admin ? [{
            header: "Thao tác", cell: (p: Row) => (
              <>
              <TempPasswordButton id={p.id} name={p.full_name} highlight={!!p.reset_requested_at} />
              {!p.active && (
                <ActionButton action={approveUser.bind(null, p.id)} confirm={`Duyệt / mở khóa tài khoản ${p.full_name}${p.phone ? ` (${p.phone})` : ""}?`} className="btn-primary px-2.5">
                  <UserCheck className="w-4 h-4" />Duyệt / Mở khóa
                </ActionButton>
              )}
              <Modal title={`Sửa · ${p.full_name}`} triggerClassName="btn-outline px-2.5" label="Sửa" trigger={<><Pencil className="w-4 h-4" /><span className="lg:sr-only">Sửa tài khoản</span></>}>
                <ActionForm action={updateUser.bind(null, p.id)}>
                  <Field label="Họ tên"><input name="full_name" required defaultValue={p.full_name} className="input" /></Field>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Field label="Điện thoại"><input name="phone" type="tel" defaultValue={p.phone ?? ""} className="input" placeholder="0903123456" /></Field>
                    <Field label="Vai trò"><RoleSelect value={p.role} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p.active} className="accent-primary" />Đang hoạt động (bỏ chọn để khóa tài khoản)</label>
                  <Field label="Đặt lại mật khẩu (để trống nếu không đổi)"><input name="new_password" type="text" minLength={8} autoComplete="off" className="input" placeholder="Mật khẩu mới, tối thiểu 8 ký tự" /></Field>
                </ActionForm>
              </Modal>
              </>
            ),
          }] : []),
        ]}
      />
    </>
  );
}
