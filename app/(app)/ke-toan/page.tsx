import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, BadgeAlert, Landmark, Send, Wallet } from "lucide-react";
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
import { GroupDonut } from "../kho/Charts";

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
      <PageHeader title="Tổng quan kế toán" subtitle="Dòng tiền, công nợ, khoản vay"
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
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
        <MiniStat label="Phải thu còn lại" value={fmtVND(sumR(recv))} note={`${recv.length} hóa đơn`} icon={ArrowDownLeft} tone="emerald" href="/ke-toan/phai-thu" />
        <MiniStat label="Phải trả còn lại" value={fmtVND(sumR(pay))} note={`${pay.length} hóa đơn`} icon={ArrowUpRight} tone="amber" href="/ke-toan/phai-tra" />
        <MiniStat label="Số dư quỹ & tài khoản" value={fmtVND(fund("tien_mat") + fund("ngan_hang"))} note={`Tiền mặt ${fmtVND(fund("tien_mat"))}`} icon={Wallet} tone="sky" href="/ke-toan/so-quy" />
        <MiniStat label="Dư nợ vay ngân hàng" value={fmtVND(loanTotal)} note={`${loans.length} khoản vay`} icon={Landmark} tone="violet" href="/ke-toan/khoan-vay" />
        <MiniStat label="Quá hạn" value={overdue.length} note={fmtVND(sumR(overdue))} icon={BadgeAlert} tone="rose" href={hrefWith("/ke-toan", params, { tab: "qua_han" })} alert={overdue.length > 0} />
        <MiniStat label="Đề nghị chờ duyệt" value={pending.length} note={fmtVND(pending.reduce((a, p) => a + Number(p.amount), 0))} icon={Send} tone="primary" href="/ke-toan/de-nghi?trang_thai=pending" alert={pending.length > 0} />
      </div>

      <Card title="⚠ Cảnh báo & dòng tiền dự kiến" className="mb-4">
        <ul className="space-y-1.5 text-sm mb-3">
          {overdue.slice(0, 6).map((i) => (
            <li key={i.id} className="flex justify-between gap-3 rounded-lg border-l-4 border-rose-500 bg-rose-50 px-3 py-1.5 dark:bg-rose-500/10"><span>🔴 {i.kind === "thu" ? "Phải thu" : "Phải trả"} <b>{partner.get(i.customer_id ?? i.supplier_id ?? "")}</b> · {i.code} · quá hạn từ {dmy(i.due_date)}</span><b className="tabular-nums whitespace-nowrap">{fmtVND(i.remaining)}</b></li>
          ))}
          {loanSoon.map((l) => (
            <li key={l.id} className="flex justify-between gap-3 rounded-lg border-l-4 border-amber-500 bg-amber-50 px-3 py-1.5"><span>🏛 Khoản vay <b>{l.code}</b> ({bankName.get(l.bank_line_id ?? "")}) đến hạn {dmy(l.due_date)}</span><b className="tabular-nums whitespace-nowrap">{fmtVND(l.amount)}</b></li>
          ))}
          {!overdue.length && !loanSoon.length && <li className="text-emerald-700">✔ Không có cảnh báo.</li>}
        </ul>
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full text-sm">
            <thead className="bg-soft/70"><tr><th className="px-3 py-2 text-left text-[13px] font-medium text-muted">Tuần</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Dự thu</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Dự chi</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Chênh lệch</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Số dư dự kiến</th></tr></thead>
            <tbody className="divide-y divide-line">
              {flow.map((w) => (
                <tr key={w.id}><td className="px-3 py-2">{w.label}</td><td className="px-3 py-2 text-right tabular-nums text-emerald-700">{fmtVND(w.tin)}</td><td className="px-3 py-2 text-right tabular-nums text-rose-700">{fmtVND(w.tout)}</td><td className={`px-3 py-2 text-right tabular-nums font-semibold ${w.tin - w.tout < 0 ? "text-danger" : "text-emerald-700"}`}>{fmtVND(w.tin - w.tout)}</td><td className={`px-3 py-2 text-right tabular-nums font-semibold ${w.bal < 0 ? "text-danger" : ""}`}>{fmtVND(w.bal)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted mt-2">Số dư đầu = quỹ tiền mặt + tiền gửi hiện tại. Chi gồm hóa đơn phải trả, gốc vay đến hạn, đề nghị đã duyệt.</p>
      </Card>

      <Card title="📒 Công nợ" className="mb-4" action={<ExportExcel fileName={`Cong-no-${today}.xlsx`} header={header} rows={table} />}>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {tabs.map(([k, l]) => <Link key={k} href={hrefWith("/ke-toan", params, { tab: k === "con_no" ? undefined : k })} scroll={false} className={`rounded-full px-3.5 py-1.5 text-sm font-medium border transition ${tab === k ? "bg-primary text-white border-primary" : "border-line-strong bg-surface hover:bg-soft"}`}>{l}</Link>)}
        </div>
        <DataTable rows={debtRows} empty="Không có hóa đơn" tone={(i) => (i.remaining > 0 && i.due_date && i.due_date < today ? "danger" : null)}
          columns={[
            { header: "Đối tượng", cell: (i) => <><span className="block font-semibold">{partner.get(i.customer_id ?? i.supplier_id ?? "") ?? "—"}</span><span className="font-mono text-xs text-muted">{i.code}{i.invoice_no && ` · HĐ ${i.invoice_no}`}</span></> },
            { header: "Loại", mobile: "badge", cell: (i) => i.kind === "thu" ? <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Phải thu</Pill> : <Pill className="bg-amber-50 text-amber-800 border-amber-200">Phải trả</Pill> },
            { header: "Ngày", label: true, className: "whitespace-nowrap", cell: (i) => dmy(i.issue_date) },
            { header: "Hạn TT", label: true, className: "whitespace-nowrap", cell: (i) => <span className={i.remaining > 0 && i.due_date && i.due_date < today ? "text-danger font-semibold" : ""}>{dmy(i.due_date)}</span> },
            { header: "Số tiền", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(i.amount) },
            { header: "Đã TT", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(i.amount - i.remaining) },
            { header: "Còn lại", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (i) => fmtVND(i.remaining) },
          ]} />
      </Card>

      <Card title="🏦 Đề nghị chuyển khoản / giải ngân" className="mb-4" action={<Link href="/ke-toan/de-nghi" className="btn-outline">Xem tất cả</Link>}>
        <DataTable rows={(pr ?? []) as { id: string; code: string; amount: number; beneficiary: string | null; status: string; pay_date: string | null }[]} empty="Không có đề nghị đang chờ"
          columns={[
            { header: "Số", cell: (p) => <span className="font-mono">{p.code}</span> },
            { header: "Người nhận", cell: (p) => p.beneficiary ?? "—" },
            { header: "Ngày chi", label: true, className: "whitespace-nowrap", cell: (p) => dmy(p.pay_date) },
            { header: "Số tiền", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (p) => fmtVND(p.amount) },
            { header: "Trạng thái", mobile: "badge", cell: (p) => p.status === "pending" ? <Pill className="bg-sky-50 text-sky-700 border-sky-200">Chờ duyệt</Pill> : <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Đã duyệt</Pill> },
          ]} />
      </Card>

      <Card title="🏛 Khoản vay ngân hàng" className="mb-4" action={<div className="flex flex-wrap gap-2"><Link href="/ke-toan/han-muc" className="btn-outline">＋ Hạn mức ngân hàng</Link><ExportExcel fileName={`Khoan-vay-${today}.xlsx`} header={loanHeader} rows={loanTable} /></div>}>
        <DataTable rows={loans} empty="Chưa có khoản vay đang vay"
          columns={[
            { header: "Khế ước", cell: (l) => <span className="font-semibold">{l.code}</span> },
            { header: "Ngân hàng", cell: (l) => bankName.get(l.bank_line_id ?? "") ?? "—" },
            { header: "Hạng mục", cell: (l) => l.purpose ?? "Khác" },
            { header: "Giải ngân", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (l) => fmtVND(l.amount) },
            { header: "Lãi suất", label: true, className: "text-right whitespace-nowrap", cell: (l) => `${l.rate}%/năm` },
            { header: "GN – Đáo hạn", label: true, className: "whitespace-nowrap", cell: (l) => <>{dmy(l.disburse_date)} – <b className={l.due_date <= addDays(today, 30) ? "text-danger" : ""}>{dmy(l.due_date)}</b></> },
          ]} />
        <div className="grid lg:grid-cols-2 gap-4 mt-4">
          <div>
            <h3 className="font-semibold mb-2">📅 Lãi & số tiền phải trả theo tháng (12 tháng tới)</h3>
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full text-sm">
                <thead className="bg-soft/70"><tr><th className="px-3 py-2 text-left text-[13px] font-medium text-muted">Tháng</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Tiền lãi</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Gốc đến hạn</th><th className="px-3 py-2 text-left text-[13px] font-medium text-muted text-right">Tổng phải trả</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {schedule.map((m) => <tr key={m.label}><td className="px-3 py-1.5">{m.label}</td><td className="px-3 py-1.5 text-right tabular-nums text-violet-700">{fmtVND(m.in)}</td><td className="px-3 py-1.5 text-right tabular-nums">{fmtVND(m.out)}</td><td className="px-3 py-1.5 text-right tabular-nums font-semibold">{fmtVND(m.in + m.out)}</td></tr>)}
                  <tr className="bg-soft/70 font-bold"><td className="px-3 py-1.5">Cộng 12 tháng</td><td className="px-3 py-1.5 text-right tabular-nums">{fmtVND(schedule.reduce((a, m) => a + m.in, 0))}</td><td className="px-3 py-1.5 text-right tabular-nums">{fmtVND(schedule.reduce((a, m) => a + m.out, 0))}</td><td className="px-3 py-1.5 text-right tabular-nums">{fmtVND(schedule.reduce((a, m) => a + m.in + m.out, 0))}</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h3 className="font-semibold mb-2">🧮 Chi phí lãi vay theo hạng mục (năm)</h3>
            <GroupDonut groups={byPurpose} caption="lãi/năm" empty="Chưa có khoản vay đang vay" />
          </div>
        </div>
      </Card>
      <p className="mt-4 text-sm"><Link href="/ke-toan/so-quy" className="text-primary inline-flex items-center gap-1"><Wallet className="w-4 h-4" />Sổ quỹ tiền mặt / tiền gửi</Link></p>
    </>
  );
}
