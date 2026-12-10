import { likeTerm } from "@/lib/search";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { BarChart3, Eye, MapPin, Pencil, Phone, Trash2, UserCheck, UserPlus } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Field, Modal } from "@/components/forms";
import { AvatarUpload } from "@/components/AvatarUpload";
import { DataTable, Pill, StatusBadge, UserAvatar } from "@/components/ui";
import { MoreMenu } from "@/components/MoreMenu";
import { getProfile, isStaff } from "@/lib/auth";
import { dayKey, fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { roleLabel, type Profile, type Role, type TicketStatus } from "@/lib/types";
import { isPhoneEmail } from "@/lib/phone";
import { approveUser, createUser, deleteUser, updateUser } from "./actions";
import { TempPasswordButton } from "./TempPasswordButton";

const RoleSelect = ({ value = "technician" }: { value?: Role }) => (
  <select name="role" defaultValue={value} className="input">
    {Object.entries(roleLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
);

type OpenTicket = { id: string; code: string; title: string; status: TicketStatus };
type Row = Profile & { open: number; doneMonth: number; scansMonth: number; onSite: string | null; openList: OpenTicket[] };

export default async function TechniciansPage({ searchParams }: { searchParams: Promise<{ vai_tro?: string; q?: string }> }) {
  const { vai_tro, q } = await searchParams;
  const profile = await getProfile();
  if (!isStaff(profile.role)) redirect("/");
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
  const like = term ? likeTerm(term) : "";
  if (term) pq = pq.or(`full_name.ilike.%${like}%,phone.ilike.%${like}%`);
  const [{ data: people }, { data: tickets }, { data: logs }] = await Promise.all([
    pq,
    staff ? supabase.from("tickets").select("id, code, title, technician_id, status, completed_at").order("created_at", { ascending: false }).not("technician_id", "is", null) : { data: [] },
    staff ? supabase.from("scan_logs").select("technician_id, action, allowed, created_at, devices(name)").gte("created_at", monthStart).order("created_at", { ascending: false }) : { data: [] },
  ]);

  const rows: Row[] = ((people ?? []) as Profile[]).map((p) => {
    const mine = (tickets ?? []).filter((t) => t.technician_id === p.id);
    const myLogs = (logs ?? []).filter((l) => l.technician_id === p.id);
    const last = myLogs.find((l) => l.allowed);
    const openList = mine.filter((t) => t.status !== "done" && t.status !== "cancelled") as OpenTicket[];
    return {
      ...p,
      openList,
      open: openList.length,
      doneMonth: mine.filter((t) => t.completed_at && dayKey(t.completed_at).startsWith(month)).length,
      scansMonth: myLogs.filter((l) => l.allowed).length,
      onSite: last?.action === "check_in" ? `${(last.devices as unknown as { name: string } | null)?.name ?? "thiết bị"} · ${fmtDateTime(last.created_at)}` : null,
    };
  });
  const header = ["Họ tên", "Vai trò", "Điện thoại", "Email", "Tình trạng", "Phiếu đang mở", "Hoàn thành tháng này", "Lượt quét tháng này"];
  const table = rows.map((p) => [p.full_name, roleLabel[p.role] ?? p.role, p.phone ?? "", isPhoneEmail(p.email) ? "" : p.email ?? "", p.active ? "Đang hoạt động" : "Chờ duyệt / Đã khóa", p.open, p.doneMonth, p.scansMonth]);

  return (
    <>
      <PageHeader
        title="Nhân viên"
        actions={<>
          {staff && <ListExport title="Danh sách nhân viên" header={header} rows={table} fileName="Danh-sach-nhan-vien" />}
          {admin && (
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
        </>}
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
                <UserAvatar name={p.full_name} path={p.avatar_path} />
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
          { header: "Liên hệ", icon: Phone, cell: (p) => <><span className="whitespace-nowrap">{p.phone ?? "—"}</span><span className="block text-subtle whitespace-nowrap">{isPhoneEmail(p.email) ? "Đăng nhập bằng SĐT" : p.email || "—"}</span></> },
          ...(staff ? [
            { header: "Công việc", icon: BarChart3, cell: (p: Row) => p.role !== "technician" ? <span className="text-subtle">Không áp dụng</span> : <span className="flex flex-wrap gap-x-3"><span className="whitespace-nowrap">{p.open} đang mở</span><span className="whitespace-nowrap">{p.doneMonth} xong tháng này</span><span className="whitespace-nowrap">{p.scansMonth} lượt quét</span></span> },
            {
              header: "Hiện trường", icon: MapPin, cell: (p: Row) => p.role !== "technician" ? <span className="text-subtle">Không áp dụng</span> : p.onSite
                ? <span className="text-emerald-700 font-medium">Đang check-in · {p.onSite}</span>
                : <span className="text-subtle whitespace-nowrap">Không ở hiện trường</span>,
            },
          ] : []),
          ...(staff ? [{
            header: "Thao tác", className: "lg:min-w-[150px]", cell: (p: Row) => (
              <>
              <Modal title="Thông tin tài khoản" triggerClassName="btn-outline px-2.5" label="Xem thông tin" trigger={<><Eye className="w-4 h-4" /><span className="lg:sr-only">Xem thông tin</span></>}>
                <div className="space-y-4">
                  {admin || p.id === profile.id ? <AvatarUpload id={p.id} name={p.full_name} path={p.avatar_path} /> : <UserAvatar name={p.full_name} path={p.avatar_path} size={72} />}
                  <div>
                    <p className="text-lg font-semibold">{p.full_name || "—"}</p>
                    <p className="text-sm text-muted">{roleLabel[p.role]} · {p.active ? "Đang hoạt động" : "Chờ duyệt / Đã khóa"}</p>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                    <dt className="text-muted">Điện thoại</dt><dd>{p.phone ?? "—"}</dd>
                    <dt className="text-muted">Đăng nhập</dt><dd className="break-all">{isPhoneEmail(p.email) ? `Bằng số điện thoại ${p.phone ?? ""}` : p.email || "—"}</dd>
                    <dt className="text-muted">Ngày tạo</dt><dd>{fmtDateTime(p.created_at)}</dd>
                    <dt className="text-muted">Hiện trường</dt><dd>{p.onSite ? `Đang check-in · ${p.onSite}` : "Không ở hiện trường"}</dd>
                  </dl>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {([["Đang mở", p.open], ["Xong tháng này", p.doneMonth], ["Lượt quét tháng", p.scansMonth]] as const).map(([l, n]) => (
                      <div key={l} className="rounded-xl bg-soft p-2.5"><p className="text-xl font-bold tabular-nums">{n}</p><p className="text-xs text-muted leading-tight">{l}</p></div>
                    ))}
                  </div>
                  {p.openList.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold mb-1.5">Phiếu đang mở</p>
                      <ul className="divide-y divide-line">
                        {p.openList.slice(0, 5).map((t) => (
                          <li key={t.id}><Link href={`/phieu/${t.id}`} className="flex items-center justify-between gap-2 py-2 hover:text-primary">
                            <span className="min-w-0 text-sm"><span className="font-mono text-xs text-muted">{t.code}</span><span className="block leading-snug">{t.title}</span></span>
                            <StatusBadge s={t.status} />
                          </Link></li>
                        ))}
                      </ul>
                      {p.openList.length > 5 && <Link href={`/phieu?ktv=${p.id}&trang_thai=mo`} className="text-[13px] text-primary hover:underline">Xem tất cả {p.openList.length} phiếu</Link>}
                    </div>
                  )}
                </div>
              </Modal>
              {admin && <>
              <TempPasswordButton id={p.id} name={p.full_name} highlight={!!p.reset_requested_at} />
              {!p.active && (
                <Modal title={`Duyệt · ${p.full_name}`} triggerClassName="btn-primary px-2.5 whitespace-nowrap" label={`Duyệt tài khoản ${p.full_name}`} trigger={<><UserCheck className="w-4 h-4" />Duyệt</>}>
                  <ActionForm action={approveUser.bind(null, p.id)} submit="Duyệt" done="Đã duyệt tài khoản">
                    <p className="text-sm text-muted">{p.full_name}{p.phone ? ` · ${p.phone}` : ""}{!isPhoneEmail(p.email) && p.email ? ` · ${p.email}` : ""}</p>
                    <Field label="Bộ phận / vai trò"><RoleSelect value={p.role} /></Field>
                    <p className="text-xs text-muted">Quyền xem từng phân hệ lấy theo vai trò; mở thêm ở Phân quyền phân hệ.</p>
                  </ActionForm>
                </Modal>
              )}
              <MoreMenu label="Thao tác tài khoản">
              <Modal title={`Sửa · ${p.full_name}`} triggerClassName="btn-outline w-full" label="Sửa tài khoản" trigger={<><Pencil className="w-4 h-4" />Sửa tài khoản</>}>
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
              {p.id !== profile.id && (
                <ActionButton action={deleteUser.bind(null, p.id)} done="Đã xóa tài khoản" className="btn-outline w-full text-danger hover:text-danger hover:bg-danger-soft hover:border-danger/30" aria-label={`Xóa tài khoản ${p.full_name}`}
                  confirm={`Xóa hẳn tài khoản ${p.full_name}${p.phone ? ` (${p.phone})` : ""}? Không hoàn tác được. Phiếu đang giao cho người này sẽ thành "chưa phân công", lịch sử quét vẫn giữ. Nếu chỉ muốn tạm ngừng, hãy dùng Sửa → bỏ chọn "Đang hoạt động".`}>
                  <Trash2 className="w-4 h-4" />Xóa tài khoản
                </ActionButton>
              )}
              </MoreMenu>
              </>}
              </>
            ),
          }] : []),
        ]}
      />
    </>
  );
}
