import { Pencil, UserCheck, UserPlus } from "lucide-react";
import { FilterPanel } from "@/components/FilterPanel";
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

export default async function TechniciansPage({ searchParams }: { searchParams: Promise<{ vai_tro?: string }> }) {
  const { vai_tro } = await searchParams;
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
      onSite: last?.action === "check_in" ? `${(last.devices as unknown as { name: string } | null)?.name ?? ""} · ${fmtDateTime(last.created_at)}` : null,
    };
  });

  return (
    <>
      <PageHeader
        title="Kỹ thuật viên"
        subtitle="Nhân sự, khối lượng công việc và trạng thái hiện trường"
        actions={admin && (
          <Modal title="Thêm tài khoản" trigger={<><UserPlus className="w-4 h-4" />Thêm tài khoản</>}>
            <ActionForm action={createUser} submit="Tạo tài khoản">
              <Field label="Họ tên *"><input name="full_name" required className="input" /></Field>
              <div className="grid sm:grid-cols-2 gap-3">
                <Field label="Email (không bắt buộc)"><input name="email" type="email" className="input" placeholder="Bỏ trống: đăng nhập bằng SĐT" /></Field>
                <Field label="Mật khẩu *"><input name="password" type="text" required minLength={8} className="input" /></Field>
                <Field label="Số điện thoại *"><input name="phone" required type="tel" className="input" placeholder="0903123456" /></Field>
                <Field label="Vai trò"><RoleSelect /></Field>
              </div>
            </ActionForm>
          </Modal>
        )}
      />

      <FilterPanel active={vai_tro ? 1 : 0}>
        <select name="vai_tro" defaultValue={vai_tro ?? ""} className="input sm:w-48">
          <option value="">Tất cả vai trò</option>
          {Object.entries(roleLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          <option value="cho_duyet">Chờ duyệt / đã khóa</option>
          <option value="cap_lai_mk">Yêu cầu cấp lại mật khẩu</option>
        </select>
      </FilterPanel>

      <DataTable
        rows={rows}
        columns={[
          {
            header: "Nhân sự", cell: (p) => (
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-full bg-[#ddfbff] text-[#00626a] flex items-center justify-center text-sm font-bold shrink-0">{p.full_name.split(" ").pop()?.[0]}</span>
                <div>
                  <p className="font-semibold">{p.full_name}</p>
                  <p className="text-xs text-[#64748b]">{roleLabel[p.role]}</p>
                  {!p.active && <Pill className="bg-amber-50 text-amber-800 border-amber-200 mt-1">Chờ duyệt / đã khóa</Pill>}
                  {p.reset_requested_at && <Pill className="bg-rose-50 text-rose-700 border-rose-200 mt-1">Quên mật khẩu · {fmtDateTime(p.reset_requested_at)}</Pill>}
                </div>
              </div>
            ),
          },
          { header: "Liên hệ", cell: (p) => <>{p.phone ?? "—"}<p className="text-xs text-[#64748b]">{isPhoneEmail(p.email) ? "Đăng nhập bằng SĐT" : p.email}</p></> },
          ...(staff ? [
            { header: "Phiếu đang mở", cell: (p: Row) => <span className="font-mono">{p.open}</span> },
            { header: "Xong tháng này", cell: (p: Row) => <span className="font-mono">{p.doneMonth}</span> },
            { header: "Lượt quét tháng", cell: (p: Row) => <span className="font-mono">{p.scansMonth}</span> },
            {
              header: "Hiện trường", cell: (p: Row) => p.onSite
                ? <><Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Đang check-in</Pill><p className="text-xs text-[#64748b] mt-1">{p.onSite}</p></>
                : <span className="text-xs text-[#94a3b8]">—</span>,
            },
          ] : []),
          ...(admin ? [{
            header: "Thao tác", cell: (p: Row) => (
              <div className="flex gap-1.5">
              <TempPasswordButton id={p.id} name={p.full_name} highlight={!!p.reset_requested_at} />
              {!p.active && (
                <ActionButton action={approveUser.bind(null, p.id)} confirm={`Duyệt tài khoản ${p.full_name} (${p.phone ?? p.email})?`} className="btn-primary px-2.5">
                  <UserCheck className="w-4 h-4" />Duyệt
                </ActionButton>
              )}
              <Modal title={`Sửa · ${p.full_name}`} triggerClassName="btn-outline px-2" trigger={<Pencil className="w-4 h-4" aria-label="Sửa" />}>
                <ActionForm action={updateUser.bind(null, p.id)}>
                  <Field label="Họ tên"><input name="full_name" defaultValue={p.full_name} className="input" /></Field>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <Field label="Điện thoại"><input name="phone" defaultValue={p.phone ?? ""} className="input" /></Field>
                    <Field label="Vai trò"><RoleSelect value={p.role} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p.active} className="accent-[#0e7c86]" />Đang hoạt động (bỏ chọn để khóa tài khoản)</label>
                  <Field label="Đặt lại mật khẩu (để trống nếu không đổi)"><input name="new_password" type="text" minLength={8} autoComplete="off" className="input" placeholder="Mật khẩu mới, tối thiểu 8 ký tự" /></Field>
                </ActionForm>
              </Modal>
              </div>
            ),
          }] : []),
        ]}
      />
    </>
  );
}
