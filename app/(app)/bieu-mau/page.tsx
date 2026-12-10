import Link from "@/components/Link";
import { Download, FileSpreadsheet } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { getLevels, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import type { MisaKind } from "@/lib/misa";
import type { Levels } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";
import { Importer } from "./Importer";

type Tpl = {
  kind: MisaKind; name: string; file: string; dest: string; href: string; what: string;
  can: (role: Role, l: Levels) => boolean;
  count: (sb: Awaited<ReturnType<typeof createClient>>) => PromiseLike<{ count: number | null }>;
};
const lv = (l: Levels, ...mods: (keyof Levels)[]) => mods.some((m) => (l[m] ?? 0) >= 2);
const any = (...roles: Role[]) => (r: Role) => roles.includes(r);
const head = { count: "exact" as const, head: true };

// File mẫu ở public/bieu-mau/ (tên bỏ dấu), tải về bằng tên tiếng Việt. Nhập: lib/misa.ts đọc → actions.ts ghi
const groups: { title: string; items: Tpl[] }[] = [
  { title: "Danh mục", items: [
    { kind: "hang_hoa", name: "Danh mục hàng hóa", file: "danh-muc-hang-hoa.xlsx", dest: "Hàng hóa & dịch vụ", href: "/hang-hoa", what: "Trùng mã thì cập nhật tên, ĐVT",
      can: any("admin", "sales_manager", "warehouse"), count: (sb) => sb.from("product_services").select("id", head) },
    { kind: "khach_hang", name: "Danh mục khách hàng", file: "danh-muc-khach-hang.xlsx", dest: "Khách hàng", href: "/khach-hang", what: "Trùng mã thì cập nhật tên, địa chỉ, MST",
      can: any("admin", "manager", "sales_manager", "sales"), count: (sb) => sb.from("customers").select("id", head) },
    { kind: "nha_cung_cap", name: "Danh mục nhà cung cấp", file: "danh-muc-nha-cung-cap.xlsx", dest: "Nhà cung cấp", href: "/kho/nha-cung-cap", what: "Trùng mã thì cập nhật tên, địa chỉ, MST",
      can: any("admin", "warehouse"), count: (sb) => sb.from("suppliers").select("id", head) },
    { kind: "nhan_vien", name: "Danh mục nhân viên", file: "danh-muc-nhan-vien.xlsx", dest: "Danh mục nhân viên", href: "/ke-toan/nhan-vien", what: "Trùng mã thì cập nhật",
      can: (r, l) => r === "admin" || lv(l, "ke_toan"), count: (sb) => sb.from("employees").select("id", head) },
  ] },
  { title: "Kho & bán hàng", items: [
    { kind: "ton_kho", name: "Mẫu tồn kho", file: "mau-ton-kho.xlsx", dest: "Tồn kho", href: "/kho/ton-kho", what: "Lấy cột Cuối kỳ làm phiếu Tồn đầu kỳ; nhập lại cùng kho + ngày thì thay",
      can: any("admin", "warehouse"), count: (sb) => sb.from("stock_docs").select("id", head).eq("reason", "Tồn đầu kỳ") },
    { kind: "ban_hang", name: "Sổ chi tiết bán hàng", file: "so-chi-tiet-ban-hang.xlsx", dest: "Sổ chi tiết bán hàng", href: "/ke-toan/so-ban-hang", what: "Nhập lại cùng số chứng từ thì thay dòng cũ",
      can: (_r, l) => lv(l, "kinh_doanh", "ke_toan"), count: (sb) => sb.from("sales_ledger").select("id", head) },
  ] },
  { title: "Kế toán & công nợ", items: [
    { kind: "phai_thu", name: "Tổng hợp công nợ phải thu", file: "tong-hop-cong-no-phai-thu.xlsx", dest: "Công nợ khách hàng", href: "/cong-no", what: "Dư cuối kỳ (Nợ − Có) thành dư đầu kỳ của khách",
      can: (_r, l) => lv(l, "cong_no", "ke_toan"), count: (sb) => sb.from("customers").select("id", head).neq("opening_debt", 0) },
    { kind: "phai_tra", name: "Tổng hợp công nợ phải trả", file: "tong-hop-cong-no-phai-tra.xlsx", dest: "Hóa đơn phải trả", href: "/ke-toan/phai-tra", what: "Dư Có cuối kỳ thành hóa đơn số dư DK-<mã NCC>",
      can: (_r, l) => lv(l, "cong_no", "ke_toan"), count: (sb) => sb.from("invoices").select("id", head).like("code", "DK-%") },
    { kind: "tien_vay", name: "Sổ chi tiết tiền vay", file: "so-chi-tiet-tien-vay.xlsx", dest: "Khoản vay", href: "/ke-toan/khoan-vay", what: "Dòng Có → khoản vay, dòng Nợ → phiếu chi trả nợ",
      can: (_r, l) => lv(l, "ke_toan"), count: (sb) => sb.from("loans").select("id", head) },
    { kind: "tien_gui", name: "Sổ tiền gửi ngân hàng", file: "so-tien-gui-ngan-hang.xlsx", dest: "Sổ quỹ tiền gửi", href: "/ke-toan/so-quy?quy=ngan_hang", what: "Thu/Chi → phiếu thu/chi ngân hàng, số CT MISA làm mã",
      can: (_r, l) => lv(l, "ke_toan"), count: (sb) => sb.from("cash_vouchers").select("id", head).eq("fund", "ngan_hang") },
  ] },
];

export default async function BieuMauPage() {
  const [profile, levels, supabase] = await Promise.all([getProfile(), getLevels(), createClient()]);
  const all = groups.flatMap((g) => g.items);
  const [whs, ...counts] = await Promise.all([
    supabase.from("warehouses").select("id, name").eq("active", true).order("sort"),
    ...all.map((t) => Promise.resolve(t.count(supabase)).then((r) => r.count, () => null)),
  ]);
  const countOf = new Map(all.map((t, i) => [t.kind, counts[i] as number | null]));
  const warehouses = (whs.data ?? []) as { id: string; name: string }[];
  const today = dayKey(new Date());
  let stt = 0;

  return (
    <div className="space-y-4">
      <PageHeader title="Biểu mẫu Excel" subtitle="Tải mẫu, hoặc nhập file xuất từ MISA thẳng vào app" />
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-soft/70">
            <tr className="text-left">
              <th className="px-3 py-2.5 w-10 font-semibold">STT</th>
              <th className="px-3 py-2.5 font-semibold">Biểu mẫu</th>
              <th className="px-3 py-2.5 font-semibold hidden md:table-cell">Nhập vào</th>
              <th className="px-3 py-2.5 font-semibold text-right hidden sm:table-cell whitespace-nowrap">Đang có</th>
              <th className="px-3 py-2.5 font-semibold text-right">Thao tác</th>
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.title}>
              <tr className="border-t border-[var(--c-border,#E2E8F0)] bg-soft/40"><td colSpan={5} className="px-3 py-1.5 font-semibold text-primary">{g.title}</td></tr>
              {g.items.map((t) => {
                const ext = t.file.split(".").pop();
                const n = countOf.get(t.kind);
                const can = t.can(profile.role, levels);
                return (
                  <tr key={t.kind} className="border-t border-[var(--c-border,#E2E8F0)] align-top">
                    <td className="px-3 py-2.5 text-muted">{++stt}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-2 font-medium"><FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />{t.name}</div>
                      <div className="text-xs text-muted mt-0.5">{t.what}</div>
                      <div className="text-xs mt-0.5 md:hidden">→ <Link href={t.href} className="text-primary hover:underline">{t.dest}</Link>{n != null && ` · ${n.toLocaleString("vi-VN")}`}</div>
                    </td>
                    <td className="px-3 py-2.5 hidden md:table-cell"><Link href={t.href} className="text-primary hover:underline">{t.dest}</Link></td>
                    <td className="px-3 py-2.5 text-right tabular-nums hidden sm:table-cell">{n == null ? <span className="text-subtle">—</span> : n.toLocaleString("vi-VN")}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap justify-end gap-2">
                        <a className="btn-outline" href={`/bieu-mau/${t.file}`} download={`${t.name}.${ext}`} title="Tải file mẫu"><Download className="w-4 h-4" />Tải mẫu</a>
                        {can
                          ? <Importer kind={t.kind} name={t.name} href={t.href} warehouses={warehouses} today={today} />
                          : <button type="button" className="btn-outline opacity-50 cursor-not-allowed" disabled title="Bạn chưa có quyền nhập mẫu này">Nhập file</button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      <p className="text-xs text-muted">Xuất báo cáo từ MISA ra Excel (.xlsx), bấm <b>Nhập file</b>, xem 5 dòng đầu rồi bấm <b>Nhập</b>. Nhập lại cùng file không bị trùng.</p>
    </div>
  );
}
