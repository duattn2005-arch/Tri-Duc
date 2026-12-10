import Link from "@/components/Link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Building2, ClipboardList, Cpu, FilePlus2, FileText, MapPinned, MessageSquarePlus, Pencil, Plus, Trash2 } from "lucide-react";
import { ActionButton, ActionForm, Modal } from "@/components/forms";
import { Card, Empty, Pill, StatusBadge } from "@/components/ui";
import { canSell, getProfile } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { activityKindLabel, customerKindLabel, fmtVND, quoteStatusLabel, quoteStatusStyle, type CustomerKind, type QuoteStatus } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import type { TicketStatus } from "@/lib/types";
import { addActivity, deleteActivity, saveCustomer } from "../actions";
import { CustomerFields, type CustomerRow } from "../CustomerFields";
import { potentialStyle, potentialLabel, purposeLabel, visitStatusLabel } from "../../di-vien/labels";

const Info = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="text-sm font-medium mt-0.5">{v || <span className="text-subtle font-normal">Chưa có</span>}</dd></div>
);

type VisitSummary = {
  id: string;
  code: string;
  visited_at: string;
  purpose: string;
  summary: string;
  status: "nhap" | "hoan_tat";
  potential: "thap" | "trung_binh" | "cao";
};

export default async function CustomerDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const supabase = await createClient();
  const [{ data: c }, { data: acts }, { data: quotes }, { data: devices }, { data: tickets }, { data: visits }] = await Promise.all([
    supabase.from("customers").select("*").eq("id", id).maybeSingle(),
    supabase.from("sales_activities").select("id, kind, content, at, created_by, author:profiles!created_by(full_name)").eq("customer_id", id).order("at", { ascending: false }).limit(100),
    supabase.from("quotations").select("id, code, subject, status, total, issue_date").eq("customer_id", id).order("issue_date", { ascending: false }).limit(100),
    supabase.from("devices").select("id, code, name, model, location").eq("customer_id", id).order("name").limit(200),
    supabase.rpc("customer_tickets", { p_customer: id }),
    supabase.from("sales_visits").select("id, code, visited_at, purpose, summary, status, potential").eq("customer_id", id).order("visited_at", { ascending: false }).limit(20),
  ]);
  if (!c) notFound();
  const cust = c as CustomerRow;
  type Act = { id: string; kind: string; content: string; at: string; created_by: string | null; author: { full_name: string } | null };
  const now = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16);
  const visitList = (visits ?? []) as unknown as VisitSummary[];

  return (
    <div className="animate-page-in">
      <Link href="/khach-hang" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-primary mb-3"><ArrowLeft className="w-4 h-4" />Khách hàng</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-12 h-12 rounded-2xl bg-primary-soft text-primary flex items-center justify-center shrink-0"><Building2 className="w-6 h-6" /></span>
          <div className="min-w-0">
            <h1 className="text-xl lg:text-2xl font-bold leading-tight">{cust.name}</h1>
            <p className="flex flex-wrap items-center gap-2 mt-1 text-sm text-muted"><span className="font-mono">{cust.code}</span><Pill className="bg-primary-soft text-primary-strong border-primary-line">{customerKindLabel[cust.kind as CustomerKind] ?? cust.kind}</Pill></p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Modal title="Sửa khách hàng" triggerClassName="btn-outline" trigger={<><Pencil className="w-4 h-4" />Sửa</>}>
            <ActionForm action={saveCustomer.bind(null, cust.id)}><CustomerFields c={cust} /></ActionForm>
          </Modal>
          <Link href={`/di-vien/moi?khach=${cust.id}`} className="btn-outline text-primary border-primary/30 hover:bg-primary-soft"><MapPinned className="w-4 h-4" />Đi viện</Link>
          <Link href={`/bao-gia/moi?khach=${cust.id}`} className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập báo giá</Link>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 flex flex-col gap-4 min-w-0">
          <Card title="Thông tin">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              <Info k="Mã số thuế" v={cust.tax_code} />
              <Info k="Người liên hệ" v={cust.contact_name} />
              <Info k="Điện thoại" v={cust.phone && <a href={`tel:${cust.phone.replace(/[^\d+]/g, "")}`} className="text-primary">{cust.phone}</a>} />
              <Info k="Email" v={cust.email && <a href={`mailto:${cust.email}`} className="text-primary break-all">{cust.email}</a>} />
              <div className="sm:col-span-2"><Info k="Địa chỉ" v={cust.address} /></div>
              <div className="sm:col-span-2"><Info k="Địa chỉ xuất hóa đơn" v={cust.billing_address} /></div>
              <div className="sm:col-span-2"><Info k="Thông tin giao hàng" v={cust.shipping_address} /></div>
              {cust.note && <div className="sm:col-span-2"><Info k="Ghi chú" v={<span className="whitespace-pre-line">{cust.note}</span>} /></div>}
            </dl>
          </Card>

          <Card
            title="Các lần đi viện (Báo cáo thăm)"
            icon={MapPinned}
            action={<Link href={`/di-vien/moi?khach=${cust.id}`} className="text-[13px] font-semibold text-primary hover:underline flex items-center gap-1"><Plus className="w-3.5 h-3.5" />Đi viện</Link>}
          >
            {!visitList.length ? (
              <Empty bare icon={MapPinned}>Chưa có lần đi viện nào cho khách hàng này</Empty>
            ) : (
              <ul className="divide-y divide-line -my-1">
                {visitList.map((v) => (
                  <li key={v.id}>
                    <Link href={`/di-vien/${v.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 group">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-primary">{v.code}</span>
                          <span className="text-xs text-muted">{fmtDate(v.visited_at)}</span>
                          <Pill className={potentialStyle[v.potential] ?? ""}>{potentialLabel[v.potential] ?? v.potential}</Pill>
                        </div>
                        <p className="text-sm font-medium text-fg group-hover:text-primary truncate mt-0.5">{v.summary}</p>
                      </div>
                      <Pill className={v.status === "hoan_tat" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-soft text-muted border-line"}>
                        {visitStatusLabel[v.status] ?? v.status}
                      </Pill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Báo giá" icon={FileText} action={<Link href={`/bao-gia?khach=${cust.id}`} className="text-[13px] font-semibold text-primary hover:underline">Xem tất cả</Link>}>
            {!quotes?.length ? <Empty bare icon={FileText}>Chưa có báo giá cho khách hàng này</Empty> : (
              <ul className="divide-y divide-line -my-1">
                {quotes.map((x) => (
                  <li key={x.id}>
                    <Link href={`/bao-gia/${x.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 group sm:grid sm:grid-cols-[9.5rem_minmax(0,1fr)_8.5rem_9.5rem]">
                      <span className="font-mono text-[13px] font-semibold text-primary whitespace-nowrap">{x.code}</span>
                      <span className="flex-1 min-w-0 text-sm group-hover:text-primary">{x.subject}<span className="block text-xs text-muted">{fmtDate(x.issue_date)}</span></span>
                      <span className="text-sm font-semibold tabular-nums sm:text-right">{fmtVND(x.total)}</span>
                      <span className="sm:justify-self-start"><Pill className={quoteStatusStyle[x.status as QuoteStatus]}>{quoteStatusLabel[x.status as QuoteStatus]}</Pill></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <div className="grid md:grid-cols-2 gap-4">
            <Card title="Thiết bị" icon={Cpu}>
              {!devices?.length ? <Empty bare icon={Cpu}>Chưa có thiết bị</Empty> : (
                <ul className="divide-y divide-line -my-1">{devices.map((d) => <li key={d.id} className="py-2 text-sm"><span className="font-medium">{d.name}</span><span className="block text-xs text-muted">{[d.code, d.model, d.location].filter(Boolean).join(" · ")}</span></li>)}</ul>
              )}
            </Card>
            <Card title="Phiếu sửa chữa" icon={ClipboardList}>
              {!tickets?.length ? <Empty bare icon={ClipboardList}>Chưa có phiếu sửa chữa</Empty> : (
                <ul className="divide-y divide-line -my-1">{(tickets as { id: string; code: string; title: string; status: TicketStatus; created_at: string }[]).map((t) => (
                  <li key={t.id} className="py-2 text-sm flex items-start gap-2"><span className="flex-1 min-w-0"><span className="font-medium">{t.title}</span><span className="block text-xs text-muted">{t.code} · {fmtDate(t.created_at)}</span></span><StatusBadge s={t.status} /></li>
                ))}</ul>
              )}
            </Card>
          </div>
        </div>
        <div className="lg:col-span-5 min-w-0">
          <Card title="Lịch sử liên hệ" icon={MessageSquarePlus}>
            <ActionForm action={addActivity.bind(null, cust.id)} submit="Ghi lại" done="Đã ghi lịch sử liên hệ" resetOnSuccess className="space-y-2.5 mb-4">
              <div className="grid grid-cols-2 gap-2">
                <select name="kind" defaultValue="goi_dien" className="input" aria-label="Hình thức">
                  {Object.entries(activityKindLabel).filter(([k]) => k !== "cap_nhat").map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input type="datetime-local" name="at" defaultValue={now} className="input" aria-label="Thời gian" />
              </div>
              <textarea name="content" rows={2} required placeholder="Nội dung trao đổi, nhu cầu, hẹn lần sau…" className="input" aria-label="Nội dung" />
            </ActionForm>
            {!acts?.length ? <Empty bare>Chưa có lịch sử liên hệ</Empty> : (
              <ol className="space-y-3">
                {(acts as unknown as Act[]).map((a) => (
                  <li key={a.id} className="flex gap-3 text-sm">
                    <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="whitespace-pre-line"><b className="font-semibold">{activityKindLabel[a.kind] ?? a.kind}:</b> {a.content}</p>
                      <p className="text-xs text-muted">{[a.author?.full_name, fmtDateTime(a.at)].filter(Boolean).join(" · ")}</p>
                    </div>
                    {(a.created_by === profile.id || profile.role !== "sales") && (
                      <ActionButton action={deleteActivity.bind(null, a.id, cust.id)} confirm="Xóa ghi chú này?" done="Đã xóa" className="w-8 h-8 rounded-lg flex items-center justify-center text-subtle hover:text-danger hover:bg-danger-soft shrink-0" aria-label="Xóa ghi chú"><Trash2 className="w-4 h-4" /></ActionButton>
                    )}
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
