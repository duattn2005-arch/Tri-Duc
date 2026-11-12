import { Gift, Percent, UserRound, Wrench } from "lucide-react";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { MiniStat } from "@/components/StatTiles";
import { ActionForm } from "@/components/forms";
import { Card, DataTable } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { monthRange } from "@/lib/period";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";
import { saveBonusRule } from "./actions";

type Q = {
  id: string; code: string; owner_id: string | null; total: number; decided_at: string | null;
  tickets: { technician_id: string | null } | null;
  quotation_items: { quantity: number; product_services: { bonus_sales: number; bonus_tech: number; bonus_per_unit: boolean } | null }[];
};

// Thưởng tháng = thưởng theo mặt hàng của báo giá khách đã chấp nhận trong tháng (Bảng giá & thưởng)
// + thưởng thanh toán sớm: hóa đơn gắn báo giá trả đủ trong N ngày -> thêm X% giá trị cho NVKD phụ trách
export default async function BonusPage({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const params = await searchParams;
  const { profile } = await requireModule("kinh_doanh");
  const range = monthRange(params.thang);
  const supabase = await createClient();
  const fromTs = new Date(`${range.from}T00:00:00+07:00`).toISOString(), toTs = new Date(`${range.to}T23:59:59+07:00`).toISOString();
  const [{ data: qs }, { data: people }, { data: st }, { data: inv }] = await Promise.all([
    supabase.from("quotations").select("id, code, owner_id, total, decided_at, tickets(technician_id), quotation_items(quantity, product_services(bonus_sales, bonus_tech, bonus_per_unit))")
      .eq("status", "accepted").gte("decided_at", fromTs).lte("decided_at", toTs).limit(5000),
    supabase.from("profiles").select("id, full_name"),
    supabase.from("app_settings").select("key, value").like("key", "bonus.%"),
    // Kế toán mới đọc được hóa đơn; người không có quyền kế toán sẽ không thấy phần thưởng thanh toán sớm
    supabase.from("invoice_balances").select("quotation_id, amount, remaining, issue_date, last_paid").not("quotation_id", "is", null).gte("last_paid", range.from).lte("last_paid", range.to).limit(5000),
  ]);
  const rule = Object.fromEntries((st ?? []).map((r) => [r.key, r.value]));
  const days = Number(rule["bonus.early_days"] ?? 0), pct = Number(rule["bonus.early_pct"] ?? 0);
  const name = new Map((people ?? []).map((p) => [p.id as string, p.full_name as string]));
  const acc = new Map<string, { id: string; name: string; sales: number; tech: number; early: number; quotes: number }>();
  const add = (uid: string | null | undefined, k: "sales" | "tech" | "early", v: number, quote = false) => {
    if (!uid || !v && !quote) return;
    const r = acc.get(uid) ?? { id: uid, name: name.get(uid) ?? "—", sales: 0, tech: 0, early: 0, quotes: 0 };
    r[k] += v; if (quote) r.quotes++;
    acc.set(uid, r);
  };
  for (const q of (qs ?? []) as unknown as Q[]) {
    let s = 0, t = 0;
    for (const it of q.quotation_items) {
      const ps = it.product_services;
      if (!ps) continue;
      const mult = ps.bonus_per_unit ? Number(it.quantity) : 1;
      s += Number(ps.bonus_sales) * mult; t += Number(ps.bonus_tech) * mult;
    }
    add(q.owner_id, "sales", s, true);
    add(q.tickets?.technician_id, "tech", t);
  }
  // Báo giá của hóa đơn trả sớm (owner) – lấy riêng vì có thể chấp nhận ở tháng khác
  const early = ((inv ?? []) as { quotation_id: string; amount: number; remaining: number; issue_date: string; last_paid: string }[])
    .filter((i) => days > 0 && pct > 0 && Number(i.remaining) <= 0 && (Date.parse(i.last_paid) - Date.parse(i.issue_date)) / 864e5 <= days);
  if (early.length) {
    const { data: owners } = await supabase.from("quotations").select("id, owner_id").in("id", early.map((i) => i.quotation_id));
    const own = new Map((owners ?? []).map((o) => [o.id as string, o.owner_id as string | null]));
    early.forEach((i) => add(own.get(i.quotation_id), "early", Math.round((Number(i.amount) * pct) / 100)));
  }
  const rows = [...acc.values()].map((r) => ({ ...r, total: Math.round(r.sales + r.tech + r.early) })).sort((a, b) => b.total - a.total);
  const tot = (k: "sales" | "tech" | "early" | "total") => rows.reduce((a, r) => a + r[k], 0);
  const header = ["Nhân viên", "Số báo giá chấp nhận", "Thưởng kinh doanh", "Thưởng kỹ thuật", "Thưởng thanh toán sớm", "Tổng thưởng"];
  const table = [...rows.map((r) => [r.name, r.quotes, Math.round(r.sales), Math.round(r.tech), r.early, r.total]), ["Tổng cộng", rows.reduce((a, r) => a + r.quotes, 0), Math.round(tot("sales")), Math.round(tot("tech")), tot("early"), tot("total")]];
  const month = range.from.slice(0, 7);

  return (
    <>
      <PageHeader title="Bảng thưởng tháng" subtitle="Thưởng theo mặt hàng của báo giá khách đã chấp nhận + thưởng khách thanh toán sớm"
        actions={<>
          <PrintPreview title={`Bảng thưởng ${range.label}`} header={header} rows={table} fileName={`Bang-thuong-${month}`} />
          <ExportExcel fileName={`Bang-thuong-${month}.xlsx`} header={header} rows={table} />
        </>} />
      <ListToolbar filters={<label className="block"><span className="label">Tháng</span><input type="month" name="thang" defaultValue={month} className="input" /></label>} active={params.thang ? 1 : 0} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Tổng thưởng" value={fmtVND(tot("total"))} note={range.label} icon={Gift} tone="primary" />
        <MiniStat label="Thưởng kinh doanh" value={fmtVND(tot("sales"))} icon={UserRound} tone="emerald" />
        <MiniStat label="Thưởng kỹ thuật" value={fmtVND(tot("tech"))} icon={Wrench} tone="violet" />
        <MiniStat label="Thưởng thanh toán sớm" value={fmtVND(tot("early"))} note={days && pct ? `Trả đủ trong ${days} ngày: +${pct}%` : "Chưa đặt quy tắc"} icon={Percent} tone="amber" />
      </div>
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2">
          <DataTable rows={rows} empty={`Chưa có báo giá được chấp nhận trong ${range.label.toLowerCase()}`}
            columns={[
              { header: "Nhân viên", cell: (r) => <><span className="block font-semibold">{r.name}</span><span className="text-xs text-muted">{r.quotes} báo giá chấp nhận</span></> },
              { header: "KD", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => fmtVND(r.sales) },
              { header: "KT", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => fmtVND(r.tech) },
              { header: "TT sớm", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => fmtVND(r.early) },
              { header: "Tổng", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (r) => fmtVND(r.total) },
            ]} />
        </div>
        <Card title="Quy tắc thưởng thanh toán sớm" icon={Percent}>
          {profile.role === "admin" ? (
            <ActionForm action={saveBonusRule} submit="Lưu quy tắc" done="Đã lưu quy tắc thưởng">
              <label className="block"><span className="label">Khách trả đủ trong (ngày kể từ ngày hóa đơn)</span><input name="days" type="number" min={0} max={365} defaultValue={days || ""} className="input" /></label>
              <label className="block"><span className="label">Thưởng thêm (% giá trị hóa đơn)</span><input name="pct" type="number" min={0} max={20} step="0.1" defaultValue={pct || ""} className="input" /></label>
            </ActionForm>
          ) : <p className="text-sm">{days && pct ? <>Trả đủ trong <b>{days}</b> ngày: thưởng thêm <b>{pct}%</b> giá trị hóa đơn.</> : "Chưa đặt quy tắc (admin đặt)."}</p>}
          <p className="text-xs text-muted mt-3">Mức thưởng từng mặt hàng đặt ở Bảng giá & thưởng.</p>
        </Card>
      </div>
    </>
  );
}
