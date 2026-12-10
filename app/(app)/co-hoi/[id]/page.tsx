import Link from "@/components/Link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FilePlus2, FileText, History, Pencil, RefreshCw } from "lucide-react";
import { ActionForm, Modal } from "@/components/forms";
import { Card, Empty, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { activityKindLabel, fmtVND, quoteStatusLabel, quoteStatusStyle, type QuoteStatus } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { addOppNote, saveOpportunity, setStage } from "../actions";
import { needLabel, stageLabel, stageStyle } from "../labels";
import { OppFields, type Opp } from "../OppFields";

const Info = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="text-sm font-medium mt-0.5">{v || <span className="text-subtle font-normal">Chưa có</span>}</dd></div>
);

export default async function OpportunityDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);
  const supabase = await createClient();
  const [{ data }, { data: acts }, { data: quotes }, { data: cust }, { data: owners }] = await Promise.all([
    supabase.from("sales_opportunities").select("*, customers(name), owner:profiles!owner_id(full_name)").eq("id", id).maybeSingle(),
    supabase.from("sales_activities").select("id, kind, content, at, author:profiles!created_by(full_name)").eq("opportunity_id", id).order("at", { ascending: false }).limit(200),
    supabase.from("quotations").select("id, code, subject, status, total, issue_date").eq("opportunity_id", id).order("issue_date", { ascending: false }),
    supabase.from("customers").select("id, name").order("name").limit(2000),
    lead ? supabase.from("profiles").select("id, full_name").in("role", ["admin", "sales_manager", "sales"]).eq("active", true).order("full_name") : Promise.resolve({ data: null }),
  ]);
  if (!data) notFound(); // RLS: không phải cơ hội của mình thì như không tồn tại
  const o = data as unknown as Opp;
  type Act = { id: string; kind: string; content: string; at: string; author: { full_name: string } | null };

  return (
    <div className="animate-page-in">
      <Link href="/co-hoi" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-primary mb-3"><ArrowLeft className="w-4 h-4" />Cơ hội kinh doanh</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold text-primary">{o.code}</span><Pill className={stageStyle[o.stage]}>{stageLabel[o.stage] ?? o.stage}</Pill></p>
          <h1 className="text-xl lg:text-2xl font-bold leading-tight mt-1">{o.name}</h1>
          <p className="text-sm text-muted mt-0.5"><Link href={`/khach-hang/${o.customer_id}`} className="text-primary hover:underline">{o.customers?.name}</Link> · {fmtVND(o.expected_value)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Modal title="Sửa cơ hội" triggerClassName="btn-outline" trigger={<><Pencil className="w-4 h-4" />Sửa</>}>
            <ActionForm action={saveOpportunity.bind(null, o.id)}><OppFields o={o} customers={cust ?? []} owners={owners?.map((p) => ({ id: p.id, name: p.full_name }))} /></ActionForm>
          </Modal>
          <Modal title="Đổi trạng thái" triggerClassName="btn-outline" trigger={<><RefreshCw className="w-4 h-4" />Đổi trạng thái</>}>
            <ActionForm action={setStage.bind(null, o.id)} submit="Cập nhật" done="Đã đổi trạng thái">
              <label className="block"><span className="label">Trạng thái mới</span>
                <select name="stage" defaultValue={o.stage} className="input">{Object.entries(stageLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <label className="block"><span className="label">Ghi chú</span><textarea name="note" rows={2} className="input" /></label>
            </ActionForm>
          </Modal>
          <Link href={`/bao-gia/moi?khach=${o.customer_id}&co_hoi=${o.id}`} className="btn-primary"><FilePlus2 className="w-4 h-4" />Chuyển thành báo giá</Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
          <Card title="Thông tin">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              <Info k="Khách hàng" v={o.customers?.name} />
              <Info k="Người phụ trách" v={o.owner?.full_name} />
              <Info k="Nhu cầu" v={needLabel[o.need] ?? o.need} />
              <Info k="Giá trị dự kiến" v={fmtVND(o.expected_value)} />
              <Info k="Ngày dự kiến chốt" v={o.expected_close && fmtDate(o.expected_close)} />
              {o.note && <div className="sm:col-span-2"><Info k="Ghi chú" v={<span className="whitespace-pre-line font-normal">{o.note}</span>} /></div>}
            </dl>
          </Card>
          <Card title="Báo giá của cơ hội" icon={FileText}>
            {!quotes?.length ? <Empty bare icon={FileText}>Chưa có báo giá gắn với cơ hội này</Empty> : (
              <ul className="divide-y divide-line -my-1">
                {quotes.map((x) => (
                  <li key={x.id}><Link href={`/bao-gia/${x.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 group sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)_8.5rem_9.5rem]">
                    <span className="font-mono text-[13px] font-semibold text-primary whitespace-nowrap">{x.code}</span>
                    <span className="flex-1 min-w-0 text-sm group-hover:text-primary">{x.subject}<span className="block text-xs text-muted">{fmtDate(x.issue_date)}</span></span>
                    <span className="text-sm font-semibold tabular-nums sm:text-right">{fmtVND(x.total)}</span>
                    <span className="sm:justify-self-start"><Pill className={quoteStatusStyle[x.status as QuoteStatus]}>{quoteStatusLabel[x.status as QuoteStatus]}</Pill></span>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="lg:col-span-5 min-w-0">
          <Card title="Lịch sử cập nhật" icon={History}>
            <ActionForm action={addOppNote.bind(null, o.id)} submit="Ghi lại" done="Đã ghi" resetOnSuccess className="space-y-2.5 mb-4">
              <select name="kind" defaultValue="ghi_chu" className="input" aria-label="Hình thức">
                {Object.entries(activityKindLabel).filter(([k]) => k !== "cap_nhat").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <textarea name="content" rows={2} required placeholder="Trao đổi với khách, bước tiếp theo…" className="input" aria-label="Nội dung" />
            </ActionForm>
            {!acts?.length ? <Empty bare>Chưa có cập nhật</Empty> : (
              <ol className="space-y-3">
                {(acts as unknown as Act[]).map((a) => (
                  <li key={a.id} className="flex gap-3 text-sm">
                    <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${a.kind === "cap_nhat" ? "bg-violet-500" : "bg-primary"}`} />
                    <div className="min-w-0"><p className="whitespace-pre-line"><b className="font-semibold">{activityKindLabel[a.kind] ?? a.kind}:</b> {a.content}</p><p className="text-xs text-muted">{[a.author?.full_name, fmtDateTime(a.at)].filter(Boolean).join(" · ")}</p></div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
