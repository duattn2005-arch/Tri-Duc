import { redirect } from "next/navigation";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm } from "@/components/forms";
import { getProfile } from "@/lib/auth";
import { defaultLevel, modules } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import { roleLabel, type Role } from "@/lib/types";
import { savePerms } from "./actions";

// Tên mức quyền dạng chữ thường (không biểu tượng) cho bảng phân quyền
const LV = ["Không", "Xem", "Nhập", "Duyệt"];

// Giám đốc (admin) cấp quyền từng phân hệ cho từng nhân viên: Không / Xem / Nhập / Duyệt. Ô để "Mặc định" = theo vai trò.
// Một bảng duy nhất (cột thẳng hàng), mỗi bộ phận là 1 dòng nhóm; ô đã chỉnh khác mặc định được tô xanh.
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
      <PageHeader title="Phân quyền phân hệ" subtitle="Quyền theo bộ phận và nhân viên" />
      <div className="card p-3 mb-3 text-[13px] text-muted leading-relaxed">
        <b className="text-fg">Xem</b>: xem, in, xuất Excel · <b className="text-fg">Nhập</b>: lập phiếu (chờ duyệt), thêm/sửa danh mục, nhập Excel, up hồ sơ · <b className="text-fg">Duyệt</b>: duyệt/từ chối, xóa.
        {" "}Ô <b className="text-fg">“Mặc định”</b> = theo bộ phận; ô viền xanh là đã chỉnh riêng cho nhân viên đó.
      </div>
      {!byRole.length ? <p className="text-sm text-muted">Chưa có nhân viên nào ngoài quản trị viên.</p> : (
        <ActionForm action={savePerms} submit="Lưu phân quyền" done="Đã lưu phân quyền" className="space-y-3">
          <div className="card p-0 overflow-x-auto">
            <table className="w-full min-w-[980px] table-fixed text-sm border-collapse">
              <colgroup>
                <col className="w-[180px]" />
                {modules.map((m) => <col key={m.key} />)}
              </colgroup>
              <thead>
                <tr className="bg-soft text-[13px] text-muted border-b border-line">
                  <th className="text-left font-semibold px-3 py-2">Nhân viên</th>
                  {modules.map((m) => <th key={m.key} className="text-left font-semibold px-2 py-2">{m.label}</th>)}
                </tr>
              </thead>
              {byRole.map((role) => (
                <tbody key={role}>
                  <tr className="border-y border-primary-line bg-primary-soft">
                    <td className="px-3 py-1.5 font-bold text-primary-strong uppercase text-[13px]">{roleLabel[role]}</td>
                    {modules.map((m) => (
                      <td key={m.key} className="px-2 py-1.5 text-xs text-primary-strong/80">Mặc định: <b className="font-semibold text-fg">{LV[defaultLevel(role, m.key)]}</b></td>
                    ))}
                  </tr>
                  {(people ?? []).filter((p) => p.role === role).map((p) => (
                    <tr key={p.id} className="border-b border-line last:border-b-0 hover:bg-soft/60">
                      <td className="px-3 py-1.5 font-medium">{p.full_name}</td>
                      {modules.map((m) => {
                        const v = set.get(`${p.id}:${m.key}`);
                        return (
                          <td key={m.key} className="px-2 py-1.5">
                            <select
                              name={`${p.id}:${m.key}`}
                              defaultValue={v === undefined ? "" : String(v)}
                              className={`input w-full py-1 text-sm ${v !== undefined ? "border-primary text-primary font-semibold" : "text-muted"}`}
                              aria-label={`${p.full_name} – ${m.label}`}
                            >
                              <option value="">Mặc định</option>
                              {LV.map((l, i) => <option key={l} value={i}>{l}</option>)}
                            </select>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </ActionForm>
      )}
      <p className="text-xs text-muted mt-3">Áp cho các phân hệ TRÍ ĐỨC ONE (công nợ, kế toán, XNK, giao hàng, đề nghị kỹ thuật, kế hoạch/dự án/bảng giá kinh doanh). Phiếu sửa chữa, kho và báo giá vẫn theo vai trò ở trang Nhân viên.</p>
    </>
  );
}
