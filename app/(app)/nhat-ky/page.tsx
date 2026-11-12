import { redirect } from "next/navigation";
import { FilterChips, hrefWith } from "@/components/FilterChips";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Pill } from "@/components/ui";
import { getProfile, isSalesLead } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";

type Log = { id: number | string; table_name: string; row_id: string | null; action: string; actor_id: string | null; at: string; old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null };
const tables: Record<string, string> = {
  customers: "Khách hàng", product_services: "Hàng hóa & dịch vụ", sales_opportunities: "Cơ hội", quotations: "Báo giá", quotation_items: "Dòng báo giá",
  invoices: "Hóa đơn", cash_vouchers: "Phiếu thu/chi", payment_requests: "Đề nghị chuyển khoản", bank_lines: "Hạn mức NH", loans: "Khoản vay",
  purchase_orders: "Đơn hàng nhập", import_plans: "Kế hoạch nhập", new_products: "Sản phẩm mới", carriers: "Nhà xe", shipments: "Phiếu gửi hàng",
  tech_requests: "Đề nghị kỹ thuật", sales_plans: "Kế hoạch công tác", sales_projects: "Dự án",
};
const acts: Record<string, [string, string]> = { insert: ["Thêm", "bg-emerald-50 text-emerald-700 border-emerald-200"], update: ["Sửa", "bg-blue-50 text-blue-700 border-blue-200"], delete: ["Xóa", "bg-rose-50 text-rose-700 border-rose-200"] };
const skip = new Set(["updated_at", "created_at", "id"]);
const short = (v: unknown) => { const s = v === null || v === undefined ? "∅" : typeof v === "object" ? JSON.stringify(v) : String(v); return s.length > 40 ? `${s.slice(0, 40)}…` : s; };
function summary(l: Log) {
  const d = l.new_data ?? l.old_data ?? {};
  const name = String(d.code ?? d.name ?? d.subject ?? d.purpose ?? "");
  if (l.action !== "update" || !l.old_data || !l.new_data) return name;
  const changed = Object.keys(l.new_data).filter((k) => !skip.has(k) && JSON.stringify(l.new_data![k]) !== JSON.stringify(l.old_data![k]));
  return `${name}${name ? ": " : ""}${changed.slice(0, 4).map((k) => `${k} ${short(l.old_data![k])} → ${short(l.new_data![k])}`).join("; ")}${changed.length > 4 ? ` (+${changed.length - 4})` : ""}`;
}

// Nhật ký thao tác (ghi bằng trigger audit_row): ai thêm/sửa/xóa gì, lúc nào
export default async function AuditPage({ searchParams }: { searchParams: Promise<{ bang?: string; tu?: string; den?: string }> }) {
  const params = await searchParams;
  const profile = await getProfile();
  if (!isSalesLead(profile.role)) redirect("/");
  const supabase = await createClient();
  let q = supabase.from("audit_logs").select("*").order("at", { ascending: false }).limit(500);
  if (params.bang && params.bang in tables) q = q.eq("table_name", params.bang);
  if (params.tu) q = q.gte("at", new Date(`${params.tu}T00:00:00+07:00`).toISOString());
  if (params.den) q = q.lte("at", new Date(`${params.den}T23:59:59+07:00`).toISOString());
  const [{ data }, { data: people }] = await Promise.all([q, supabase.from("profiles").select("id, full_name")]);
  const rows = (data ?? []) as Log[];
  const who = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));
  const link = (patch: Record<string, string | undefined>) => hrefWith("/nhat-ky", params, patch);
  const header = ["Thời gian", "Người thao tác", "Danh mục", "Thao tác", "Nội dung"];
  const table = rows.map((l) => [fmtDateTime(l.at), who.get(l.actor_id ?? "") ?? "Hệ thống", tables[l.table_name] ?? l.table_name, acts[l.action]?.[0] ?? l.action, summary(l)]);

  return (
    <>
      <PageHeader title="Nhật ký thao tác" subtitle="500 thao tác gần nhất trên các danh mục kinh doanh, kế toán, XNK, giao hàng" actions={<ExportExcel fileName="Nhat-ky-thao-tac.xlsx" header={header} rows={table} />} />
      <ListToolbar active={(params.bang ? 1 : 0) + (params.tu ? 1 : 0) + (params.den ? 1 : 0)} filters={<>
        <label className="block"><span className="label">Danh mục</span><select name="bang" defaultValue={params.bang ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(tables).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="block"><span className="label">Từ ngày</span><input type="date" name="tu" defaultValue={params.tu} className="input" /></label>
        <label className="block"><span className="label">Đến ngày</span><input type="date" name="den" defaultValue={params.den} className="input" /></label>
      </>} />
      <FilterChips chips={[
        params.bang && { label: tables[params.bang] ?? params.bang, href: link({ bang: undefined }) },
        params.tu && { label: `Từ ${params.tu.split("-").reverse().join("/")}`, href: link({ tu: undefined }) },
        params.den && { label: `Đến ${params.den.split("-").reverse().join("/")}`, href: link({ den: undefined }) },
      ]} />
      <DataTable rows={rows.map((l) => ({ ...l, id: String(l.id) }))} empty="Chưa có thao tác nào"
        columns={[
          { header: "Nội dung", cell: (l) => <><span className="block font-medium break-words">{summary(l) || "—"}</span><span className="text-xs text-muted">{tables[l.table_name] ?? l.table_name}</span></> },
          { header: "Thao tác", mobile: "badge", cell: (l) => <Pill className={acts[l.action]?.[1] ?? ""}>{acts[l.action]?.[0] ?? l.action}</Pill> },
          { header: "Người thao tác", cell: (l) => who.get(l.actor_id ?? "") ?? "Hệ thống" },
          { header: "Thời gian", className: "whitespace-nowrap", cell: (l) => fmtDateTime(l.at) },
        ]} />
    </>
  );
}
