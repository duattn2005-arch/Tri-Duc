import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, FilePlus2, Printer, Trash2, UserRound } from "lucide-react";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canStock, getProfile, isStockKeeper } from "@/lib/auth";
import { dayKey, fmtDate } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { stockKindLabel } from "@/lib/stock-labels";
import { monthEnd, monthStart } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { deleteStockDoc } from "../actions";

type D = { id: string; code: string; kind: "in" | "out"; doc_date: string; reason: string | null; partner_name: string | null; total: number; suppliers: { name: string } | null; customers: { name: string } | null; creator: { full_name: string } | null };

export default async function StockDocsPage({ searchParams }: { searchParams: Promise<{ q?: string; loai?: string; thang?: string }> }) {
  const { q, loai, thang } = await searchParams;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const today = dayKey(new Date());
  const ym = thang && /^\d{4}-\d{2}$/.test(thang) ? thang : today.slice(0, 7);
  const supabase = await createClient();
  let query = supabase.from("stock_docs").select("id, code, kind, doc_date, reason, partner_name, total, suppliers(name), customers(name), creator:profiles!created_by(full_name)")
    .gte("doc_date", monthStart(ym)).lte("doc_date", monthEnd(ym)).order("doc_date", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
  if (loai === "in" || loai === "out") query = query.eq("kind", loai);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  if (term) query = query.or(`code.ilike.%${term}%,partner_name.ilike.%${term}%,reason.ilike.%${term}%`);
  const rows = ((await query).data ?? []) as unknown as D[];
  const sum = (k: "in" | "out") => rows.filter((r) => r.kind === k).reduce((s, r) => s + Number(r.total), 0);

  return (
    <>
      <PageHeader title="Phiếu kho" subtitle={`Phiếu nhập/xuất tháng ${ym.slice(5)}/${ym.slice(0, 4)}; bấm phiếu để xem bản in`} actions={<Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>} />
      <ListToolbar
        search="Tìm số phiếu, người giao/nhận, lý do…"
        active={(loai ? 1 : 0) + (thang ? 1 : 0)}
        filters={<>
          <label className="block"><span className="label">Tháng</span><input type="month" name="thang" defaultValue={ym} className="input" /></label>
          <label className="block"><span className="label">Loại phiếu</span>
            <select name="loai" defaultValue={loai ?? ""} className="input"><option value="">Tất cả</option><option value="in">Phiếu nhập</option><option value="out">Phiếu xuất</option></select>
          </label>
        </>}
      />
      <p className="text-xs text-muted mb-2">{rows.length} phiếu · Nhập <b className="text-fg">{fmtVND(sum("in"))}</b> · Xuất <b className="text-fg">{fmtVND(sum("out"))}</b></p>
      <DataTable
        rows={rows}
        href={(r) => `/in/kho/${r.id}`}
        empty="Chưa có phiếu trong tháng này"
        emptyAction={<Link href="/kho/lap-phieu" className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu</Link>}
        columns={[
          { header: "Số phiếu", cell: (r) => <span><span className="block font-mono font-semibold text-primary-strong">{r.code}</span><span className="text-xs text-muted">{r.reason}</span></span> },
          { header: "Loại", mobile: "badge", cell: (r) => <Pill className={r.kind === "in" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}>{stockKindLabel[r.kind]}</Pill> },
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
    </>
  );
}
