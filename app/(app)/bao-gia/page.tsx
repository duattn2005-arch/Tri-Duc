import { likeTerm } from "@/lib/search";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight, Eye, Pencil, Plus, Printer, UserRound } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Pill } from "@/components/ui";
import { canSell, getProfile } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { fmtVND, quoteStatusLabel, quoteStatusStyle, type QuoteStatus } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

type SP = { q?: string; trang_thai?: string; tu?: string; den?: string; khach?: string; sap?: string; trang?: string };
type Row = { id: string; code: string; issue_date: string; subject: string; total: number; status: QuoteStatus; customers: { name: string } | null; creator: { full_name: string } | null };
const PAGE = 30;
const sorts: Record<string, [string, boolean]> = { moi: ["issue_date", false], cu: ["issue_date", true], tien: ["total", false], ma: ["code", true] };

export default async function QuotesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const page = Math.max(1, Number(sp.trang) || 1);
  const [col, asc] = sorts[sp.sap ?? ""] ?? sorts.moi;
  const supabase = await createClient();
  // RLS: nhân viên KD chỉ thấy báo giá mình lập/phụ trách
  let query = supabase.from("quotations")
    .select("id, code, issue_date, subject, total, status, customers!inner(name), creator:profiles!created_by(full_name)", { count: "exact" })
    .order(col, { ascending: asc }).order("created_at", { ascending: false })
    .range((page - 1) * PAGE, page * PAGE - 1);
  const term = sp.q?.replace(/[,()%*]/g, " ").trim();
  const like = term ? likeTerm(term) : "";
  if (term) query = query.or(`code.ilike.%${like}%,subject.ilike.%${like}%`);
  if (sp.trang_thai && sp.trang_thai in quoteStatusLabel) query = query.eq("status", sp.trang_thai);
  if (sp.tu && /^\d{4}-\d{2}-\d{2}$/.test(sp.tu)) query = query.gte("issue_date", sp.tu);
  if (sp.den && /^\d{4}-\d{2}-\d{2}$/.test(sp.den)) query = query.lte("issue_date", sp.den);
  if (sp.khach && /^[0-9a-f-]{36}$/.test(sp.khach)) query = query.eq("customer_id", sp.khach);
  const { data, count = 0 } = await query;
  const rows = (data ?? []) as unknown as Row[];
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));
  const header = ["Mã báo giá", "Ngày lập", "Khách hàng", "Nội dung", "Tổng tiền (VNĐ)", "Người lập", "Trạng thái"];
  const table = rows.map((r) => [r.code, fmtDate(r.issue_date), r.customers?.name ?? "", r.subject, Math.round(Number(r.total)), r.creator?.full_name ?? "", quoteStatusLabel[r.status]]);
  const active = [sp.trang_thai, sp.tu, sp.den, sp.sap].filter(Boolean).length;
  const link = (p: number) => {
    const n = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "trang") as [string, string][]);
    if (p > 1) n.set("trang", String(p));
    return `/bao-gia${n.size ? `?${n}` : ""}`;
  };

  return (
    <>
      <PageHeader
        title="Báo giá"
        subtitle={`${count ?? 0} báo giá${term || active || sp.khach ? " phù hợp" : ""}`}
        actions={<><ListExport title="Danh sách báo giá" subtitle={pages > 1 ? `Trang ${page}/${pages}` : undefined} header={header} rows={table} fileName="Danh-sach-bao-gia" />{profile.role === "admin" && <Link href="/cai-dat-bao-gia" className="btn-outline">Cài đặt báo giá</Link>}<Link href={`/bao-gia/moi${sp.khach ? `?khach=${sp.khach}` : ""}`} className="fab" aria-label="Tạo báo giá"><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Tạo báo giá</span></Link></>}
      />
      <ListToolbar
        search="Tìm mã báo giá, nội dung…"
        active={active}
        filters={<>
          <label className="block"><span className="label">Trạng thái</span>
            <select name="trang_thai" defaultValue={sp.trang_thai ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(quoteStatusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block"><span className="label">Từ ngày</span><input type="date" name="tu" defaultValue={sp.tu ?? ""} className="input" /></label>
            <label className="block"><span className="label">Đến ngày</span><input type="date" name="den" defaultValue={sp.den ?? ""} className="input" /></label>
          </div>
          <label className="block"><span className="label">Sắp xếp</span>
            <select name="sap" defaultValue={sp.sap ?? ""} className="input"><option value="">Mới nhất</option><option value="cu">Cũ nhất</option><option value="tien">Tổng tiền cao nhất</option><option value="ma">Theo mã</option></select>
          </label>
        </>}
      />
      <DataTable
        rows={rows}
        href={(r) => `/bao-gia/${r.id}`}
        empty={term || active || sp.khach ? "Không có báo giá phù hợp" : "Chưa có báo giá nào."}
        emptyAction={!(term || active || sp.khach) && <Link href="/bao-gia/moi" className="btn-primary"><Plus className="w-4 h-4" />Tạo báo giá đầu tiên</Link>}
        columns={[
          { header: "Mã báo giá", cell: (r) => <span><span className="font-mono text-[13px] font-semibold text-primary whitespace-nowrap">{r.code}</span><span className="block font-semibold leading-snug lg:hidden mt-0.5">{r.subject}</span></span> },
          { header: "Trạng thái", mobile: "badge", cell: (r) => <Pill className={quoteStatusStyle[r.status]}>{quoteStatusLabel[r.status]}</Pill> },
          { header: "Ngày lập", icon: CalendarDays, className: "whitespace-nowrap", cell: (r) => fmtDate(r.issue_date) },
          { header: "Khách hàng", cell: (r) => r.customers?.name },
          { header: "Nội dung", mobile: "hide", className: "max-w-[280px]", cell: (r) => r.subject },
          { header: "Tổng tiền", className: "text-right whitespace-nowrap", cell: (r) => <b className="tabular-nums">{fmtVND(r.total)}</b> },
          { header: "Người lập", icon: UserRound, cell: (r) => r.creator?.full_name },
          { header: "Thao tác", cell: (r) => <>
            <Link href={`/bao-gia/${r.id}`} className="btn-outline px-2.5" aria-label="Xem"><Eye className="w-4 h-4" /><span className="lg:sr-only">Xem</span></Link>
            {(r.status === "draft" || r.status === "rejected") && <Link href={`/bao-gia/${r.id}/sua`} className="btn-outline px-2.5" aria-label="Sửa"><Pencil className="w-4 h-4" /><span className="lg:sr-only">Sửa</span></Link>}
            <a href={`/in/bao-gia/${r.id}`} target="_blank" className="btn-outline px-2.5" aria-label="In / PDF"><Printer className="w-4 h-4" /><span className="lg:sr-only">In / PDF</span></a>
          </> },
        ]}
      />
      {pages > 1 && (
        <nav className="flex items-center justify-center gap-2 mt-4 text-sm" aria-label="Phân trang">
          {page > 1 ? <Link href={link(page - 1)} className="btn-outline px-3" aria-label="Trang trước"><ChevronLeft className="w-4 h-4" /></Link> : <span className="btn-outline px-3 opacity-40"><ChevronLeft className="w-4 h-4" /></span>}
          <span className="tabular-nums text-muted">Trang {page}/{pages}</span>
          {page < pages ? <Link href={link(page + 1)} className="btn-outline px-3" aria-label="Trang sau"><ChevronRight className="w-4 h-4" /></Link> : <span className="btn-outline px-3 opacity-40"><ChevronRight className="w-4 h-4" /></span>}
        </nav>
      )}
    </>
  );
}
