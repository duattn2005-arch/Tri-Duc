import Link from "next/link";
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, BadgeAlert, CalendarClock, ChartColumn, Landmark, PieChart, Send, Wallet } from "lucide-react";
import { brand } from "@/config/brand";
import { hrefWith } from "@/components/FilterChips";
import { PageHeader } from "@/components/PageHeader";
import { HeroBanner, MiniStat } from "@/components/StatTiles";
import { Card, DataTable, Pill } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";
import { GroupDonut, InOutChart } from "../kho/Charts";

type Inv = { id: string; code: string; kind: "thu" | "tra"; invoice_no: string | null; issue_date: string; due_date: string | null; amount: number; remaining: number; customer_id: string | null; supplier_id: string | null; content: string | null };
type Loan = { id: string; code: string; bank_line_id: string | null; disburse_date: string; due_date: string; amount: number; rate: number; purpose: string | null; status: string };
const addDays = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dmy = (s: string | null) => (s ? s.split("-").reverse().join("/") : "—");

// Lãi + gốc phải trả theo tháng (12 tháng tới), lãi đơn tính theo tháng trên dư nợ gốc
function loanSchedule(loans: Loan[], from: string) {
  const [y, m] = from.split("-").map(Number);
  return Array.from({ length: 12 }, (_, i) => {
    const start = new Date(Date.UTC(y, m - 1 + i, 1)).toISOString().slice(0, 10);
    const end = new Date(Date.UTC(y, m + i, 0)).toISOString().slice(0, 10);
    let interest = 0, principal = 0;
    for (const l of loans) {
      if (l.disburse_date > end || l.due_date < start) continue;
      interest += (Number(l.amount) * Number(l.rate)) / 100 / 12;
      if (l.due_date >= start && l.due_date <= end) principal += Number(l.amount);
    }
    return { label: `T${((m - 1 + i) % 12) + 1}/${String(y + Math.floor((m - 1 + i) / 12)).slice(2)}`, in: Math.round(interest), out: Math.round(principal) };
  });
}

export default async function AccountingPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const params = await searchParams;
  await requireModule("ke_toan");
  const today = dayKey(new Date());
  const supabase = await createClient();
  const [{ data: inv }, { data: lo }, { data: pr }, { data: vo }, { data: cus }, { data: sup }, { data: banks }] = await Promise.all([
    supabase.from("invoice_balances").select("id, code, kind, invoice_no, issue_date, due_date, amount, remaining, customer_id, supplier_id, content").order("due_date", { ascending: true, nullsFirst: false }).limit(3000),
    supabase.from("loans").select("*").eq("status", "dang_vay").limit(500),
    supabase.from("payment_requests").select("id, code, amount, beneficiary, status, pay_date").in("status", ["pending", "approved"]).limit(500),
    supabase.from("cash_vouchers").select("kind, fund, amount").limit(20000),
    supabase.from("customers").select("id, name").limit(5000),
    supabase.from("suppliers").select("id, name").limit(2000),
    supabase.from("bank_lines").select("id, bank, limit_amount"),
  ]);
  const invoices = ((inv ?? []) as Inv[]).map((i) => ({ ...i, amount: Number(i.amount), remaining: Number(i.remaining) }));
  const loans = (lo ?? []) as Loan[];
  const partner = new Map([...(cus ?? []), ...(sup ?? [])].map((p) => [p.id as string, p.name as string]));
  const bankName = new Map((banks ?? []).map((b) => [b.id as string, b.bank as string]));
  const open = invoices.filter((i) => i.remaining > 0);
  const overdue = open.filter((i) => i.due_date && i.due_date < today);
  const sumR = (list: Inv[]) => list.reduce((a, i) => a + i.remaining, 0);
  const recv = open.filter((i) => i.kind === "thu"), pay = open.filter((i) => i.kind === "tra");
  const loanTotal = loans.reduce((a, l) => a + Number(l.amount), 0);
  const loanSoon = loans.filter((l) => l.due_date <= addDays(today, 30));
  const pending = (pr ?? []).filter((p) => p.status === "pending");
  const fund = (f: string) => (vo ?? []).filter((v) => v.fund === f).reduce((a, v) => a + (v.kind === "thu" ? 1 : -1) * Number(v.amount), 0);
  const limitTotal = (banks ?? []).reduce((a, b) => a + Number(b.limit_amount), 0);

  // Dòng tiền dự kiến 8 tuần: thu = phải thu đến hạn (quá hạn tính vào tuần đầu), chi = phải trả + gốc vay đến hạn + đề nghị đã duyệt
  const weeks = Array.from({ length: 8 }, (_, w) => {
    const from = addDays(today, w * 7), to = addDays(today, w * 7 + 6);
    const inWeek = (d: string | null) => (d ? (w === 0 ? d <= to : d >= from && d <= to) : w === 0);
    const tin = sumR(recv.filter((i) => inWeek(i.due_date)));
    const tout = sumR(pay.filter((i) => inWeek(i.due_date))) + loans.filter((l) => inWeek(l.due_date)).reduce((a, l) => a + Number(l.amount), 0)
      + (pr ?? []).filter((p) => p.status === "approved" && inWeek(p.pay_date)).reduce((a, p) => a + Number(p.amount), 0);
    return { id: String(w), label: `${dmy(from).slice(0, 5)}–${dmy(to).slice(0, 5)}`, tin, tout };
  });
  let bal = fund("tien_mat") + fund("ngan_hang");
  const flow = weeks.map((w) => ({ ...w, bal: (bal += w.tin - w.tout) }));
  const schedule = loanSchedule(loans, today);
  const byPurpose = [...loans.reduce((m, l) => m.set(l.purpose || "Khác", (m.get(l.purpose || "Khác") ?? 0) + (Number(l.amount) * Number(l.rate)) / 100), new Map<string, number>())].map(([label, value]) => ({ label, value: Math.round(value) }));
  const tab = params.tab ?? "con_no";
  const debtRows = tab === "tat_ca" ? invoices : tab === "qua_han" ? overdue : open;
  const tabs = [["con_no", `Còn nợ (${open.length})`], ["tat_ca", `Tất cả (${invoices.length})`], ["qua_han", `Quá hạn (${overdue.length})`]];
  const header = ["Mã", "Loại", "Đối tượng", "Số HĐ", "Ngày", "Hạn", "Số tiền", "Còn lại"];
  const table = debtRows.map((i) => [i.code, i.kind === "thu" ? "Phải thu" : "Phải trả", partner.get(i.customer_id ?? i.supplier_id ?? "") ?? "", i.invoice_no ?? "", dmy(i.issue_date), dmy(i.due_date), i.amount, i.remaining]);
  const loanHeader = ["Mã", "Ngân hàng", "Giải ngân", "Đến hạn", "Số tiền", "Lãi suất %/năm", "Hạng mục"];
  const loanTable = loans.map((l) => [l.code, bankName.get(l.bank_line_id ?? "") ?? "", dmy(l.disburse_date), dmy(l.due_date), Number(l.amount), Number(l.rate), l.purpose ?? ""]);

  return (
    <>
      <PageHeader title="Tổng quan kế toán" subtitle="Cảnh báo, dòng tiền dự kiến, công nợ phải thu/phải trả, khoản vay ngân hàng"
        actions={<>
          <Link href="/ke-toan/phai-thu?tao=1" className="btn-outline">＋ Hóa đơn phải thu</Link>
          <Link href="/ke-toan/phai-tra?tao=1" className="btn-outline">＋ Hóa đơn phải trả</Link>
          <Link href="/ke-toan/de-nghi?tao=1" className="btn-outline">Đề nghị chuyển khoản</Link>
          <Link href="/ke-toan/thu-chi?tao=1" className="btn-outline">Phiếu thu / chi</Link>
          <Link href="/ke-toan/khoan-vay" className="btn-outline">Khoản vay</Link>
        </>} />
      <HeroBanner title={brand.companyName} badge="KẾ TOÁN" tone="from-emerald-600 via-teal-500 to-cyan-600 shadow-emerald-600/20"
        sub={<>Phải thu <b className="text-white">{fmtVND(sumR(recv))}</b> · phải trả {fmtVND(sumR(pay))} · dư nợ vay {fmtVND(loanTotal)}</>}
        statLabel="Số dư quỹ" statValue={fmtVND(fund("tien_mat") + fund("ngan_hang"))} statNote={`Tiền mặt ${fmtVND(fund("tien_mat"))}`}
        percent={limitTotal ? Math.round((loanTotal / limitTotal) * 100) : 0} percentLabel="hạn mức" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Phải thu còn lại" value={fmtVND(sumR(recv))} note={`${recv.length} hóa đơn`} icon={ArrowDownLeft} tone="emerald" href="/ke-toan/phai-thu" />
        <MiniStat label="Phải trả còn lại" value={fmtVND(sumR(pay))} note={`${pay.length} hóa đơn`} icon={ArrowUpRight} tone="amber" href="/ke-toan/phai-tra" />
        <MiniStat label="Quá hạn" value={overdue.length} note={fmtVND(sumR(overdue))} icon={BadgeAlert} tone="rose" href={hrefWith("/ke-toan", params, { tab: "qua_han" })} alert={overdue.length > 0} />
        <MiniStat label="Đề nghị chờ duyệt" value={pending.length} note={fmtVND(pending.reduce((a, p) => a + Number(p.amount), 0))} icon={Send} tone="violet" href="/ke-toan/de-nghi?trang_thai=pending" alert={pending.length > 0} />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card title="Cảnh báo" icon={AlertTriangle}>
          <ul className="space-y-2 text-sm">
            {overdue.slice(0, 6).map((i) => (
              <li key={i.id} className="flex justify-between gap-3"><span><Pill className="bg-rose-50 text-rose-700 border-rose-200">{i.kind === "thu" ? "Thu quá hạn" : "Trả quá hạn"}</Pill> {partner.get(i.customer_id ?? i.supplier_id ?? "")} · {i.code} · hạn {dmy(i.due_date)}</span><b className="tabular-nums whitespace-nowrap">{fmtVND(i.remaining)}</b></li>
            ))}
            {loanSoon.map((l) => (
              <li key={l.id} className="flex justify-between gap-3"><span><Pill className="bg-amber-50 text-amber-800 border-amber-200">Vay đến hạn</Pill> {bankName.get(l.bank_line_id ?? "")} · {l.code} · {dmy(l.due_date)}</span><b className="tabular-nums whitespace-nowrap">{fmtVND(l.amount)}</b></li>
            ))}
            {!overdue.length && !loanSoon.length && <li className="text-muted">Không có khoản quá hạn hay khoản vay đến hạn trong 30 ngày</li>}
          </ul>
        </Card>
        <Card title="Dòng tiền dự kiến 8 tuần" icon={CalendarClock}>
          <table className="w-full text-sm">
            <thead><tr className="text-muted text-[13px]"><th className="text-left font-medium py-1">Tuần</th><th className="text-right font-medium">Thu</th><th className="text-right font-medium">Chi</th><th className="text-right font-medium">Số dư</th></tr></thead>
            <tbody className="divide-y divide-line">
              {flow.map((w) => (
                <tr key={w.id}><td className="py-1.5">{w.label}</td><td className="text-right tabular-nums text-emerald-700">{fmtVND(w.tin)}</td><td className="text-right tabular-nums text-rose-700">{fmtVND(w.tout)}</td><td className={`text-right tabular-nums font-semibold ${w.bal < 0 ? "text-danger" : ""}`}>{fmtVND(w.bal)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-muted mt-2">Số dư đầu = quỹ tiền mặt + tiền gửi hiện tại. Chi gồm hóa đơn phải trả, gốc vay đến hạn, đề nghị đã duyệt.</p>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card title="Lãi & số tiền gốc phải trả theo tháng (12 tháng tới)" icon={ChartColumn} action={<ExportExcel fileName={`Khoan-vay-${today}.xlsx`} header={loanHeader} rows={loanTable} />}>
          <InOutChart months={schedule} names={["Tiền lãi", "Gốc đến hạn"]} empty="Chưa có khoản vay đang vay" />
        </Card>
        <Card title="Chi phí lãi vay theo hạng mục (năm)" icon={PieChart}><GroupDonut groups={byPurpose} caption="lãi/năm" empty="Chưa có khoản vay đang vay" /></Card>
      </div>

      <Card title="Công nợ" icon={Landmark} action={<ExportExcel fileName={`Cong-no-${today}.xlsx`} header={header} rows={table} />}>
        <div className="grid grid-cols-3 gap-2 mb-3">
          {tabs.map(([k, l]) => <Link key={k} href={hrefWith("/ke-toan", params, { tab: k === "con_no" ? undefined : k })} className={`text-center rounded-xl px-3 py-2 text-sm font-medium border ${tab === k ? "bg-primary text-white border-primary" : "border-line hover:bg-soft"}`}>{l}</Link>)}
        </div>
        <DataTable rows={debtRows} empty="Không có hóa đơn" tone={(i) => (i.remaining > 0 && i.due_date && i.due_date < today ? "danger" : null)}
          columns={[
            { header: "Đối tượng", cell: (i) => <><span className="block font-semibold">{partner.get(i.customer_id ?? i.supplier_id ?? "") ?? "—"}</span><span className="font-mono text-xs text-muted">{i.code}{i.invoice_no && ` · HĐ ${i.invoice_no}`}</span></> },
            { header: "Loại", mobile: "badge", cell: (i) => i.kind === "thu" ? <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Phải thu</Pill> : <Pill className="bg-amber-50 text-amber-800 border-amber-200">Phải trả</Pill> },
            { header: "Hạn", label: true, className: "whitespace-nowrap", cell: (i) => dmy(i.due_date) },
            { header: "Số tiền", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(i.amount) },
            { header: "Còn lại", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (i) => fmtVND(i.remaining) },
          ]} />
      </Card>
      <p className="mt-4 text-sm"><Link href="/ke-toan/so-quy" className="text-primary inline-flex items-center gap-1"><Wallet className="w-4 h-4" />Sổ quỹ tiền mặt / tiền gửi</Link></p>
    </>
  );
}
