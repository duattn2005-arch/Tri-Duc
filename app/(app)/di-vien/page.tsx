import { likeTerm } from "@/lib/search";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  MapPinned,
  Plus,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { DataTable, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import {
  potentialLabel,
  potentialStyle,
  purposeLabel,
  visitStatusLabel,
} from "./labels";

type VisitRow = {
  id: string;
  code: string;
  customer_id: string;
  visited_at: string;
  department: string | null;
  met_name: string | null;
  purpose: string;
  summary: string;
  potential: "thap" | "trung_binh" | "cao";
  status: "nhap" | "hoan_tat";
  created_by: string;
  next_step: string | null;
  next_date: string | null;
  customers: { name: string; code: string } | null;
  creator: { full_name: string } | null;
};

export default async function VisitsPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    trang_thai?: string;
    tiem_nang?: string;
    khach?: string;
    tu?: string;
    den?: string;
  }>;
}) {
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);
  const sp = await searchParams;

  const supabase = await createClient();

  // Query visits
  let query = supabase
    .from("sales_visits")
    .select("*, customers(name, code), creator:profiles!created_by(full_name)")
    .order("visited_at", { ascending: false })
    .limit(500);

  const term = sp.q?.replace(/[,()%*]/g, " ").trim();
  const like = term ? likeTerm(term) : "";
  if (term) {
    query = query.or(
      `code.ilike.%${like}%,summary.ilike.%${like}%,met_name.ilike.%${like}%,department.ilike.%${like}%`
    );
  }
  if (sp.trang_thai) query = query.eq("status", sp.trang_thai);
  if (sp.tiem_nang) query = query.eq("potential", sp.tiem_nang);
  if (sp.khach) query = query.eq("customer_id", sp.khach);
  if (sp.tu) query = query.gte("visited_at", sp.tu);
  if (sp.den) query = query.lte("visited_at", `${sp.den}T23:59:59`);

  const [{ data }, { data: cust }] = await Promise.all([
    query,
    supabase.from("customers").select("id, name, code").order("name").limit(1000),
  ]);

  const rows = (data ?? []) as unknown as VisitRow[];
  const activeFilters = [sp.trang_thai, sp.tiem_nang, sp.khach, sp.tu, sp.den].filter(Boolean).length;
  const header = ["Mã", "Ngày", "Khách hàng", "Khoa", "Người gặp", "Mục đích", "Nội dung", "Tiềm năng", "Bước tiếp theo", "Trạng thái", "Người lập"];
  const table = rows.map((r) => [r.code, fmtDate(r.visited_at), r.customers?.name ?? "", r.department ?? "", r.met_name ?? "", purposeLabel[r.purpose] ?? r.purpose, r.summary, potentialLabel[r.potential] ?? r.potential, [r.next_step, r.next_date && fmtDate(r.next_date)].filter(Boolean).join(" · "), visitStatusLabel[r.status] ?? r.status, r.creator?.full_name ?? ""]);

  return (
    <>
      <PageHeader
        title="Đi viện"
        subtitle={`${rows.length} báo cáo thăm khách hàng${lead ? " của toàn bộ phận" : " do bạn thực hiện"}`}
        actions={<>
          <ListExport title="Báo cáo đi viện" header={header} rows={table} fileName="Bao-cao-di-vien" landscape />
          <Link
            href="/di-vien/moi"
            className="fab"
            aria-label="Tạo báo cáo đi viện mới"
          >
            <Plus className="w-6 h-6 lg:w-4 lg:h-4" />
            <span className="hidden lg:inline">Tạo báo cáo đi viện</span>
          </Link>
        </>}
      />

      <ListToolbar
        search="Tìm mã, nội dung, người gặp..."
        active={activeFilters}
        filters={
          <>
            <div className="space-y-3">
              <label className="block">
                <span className="label">Khách hàng / Viện</span>
                <select name="khach" defaultValue={sp.khach ?? ""} className="input">
                  <option value="">Tất cả khách hàng</option>
                  {cust?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="label">Trạng thái</span>
                  <select name="trang_thai" defaultValue={sp.trang_thai ?? ""} className="input">
                    <option value="">Tất cả</option>
                    <option value="nhap">Bản nháp</option>
                    <option value="hoan_tat">Hoàn tất</option>
                  </select>
                </label>
                <label className="block">
                  <span className="label">Tiềm năng</span>
                  <select name="tiem_nang" defaultValue={sp.tiem_nang ?? ""} className="input">
                    <option value="">Tất cả</option>
                    <option value="cao">Tiềm năng cao</option>
                    <option value="trung_binh">Trung bình</option>
                    <option value="thap">Thấp</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="label">Từ ngày</span>
                  <input type="date" name="tu" defaultValue={sp.tu ?? ""} className="input" />
                </label>
                <label className="block">
                  <span className="label">Đến ngày</span>
                  <input type="date" name="den" defaultValue={sp.den ?? ""} className="input" />
                </label>
              </div>
            </div>
          </>
        }
      />

      <DataTable
        rows={rows}
        href={(r) => `/di-vien/${r.id}`}
        columns={[
          {
            header: "Bệnh viện / Khách hàng",
            cell: (r) => (
              <div>
                <div className="font-semibold text-fg">{r.customers?.name ?? "Khách hàng"}</div>
                <div className="text-xs text-muted font-mono">{r.code}</div>
              </div>
            ),
          },
          {
            header: "Thời gian",
            icon: CalendarDays,
            cell: (r) => <span className="tabular-nums whitespace-nowrap">{fmtDate(r.visited_at)}</span>,
          },
          {
            header: "Người gặp & Khoa",
            icon: UserRound,
            cell: (r) => (
              <span className="text-xs block">
                {r.met_name ? <b>{r.met_name}</b> : "—"}
                {r.department ? ` · ${r.department}` : ""}
              </span>
            ),
          },
          {
            header: "Mục đích",
            cell: (r) => <span className="text-xs text-muted">{purposeLabel[r.purpose] ?? r.purpose}</span>,
          },
          {
            header: "Tiềm năng",
            mobile: "badge",
            cell: (r) => (
              <Pill className={potentialStyle[r.potential] ?? ""}>
                {potentialLabel[r.potential] ?? r.potential}
              </Pill>
            ),
          },
          {
            header: "Trạng thái",
            mobile: "badge",
            cell: (r) => (
              <Pill className={r.status === "hoan_tat" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-soft text-muted border-line"}>
                {visitStatusLabel[r.status] ?? r.status}
              </Pill>
            ),
          },
          ...(lead
            ? [
                {
                  header: "Người lập",
                  mobile: "hide" as const,
                  cell: (r: VisitRow) => <span className="text-xs text-muted">{r.creator?.full_name ?? "—"}</span>,
                },
              ]
            : []),
        ]}
      />
    </>
  );
}
