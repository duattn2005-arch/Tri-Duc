import Link from "@/components/Link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Ban, CheckCircle2, History, Pencil, Printer, Send, ThumbsDown, ThumbsUp, XCircle } from "lucide-react";
import { ActionButton, ActionForm, Modal } from "@/components/forms";
import { Card, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { fmtVND, lineCalc, quoteActionLabel, quoteStatusLabel, quoteStatusStyle, vndInWords, type QuoteStatus } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { quoteAction } from "../actions";
import { CopyButtons } from "../CopyButtons";

type Item = { id: string; position: number; code: string | null; name: string; description: string | null; unit: string; quantity: number; unit_price: number; discount_pct: number; vat_rate: number | null; amount: number; discount: number; tax: number };
type Q = {
  id: string; code: string; root_id: string | null; version: number; status: QuoteStatus; subject: string; issue_date: string; valid_until: string | null;
  contact_name: string | null; address: string | null; phone: string | null; email: string | null; created_by: string | null; owner_id: string | null;
  price_terms: string | null; delivery_terms: string | null; delivery_place: string | null; warranty_terms: string | null; payment_terms: string | null; validity_terms: string | null; note: string | null;
  subtotal: number; discount_total: number; tax_total: number; total: number; approved_at: string | null; sent_at: string | null;
  customers: { id: string; name: string; code: string } | null; devices: { name: string; code: string } | null;
  creator: { full_name: string } | null; approver: { full_name: string } | null; quotation_items: Item[];
};

const Info = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="min-w-0"><dt className="text-xs text-muted">{k}</dt><dd className="text-sm font-medium mt-0.5">{v || <span className="text-subtle font-normal">Chưa có</span>}</dd></div>
);

export default async function QuoteDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);
  const supabase = await createClient();
  const { data } = await supabase.from("quotations")
    .select("*, customers(id, name, code), devices(name, code), creator:profiles!created_by(full_name), approver:profiles!approved_by(full_name), quotation_items(*)")
    .eq("id", id).maybeSingle();
  if (!data) notFound();
  const q = data as unknown as Q;
  const root = q.root_id ?? q.id;
  const [{ data: hist }, { data: versions }, { data: audit }] = await Promise.all([
    supabase.from("quotation_approval_history").select("id, action, from_status, to_status, note, at, actor:profiles!actor_id(full_name)").eq("quotation_id", id).order("at", { ascending: false }),
    supabase.from("quotations").select("id, code, version, status, total, issue_date").or(`id.eq.${root},root_id.eq.${root}`).order("version"),
    lead ? supabase.from("audit_logs").select("id, action, at, actor_id").eq("table_name", "quotations").eq("row_id", id).order("at", { ascending: false }).limit(20) : Promise.resolve({ data: null }),
  ]);
  const items = [...q.quotation_items].sort((a, b) => a.position - b.position);
  const mine = q.created_by === profile.id || q.owner_id === profile.id;
  const editable = (q.status === "draft" || q.status === "rejected") && (mine || lead);
  const canApprove = lead && q.status === "pending" && (q.created_by !== profile.id || profile.role === "admin");
  const act = (a: string) => quoteAction.bind(null, q.id, a);
  type H = { id: string; action: string; note: string | null; at: string; actor: { full_name: string } | null };

  return (
    <div className="animate-page-in">
      <Link href="/bao-gia" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-primary mb-3"><ArrowLeft className="w-4 h-4" />Báo giá</Link>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold text-primary">{q.code}</span><Pill className={quoteStatusStyle[q.status]}>{quoteStatusLabel[q.status]}</Pill>{q.version > 1 && <span className="text-xs text-muted">Phiên bản {q.version}</span>}</p>
          <h1 className="text-xl lg:text-2xl font-bold leading-tight mt-1">{q.subject}</h1>
          <p className="text-sm text-muted mt-0.5">{q.customers?.name} · {fmtDate(q.issue_date)} · Người lập: {q.creator?.full_name ?? "—"}</p>
        </div>
        <a href={`/in/bao-gia/${q.id}`} target="_blank" className="btn-primary"><Printer className="w-4 h-4" />In / Xuất PDF</a>
      </div>

      {/* Thao tác theo trạng thái + quyền (database kiểm lại ở quotation_action) */}
      <div className="card p-3 mb-4 flex flex-wrap gap-2">
        {editable && <Link href={`/bao-gia/${q.id}/sua`} className="btn-outline"><Pencil className="w-4 h-4" />Sửa</Link>}
        {editable && <ActionButton action={act("submit")} className="btn-primary" done="Đã gửi duyệt"><Send className="w-4 h-4" />Gửi duyệt</ActionButton>}
        {canApprove && <ActionButton action={act("approve")} confirm="Duyệt báo giá này?" className="btn-primary" done="Đã duyệt báo giá"><CheckCircle2 className="w-4 h-4" />Duyệt</ActionButton>}
        {canApprove && (
          <Modal title="Từ chối duyệt" triggerClassName="btn-outline hover:text-danger" trigger={<><XCircle className="w-4 h-4" />Từ chối</>}>
            <ActionForm action={act("reject")} submit="Từ chối" done="Đã từ chối báo giá">
              <label className="block"><span className="label">Lý do (gửi cho người lập) *</span><textarea name="note" required rows={3} className="input" /></label>
            </ActionForm>
          </Modal>
        )}
        {q.status === "pending" && !canApprove && <p className="text-sm text-muted self-center">Đang chờ trưởng bộ phận kinh doanh duyệt.</p>}
        {q.status === "approved" && <ActionButton action={act("send")} confirm="Xác nhận đã gửi báo giá này cho khách hàng?" className="btn-primary" done="Đã đánh dấu đã gửi khách"><Send className="w-4 h-4" />Đánh dấu đã gửi khách</ActionButton>}
        {q.status === "sent" && <ActionButton action={act("accept")} confirm="Khách hàng đã chấp nhận báo giá?" className="btn-primary" done="Đã ghi nhận khách chấp nhận"><ThumbsUp className="w-4 h-4" />Khách chấp nhận</ActionButton>}
        {q.status === "sent" && <ActionButton action={act("decline")} confirm="Khách hàng từ chối báo giá?" className="btn-outline" done="Đã ghi nhận khách từ chối"><ThumbsDown className="w-4 h-4" />Khách từ chối</ActionButton>}
        <CopyButtons id={q.id} canVersion={!editable} canDelete={q.status === "draft" && (q.created_by === profile.id || lead)} />
        {!["accepted", "declined", "cancelled"].includes(q.status) && (mine || lead) && <ActionButton action={act("cancel")} confirm="Hủy báo giá này?" className="btn-outline hover:text-danger" done="Đã hủy báo giá"><Ban className="w-4 h-4" />Hủy</ActionButton>}
      </div>

      <div className="grid lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
          <Card title="Thông tin">
            <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3">
              <Info k="Khách hàng" v={q.customers && <Link href={`/khach-hang/${q.customers.id}`} className="text-primary hover:underline">{q.customers.name}</Link>} />
              <Info k="Người liên hệ" v={q.contact_name} />
              <Info k="Điện thoại" v={q.phone} />
              <Info k="Email" v={q.email} />
              <Info k="Ngày lập" v={fmtDate(q.issue_date)} />
              <Info k="Hết hiệu lực" v={q.valid_until && fmtDate(q.valid_until)} />
              <div className="sm:col-span-2"><Info k="Địa chỉ" v={q.address} /></div>
              <Info k="Thiết bị liên quan" v={q.devices && `${q.devices.name} (${q.devices.code})`} />
              {q.approver && <Info k="Người duyệt" v={`${q.approver.full_name} · ${fmtDateTime(q.approved_at)}`} />}
            </dl>
          </Card>
          <Card title="Hàng hóa, vật tư và dịch vụ">
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-sm min-w-[560px]">
                <thead><tr className="text-left text-xs text-muted bg-soft/70"><th className="px-2 py-2 w-8">STT</th><th className="px-2 py-2">Tên, mô tả</th><th className="px-2 py-2">ĐVT</th><th className="px-2 py-2 text-right">SL</th><th className="px-2 py-2 text-right">Đơn giá</th><th className="px-2 py-2 text-right">Thành tiền<span className="block font-normal">(trước VAT)</span></th></tr></thead>
                <tbody>
                  {items.map((it, i) => {
                    const c = lineCalc(Number(it.quantity), Number(it.unit_price), Number(it.discount_pct), it.vat_rate == null ? null : Number(it.vat_rate));
                    return (
                      <tr key={it.id} className="border-b border-line last:border-0 align-top">
                        <td className="px-2 py-2.5 tabular-nums text-muted">{String(i + 1).padStart(2, "0")}</td>
                        <td className="px-2 py-2.5"><b className="font-semibold">{it.name}</b>{it.code && <span className="ml-1.5 font-mono text-xs text-muted">{it.code}</span>}{it.description && <span className="block text-xs text-muted whitespace-pre-line mt-0.5">{it.description}</span>}
                          {(Number(it.discount_pct) > 0 || it.vat_rate != null) && <span className="block text-xs text-subtle mt-0.5">{Number(it.discount_pct) > 0 && `CK ${Number(it.discount_pct)}% `}{it.vat_rate != null && `VAT ${Number(it.vat_rate)}%`}</span>}</td>
                        <td className="px-2 py-2.5">{it.unit}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums">{Number(it.quantity).toLocaleString("vi-VN")}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap">{fmtVND(it.unit_price)}</td>
                        <td className="px-2 py-2.5 text-right tabular-nums whitespace-nowrap font-semibold">{fmtVND(c.amount - c.discount)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto max-w-sm mt-3 space-y-1 text-sm">
              <div className="flex justify-between"><dt className="text-muted">Tạm tính</dt><dd className="tabular-nums">{fmtVND(q.subtotal)}</dd></div>
              {Number(q.discount_total) > 0 && <div className="flex justify-between"><dt className="text-muted">Tổng chiết khấu</dt><dd className="tabular-nums">−{fmtVND(q.discount_total)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Tổng thuế VAT</dt><dd className="tabular-nums">{fmtVND(q.tax_total)}</dd></div>
              <div className="flex justify-between pt-1.5 border-t border-line text-base font-bold"><dt>Tổng thanh toán</dt><dd className="tabular-nums text-primary">{fmtVND(q.total)}</dd></div>
              <p className="text-[13px] italic text-muted text-right">Bằng chữ: {vndInWords(Number(q.total))}</p>
            </dl>
          </Card>
          <Card title="Điều khoản">
            <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
              {([["Giá cả", q.price_terms], ["Thời gian giao hàng", q.delivery_terms], ["Địa điểm giao hàng", q.delivery_place], ["Bảo hành", q.warranty_terms], ["Thanh toán", q.payment_terms], ["Hiệu lực", q.validity_terms], ["Ghi chú", q.note]] as const)
                .filter(([, v]) => v).map(([k, v]) => <Info key={k} k={k} v={<span className="whitespace-pre-line font-normal">{v}</span>} />)}
            </dl>
          </Card>
        </div>
        <div className="lg:col-span-4 flex flex-col gap-4 min-w-0">
          {(versions?.length ?? 0) > 1 && (
            <Card title="Các phiên bản">
              <ul className="divide-y divide-line -my-1">
                {versions!.map((v) => (
                  <li key={v.id}><Link href={`/bao-gia/${v.id}`} className={`flex items-center gap-2 py-2 text-sm ${v.id === q.id ? "font-semibold" : "hover:text-primary"}`}>
                    <span className="font-mono text-[13px] flex-1">{v.code}</span><span className="tabular-nums">{fmtVND(v.total)}</span><Pill className={quoteStatusStyle[v.status as QuoteStatus]}>{quoteStatusLabel[v.status as QuoteStatus]}</Pill>
                  </Link></li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Lịch sử duyệt" icon={History}>
            <ol className="space-y-3">
              {((hist ?? []) as unknown as H[]).map((h) => (
                <li key={h.id} className="flex gap-3 text-sm">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />
                  <div><p className="font-medium">{quoteActionLabel[h.action] ?? h.action}{h.note && <span className="font-normal text-muted">: {h.note}</span>}</p><p className="text-xs text-muted">{[h.actor?.full_name, fmtDateTime(h.at)].filter(Boolean).join(" · ")}</p></div>
                </li>
              ))}
            </ol>
          </Card>
          {audit && audit.length > 0 && (
            <Card title="Nhật ký thay đổi">
              <p className="text-xs text-muted mb-2">{audit.length} lần ghi nhận (thêm/sửa dữ liệu báo giá), mới nhất {fmtDateTime(audit[0].at)}.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
