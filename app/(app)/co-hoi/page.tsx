import { likeTerm } from "@/lib/search";
import { redirect } from "next/navigation";
import { Building2, CalendarDays, Plus, UserRound } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { saveOpportunity } from "./actions";
import { needLabel, stageLabel, stageStyle } from "./labels";
import { OppFields, type Opp } from "./OppFields";

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<{ q?: string; trang_thai?: string; nhu_cau?: string }> }) {
  const { q, trang_thai, nhu_cau } = await searchParams;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);
  const supabase = await createClient();
  // RLS: NVKD chỉ thấy cơ hội mình phụ trách/tạo
  let query = supabase.from("sales_opportunities").select("*, customers(name), owner:profiles!owner_id(full_name)").order("updated_at", { ascending: false }).limit(500);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  const like = term ? likeTerm(term) : "";
  if (term) query = query.or(`name.ilike.%${like}%,code.ilike.%${like}%`);
  if (trang_thai && trang_thai in stageLabel) query = query.eq("stage", trang_thai);
  if (nhu_cau && nhu_cau in needLabel) query = query.eq("need", nhu_cau);
  const [{ data }, { data: cust }, { data: owners }] = await Promise.all([
    query,
    supabase.from("customers").select("id, name").order("name").limit(2000),
    lead ? supabase.from("profiles").select("id, full_name").in("role", ["admin", "sales_manager", "sales"]).eq("active", true).order("full_name") : Promise.resolve({ data: null }),
  ]);
  const rows = (data ?? []) as unknown as Opp[];
  const ownerOpts = owners?.map((p) => ({ id: p.id, name: p.full_name }));
  const open = rows.filter((r) => r.stage !== "thang" && r.stage !== "thua");
  const header = ["Mã", "Tên cơ hội", "Trạng thái", "Khách hàng", "Người phụ trách", "Nhu cầu", "Giá trị dự kiến (VNĐ)", "Dự kiến chốt"];
  const table = rows.map((r) => [r.code, r.name, stageLabel[r.stage] ?? r.stage, r.customers?.name ?? "", r.owner?.full_name ?? "", needLabel[r.need] ?? r.need, Math.round(Number(r.expected_value)), r.expected_close ? fmtDate(r.expected_close) : ""]);

  return (
    <>
      <PageHeader
        title="Cơ hội kinh doanh"
        subtitle={`${rows.length} cơ hội · ${fmtVND(open.reduce((s, r) => s + Number(r.expected_value), 0))} đang theo đuổi`}
        actions={<>
          <ListExport title="Danh sách cơ hội kinh doanh" header={header} rows={table} fileName="Co-hoi-kinh-doanh" />
          <Modal title="Thêm cơ hội" triggerClassName="fab" label="Thêm cơ hội" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm cơ hội</span></>}>
            <ActionForm action={saveOpportunity.bind(null, null)} submit="Thêm cơ hội" done="Đã thêm cơ hội"><OppFields customers={cust ?? []} owners={ownerOpts} /></ActionForm>
          </Modal>
        </>}
      />
      <ListToolbar
        search="Tìm tên hoặc mã cơ hội…"
        active={[trang_thai, nhu_cau].filter(Boolean).length}
        filters={<>
          <label className="block"><span className="label">Trạng thái</span>
            <select name="trang_thai" defaultValue={trang_thai ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(stageLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
          <label className="block"><span className="label">Nhu cầu</span>
            <select name="nhu_cau" defaultValue={nhu_cau ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(needLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
        </>}
      />
      <DataTable
        rows={rows}
        href={(r) => `/co-hoi/${r.id}`}
        empty={term || trang_thai || nhu_cau ? "Không có cơ hội phù hợp" : "Chưa có cơ hội. Bấm “Thêm cơ hội” để bắt đầu."}
        columns={[
          { header: "Mã", className: "whitespace-nowrap", cell: (r) => <span className="font-mono text-[13px] text-primary">{r.code}</span> },
          { header: "Tên cơ hội", className: "min-w-[200px]", cell: (r) => <span className="font-semibold">{r.name}</span> },
          { header: "Trạng thái", mobile: "badge", cell: (r) => <Pill className={stageStyle[r.stage]}>{stageLabel[r.stage] ?? r.stage}</Pill> },
          { header: "Khách hàng", icon: Building2, cell: (r) => r.customers?.name },
          { header: "Người phụ trách", icon: UserRound, cell: (r) => r.owner?.full_name ?? <span className="text-subtle">Chưa có</span> },
          { header: "Nhu cầu", mobile: "badge", cell: (r) => <Pill className="bg-primary-soft text-primary-strong border-primary-line">{needLabel[r.need] ?? r.need}</Pill> },
          { header: "Giá trị dự kiến", className: "text-right whitespace-nowrap", cell: (r) => <b className="tabular-nums">{fmtVND(r.expected_value)}</b> },
          { header: "Dự kiến chốt", icon: CalendarDays, className: "whitespace-nowrap", cell: (r) => (r.expected_close ? fmtDate(r.expected_close) : <span className="text-subtle">Chưa đặt</span>) },
        ]}
      />
    </>
  );
}
