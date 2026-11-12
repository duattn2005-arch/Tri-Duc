import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/forms";
import { Card } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { defaultLevel, levelLabel, modules } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { roleLabel, type Role } from "@/lib/types";
import { savePerms } from "./actions";

// Giám đốc (admin) cấp quyền từng phân hệ cho từng nhân viên: Không / Xem / Nhập / Duyệt. Ô để "Mặc định" = theo vai trò.
export default async function ModulePermsPage() {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");
  const supabase = await createClient();
  const [{ data: people }, { data: perms }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, role").eq("active", true).neq("role", "admin").order("role").order("full_name"),
    supabase.from("user_perms").select("user_id, module, level"),
  ]);
  const set = new Map((perms ?? []).map((p) => [`${p.user_id}:${p.module}`, Number(p.level)]));
  const byRole = [...new Set((people ?? []).map((p) => p.role as Role))];

  return (
    <>
      <PageHeader title="Phân quyền phân hệ" subtitle="Cấp quyền theo bộ phận và từng nhân viên cho Công nợ, Kế toán, XNK, Giao hàng và các danh mục mới" />
      <Card className="mb-4">
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
          <li><b>👁 Xem:</b> xem, in, xuất Excel</li>
          <li><b>✍ Nhập:</b> lập phiếu (chờ duyệt), thêm/sửa danh mục, nhập Excel, up hồ sơ</li>
          <li><b>✅ Duyệt:</b> duyệt/từ chối, xóa; phiếu tự lập được tự duyệt</li>
          <li><b>👑 Quản trị:</b> toàn quyền, quản lý người dùng (vai trò Quản trị viên)</li>
        </ul>
      </Card>
      <ActionForm action={savePerms} submit="Lưu phân quyền" done="Đã lưu phân quyền" className="space-y-4">
        {byRole.map((role) => (
          <Card key={role} title={roleLabel[role]}>
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-sm min-w-[860px]">
                <thead><tr className="text-[13px] text-muted">
                  <th className="text-left font-medium p-1.5">Nhân viên</th>
                  {modules.map((m) => <th key={m.key} className="text-left font-medium p-1.5">{m.label}<span className="block text-[11px] font-normal">Mặc định: {levelLabel[defaultLevel(role, m.key)]}</span></th>)}
                </tr></thead>
                <tbody className="divide-y divide-line">
                  {(people ?? []).filter((p) => p.role === role).map((p) => (
                    <tr key={p.id}>
                      <td className="p-1.5 font-medium whitespace-nowrap">{p.full_name}</td>
                      {modules.map((m) => {
                        const v = set.get(`${p.id}:${m.key}`);
                        return (
                          <td key={m.key} className="p-1.5">
                            <select name={`${p.id}:${m.key}`} defaultValue={v === undefined ? "" : String(v)} className={`input py-1.5 ${v !== undefined ? "border-primary" : ""}`} aria-label={`${p.full_name} – ${m.label}`}>
                              <option value="">Mặc định ({levelLabel[defaultLevel(role, m.key)].split(" ")[1]})</option>
                              {levelLabel.map((l, i) => <option key={l} value={i}>{l}</option>)}
                            </select>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))}
        {!byRole.length && <p className="text-sm text-muted">Chưa có nhân viên nào ngoài quản trị viên.</p>}
      </ActionForm>
      <p className="text-xs text-muted mt-3">Phân quyền này áp cho các phân hệ TRÍ ĐỨC ONE (công nợ, kế toán, XNK, giao hàng, đề nghị kỹ thuật, kế hoạch/dự án/bảng giá kinh doanh). Phiếu sửa chữa, kho và báo giá vẫn theo vai trò ở trang Nhân viên.</p>
    </>
  );
}
