import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Banknote, Landmark } from "lucide-react";
import { hrefWith } from "@/components/FilterChips";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { MiniStat } from "@/components/StatTiles";
import { DataTable } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { monthRange } from "@/lib/period";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";

type V = { id: string; code: string; kind: "thu" | "chi"; fund: string; voucher_date: string; amount: number; partner_name: string | null; reason: string | null; customers: { name: string } | null; suppliers: { name: string } | null };
const funds: Record<string, string> = { tien_mat: "Tiền mặt", ngan_hang: "Tiền gửi ngân hàng" };
const dmy = (s: string) => s.split("-").reverse().join("/");

// Sổ quỹ tiền mặt / tiền gửi theo tháng: tồn đầu, thu, chi, tồn cuối từng dòng
export default async function CashBook({ searchParams }: { searchParams: Promise<{ quy?: string; thang?: string }> }) {
  const params = await searchParams;
  await requireModule("ke_toan");
  const fund = params.quy === "tien_mat" ? "tien_mat" : "ngan_hang";
  const range = monthRange(params.thang);
  const supabase = await createClient();
  const [{ data: before }, { data }] = await Promise.all([
    // shortcut: cộng số dư đầu kỳ phía trình chủ (tối đa 50.000 phiếu); nhiều hơn thì chuyển sang hàm SQL
    supabase.from("cash_vouchers").select("kind, amount").eq("fund", fund).lt("voucher_date", range.from).limit(50000),
    supabase.from("cash_vouchers").select("id, code, kind, fund, voucher_date, amount, partner_name, reason, customers(name), suppliers(name)").eq("fund", fund)
      .gte("voucher_date", range.from).lte("voucher_date", range.to).order("voucher_date").order("code").limit(5000),
  ]);
  const opening = (before ?? []).reduce((a, v) => a + (v.kind === "thu" ? 1 : -1) * Number(v.amount), 0);
  let bal = opening;
  const rows = ((data ?? []) as unknown as V[]).map((v) => ({ ...v, bal: (bal += (v.kind === "thu" ? 1 : -1) * Number(v.amount)) }));
  const tin = rows.filter((v) => v.kind === "thu").reduce((a, v) => a + Number(v.amount), 0);
  const tout = rows.filter((v) => v.kind === "chi").reduce((a, v) => a + Number(v.amount), 0);
  const who = (v: V) => v.customers?.name ?? v.suppliers?.name ?? v.partner_name ?? "";
  const header = ["Ngày", "Số phiếu", "Đối tượng", "Diễn giải", "Thu", "Chi", "Tồn"];
  const table = [["", "", "", "Tồn đầu kỳ", "", "", opening], ...rows.map((v) => [dmy(v.voucher_date), v.code, who(v), v.reason ?? "", v.kind === "thu" ? Number(v.amount) : "", v.kind === "chi" ? Number(v.amount) : "", v.bal])];
  const name = `Sổ quỹ ${funds[fund].toLowerCase()} ${range.label.toLowerCase()}`;

  return (
    <>
      <PageHeader title="Sổ quỹ" subtitle="Sổ quỹ tiền mặt / tiền gửi ngân hàng theo tháng, lấy từ phiếu thu/chi"
        actions={<>
          {Object.entries(funds).map(([k, l]) => <Link key={k} href={hrefWith("/ke-toan/so-quy", params, { quy: k })} className={fund === k ? "btn-primary" : "btn-outline"}>{k === "tien_mat" ? <Banknote className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}{l}</Link>)}
          <PrintPreview title={name} header={header} rows={table} fileName={`So-quy-${fund}-${range.from.slice(0, 7)}`} />
          <ExportExcel fileName={`So-quy-${fund}-${range.from.slice(0, 7)}.xlsx`} header={header} rows={table} />
          <Link href="/ke-toan/thu-chi?tao=1" className="btn-primary">＋ Phiếu thu / chi</Link>
        </>} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Tồn đầu kỳ" value={fmtVND(opening)} icon={Landmark} tone="slate" />
        <MiniStat label="Tổng thu" value={fmtVND(tin)} note={`${rows.filter((v) => v.kind === "thu").length} phiếu thu`} icon={ArrowDownLeft} tone="emerald" />
        <MiniStat label="Tổng chi" value={fmtVND(tout)} note={`${rows.filter((v) => v.kind === "chi").length} phiếu chi`} icon={ArrowUpRight} tone="rose" />
        <MiniStat label="Tồn cuối kỳ" value={fmtVND(opening + tin - tout)} icon={Landmark} tone="primary" />
      </div>
      <ListToolbar filters={<label className="block"><span className="label">Tháng</span><input type="month" name="thang" defaultValue={range.from.slice(0, 7)} className="input" /><input type="hidden" name="quy" value={fund} /></label>} active={params.thang ? 1 : 0} />
      <p className="text-xs text-muted mb-2">{name} · {rows.length} phiếu</p>
      <DataTable rows={rows} empty={`Chưa có phiếu thu/chi ${funds[fund].toLowerCase()} trong ${range.label.toLowerCase()}`}
        columns={[
          { header: "Diễn giải", cell: (v) => <><span className="block font-semibold">{v.reason || (v.kind === "thu" ? "Thu tiền" : "Chi tiền")}</span><span className="font-mono text-xs text-muted">{v.code} · {dmy(v.voucher_date)}{who(v) && ` · ${who(v)}`}</span></> },
          { header: "Thu", label: true, className: "text-right tabular-nums whitespace-nowrap text-emerald-700", cell: (v) => (v.kind === "thu" ? fmtVND(v.amount) : "") },
          { header: "Chi", label: true, className: "text-right tabular-nums whitespace-nowrap text-rose-700", cell: (v) => (v.kind === "chi" ? fmtVND(v.amount) : "") },
          { header: "Tồn", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (v) => fmtVND(v.bal) },
        ]} />
    </>
  );
}
