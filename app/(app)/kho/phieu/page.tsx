import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, FilePlus2, Printer, Trash2, UserRound } from "lucide-react";
import { FilterChips, hrefWith } from "@/components/FilterChips";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { ActionButton } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canStock, getProfile, isStockKeeper } from "@/lib/auth";
import { dayKey, fmtDate } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { stockKindLabel } from "@/lib/stock-labels";
import { monthEnd, monthStart } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { deleteStockDoc } from "../actions";

type D = { id: string; code: string; kind: "in" | "out"; doc_date: string; reason: string | null; partner_name: string | null; invoice_no: string | null; total: number; suppliers: { name: string } | null; customers: { name: string } | null; creator: { full_name: string } | null };
type Params = { q?: string; loai?: string; thang?: string; hoa_don?: string };

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

export default async function StockDocsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { q, loai, thang, hoa_don } = params;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const today = dayKey(new Date());
  const ym = thang && /^\d{4}-\d{2}$/.test(thang) ? thang : today.slice(0, 7);
  const supabase = await createClient();
  // shortcut: tối đa 1000 phiếu/tháng; vượt mức thì phân trang phía DB
  const linesQ = supabase.from("stock_doc_items").select("quantity, unit_price, amount, lot_no, expiry_date, warehouses(code), product_services(code, name, unit), stock_docs!inner(code, kind, doc_date, reason, suppliers(code, name), customers(code, name))")
    .gte("stock_docs.doc_date", monthStart(ym)).lte("stock_docs.doc_date", monthEnd(ym)).limit(10000).then((r) => r); // .then để chạy ngay, song song với truy vấn dưới
  const { data } = await supabase.from("stock_docs").select("id, code, kind, doc_date, reason, partner_name, invoice_no, total, suppliers(name), customers(name), creator:profiles!created_by(full_name)")
    .gte("doc_date", monthStart(ym)).lte("doc_date", monthEnd(ym)).order("doc_date", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
  const all = (data ?? []) as unknown as D[];
  const term = q ? fold(q) : "";
  const noInvoice = (r: D) => r.kind === "in" && !r.invoice_no;
  const rows = all.filter((r) => ((loai !== "in" && loai !== "out") || r.kind === loai) && (hoa_don !== "thieu" || noInvoice(r))
    && (!term || fold(`${r.code} ${r.partner_name ?? ""} ${r.reason ?? ""} ${r.suppliers?.name ?? ""} ${r.customers?.name ?? ""}`).includes(term)));

  const ins = all.filter((r) => r.kind === "in");
  const sum = (list: D[]) => list.reduce((s, r) => s + Number(r.total), 0);
  const missing = ins.filter((r) => !r.invoice_no).length;
  const mm = `${ym.slice(5)}/${ym.slice(0, 4)}`;
  const link = (patch: Partial<Params>) => hrefWith("/kho/phieu", params, patch);

  // File cho MISA (nhập chứng từ kho): mỗi dòng hàng 1 dòng, khớp các cột của mẫu nhập khẩu nhập/xuất kho MISA SME
  const { data: lines } = await linesQ;
  type ML = { quantity: number; unit_price: number; amount: number; lot_no: string; expiry_date: string | null; warehouses: { code: string } | null; product_services: { code: string; name: string; unit: string } | null;
    stock_docs: { code: string; kind: "in" | "out"; doc_date: string; reason: string | null; suppliers: { code: string; name: string } | null; customers: { code: string; name: string } | null } };
  const misaHeader = ["Loại chứng từ", "Ngày hạch toán", "Ngày chứng từ", "Số chứng từ", "Mã đối tượng", "Tên đối tượng", "Diễn giải", "Mã hàng", "Tên hàng", "Mã kho", "ĐVT", "Số lượng", "Đơn giá", "Thành tiền", "Số lô", "Hạn sử dụng"];
  const misaRows = ((lines ?? []) as unknown as ML[]).map((l) => {
    const d = l.stock_docs, p = d.suppliers ?? d.customers;
    return [d.kind === "in" ? "Nhập kho" : "Xuất kho", fmtDate(d.doc_date), fmtDate(d.doc_date), d.code, p?.code ?? "", p?.name ?? "", d.reason ?? "", l.product_services?.code ?? "", l.product_services?.name ?? "", l.warehouses?.code ?? "", l.product_services?.unit ?? "", Number(l.quantity), Number(l.unit_price), Number(l.amount), l.lot_no ?? "", l.expiry_date ? fmtDate(l.expiry_date) : ""];
  });

  const header = ["Số phiếu", "Loại", "Ngày", "Lý do", "Nhà cung cấp / khách hàng", "Người giao / nhận", "Số hóa đơn", "Tổng tiền", "Người lập"];
  const table = rows.map((r) => [r.code, stockKindLabel[r.kind], fmtDate(r.doc_date), r.reason ?? "", r.suppliers?.name ?? r.customers?.name ?? "", r.partner_name ?? "", r.invoice_no ?? "", Number(r.total), r.creator?.full_name ?? ""]);

  return (
    <>
      <PageHeader
        title="Phiếu kho"
        subtitle={`Phiếu nhập/xuất tháng ${mm}`}
        actions={<>
          <PrintPreview title="Bảng kê phiếu kho" subtitle={`Tháng ${mm}`} header={header} rows={table} fileName={`Phieu-kho-${ym}`} />
          <ExportExcel fileName={`Phieu-kho-${ym}.xlsx`} header={header} rows={table} />
          <ExportExcel fileName={`MISA-kho-${ym}.xlsx`} header={misaHeader} rows={misaRows} label="Xuất file cho MISA" />
          <Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>
        </>}
      />
      <ListToolbar
        search="Tìm số phiếu, người giao/nhận, lý do…"
        active={(loai ? 1 : 0) + (thang ? 1 : 0) + (hoa_don ? 1 : 0)}
        filters={<>
          <label className="block"><span className="label">Tháng</span><input type="month" name="thang" defaultValue={ym} className="input" /></label>
          <label className="block"><span className="label">Loại phiếu</span>
            <select name="loai" defaultValue={loai ?? ""} className="input"><option value="">Tất cả</option><option value="in">Phiếu nhập</option><option value="out">Phiếu xuất</option></select>
          </label>
          <label className="block"><span className="label">Hóa đơn</span>
            <select name="hoa_don" defaultValue={hoa_don ?? ""} className="input"><option value="">Tất cả</option><option value="thieu">Phiếu nhập chưa có số hóa đơn</option></select>
          </label>
        </>}
      />
      <FilterChips chips={[
        q && { label: `Tìm: ${q}`, href: link({ q: undefined }) },
        thang && { label: `Tháng ${mm}`, href: link({ thang: undefined }) },
        (loai === "in" || loai === "out") && { label: stockKindLabel[loai], href: link({ loai: undefined }) },
        hoa_don === "thieu" && { label: "Chưa có số hóa đơn", href: link({ hoa_don: undefined }) },
      ]} />
            <DataTable
        rows={rows}
        href={(r) => `/in/kho/${r.id}`}
        tone={(r) => (noInvoice(r) ? "warn" : null)}
        empty={all.length ? "Không có phiếu phù hợp" : "Chưa có phiếu trong tháng này"}
        emptyAction={<Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>}
        columns={[
          { header: "Số phiếu", cell: (r) => <span className="font-mono font-semibold text-primary-strong">{r.code}</span> },
          { header: "Loại", mobile: "badge", cell: (r) => <>
            <Pill className={r.kind === "in" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>{stockKindLabel[r.kind]}</Pill>
          </> },
          { header: "Lý do", mobile: "hide", cell: (r) => r.reason ?? "" },
          { header: "Số HĐ", cell: (r) => r.invoice_no ?? (r.kind === "in" ? <span className="text-danger font-semibold">Chưa có</span> : "") },
          { header: "Ngày", icon: CalendarDays, cell: (r) => fmtDate(r.doc_date) },
          { header: "Nhà cung cấp / khách hàng", cell: (r) => r.suppliers?.name ?? r.customers?.name ?? <span className="text-subtle">—</span> },
          { header: "Người giao / nhận", icon: UserRound, cell: (r) => r.partner_name ?? <span className="text-subtle">—</span> },
          { header: "Tổng tiền", label: true, className: "text-right whitespace-nowrap", cell: (r) => <b className="tabular-nums">{fmtVND(r.total)}</b> },
          { header: "Người lập", mobile: "hide", cell: (r) => r.creator?.full_name ?? "" },
          { header: "Thao tác", cell: (r) => (
            <span className="flex gap-1.5">
              <Link href={`/in/kho/${r.id}`} className="btn-outline px-2.5" aria-label="In phiếu"><Printer className="w-4 h-4" /><span className="lg:sr-only">In phiếu</span></Link>
              {keeper && <ActionButton action={deleteStockDoc.bind(null, r.id)} confirm={`Xóa phiếu ${r.code}? Tồn kho sẽ tính lại như chưa có phiếu này.`} done="Đã xóa phiếu" className="btn-outline px-2.5 text-danger" aria-label="Xóa phiếu"><Trash2 className="w-4 h-4" /><span className="lg:sr-only">Xóa</span></ActionButton>}
            </span>
          ) },
        ]}
      />
<p className="text-sm text-muted mt-2">{rows.length !== all.length && <>Đang lọc: <b className="text-fg">{rows.length}</b> / {all.length} phiếu · </>}Tổng nhập <b className="text-fg">{fmtVND(sum(rows.filter((r) => r.kind === "in")))}</b> · Tổng xuất <b className="text-fg">{fmtVND(sum(rows.filter((r) => r.kind === "out")))}</b>{missing > 0 && <> · <Link href={link({ hoa_don: "thieu", loai: undefined })} className="text-danger font-semibold hover:underline">{missing} phiếu nhập chưa có số HĐ</Link></>}</p>

    </>
  );
}
