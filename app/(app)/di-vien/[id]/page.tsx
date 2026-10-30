import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  FileText,
  MapPin,
  Phone,
  Printer,
  Trash2,
  TrendingUp,
  UserRound,
  Wrench,
} from "lucide-react";
import { ActionButton } from "@/components/forms";
import { PageHeader } from "@/components/PageHeader";
import { Card, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { deleteVisit } from "../actions";
import {
  needKindLabel,
  potentialLabel,
  potentialStyle,
  priorityLabel,
  priorityStyle,
  purposeLabel,
  visitStatusLabel,
} from "../labels";
import type { VisitDetail } from "../load";
import { NeedActions } from "./NeedActions";

export default async function VisitDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role);

  const supabase = await createClient();
  const { data } = await supabase
    .from("sales_visits")
    .select("*, customers(name, code, address, phone), creator:profiles!created_by(full_name), needs:sales_visit_needs(*, device:devices(name, model), product:product_services(name, code))")
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const v = data as unknown as VisitDetail & {
    customers: { name: string; code: string; address: string | null; phone: string | null } | null;
    needs: (VisitDetail["needs"][number] & {
      device: { name: string; model: string | null } | null;
      product: { name: string; code: string } | null;
    })[];
  };

  const canEdit = v.status === "nhap" || lead;
  const canDelete = v.status === "nhap" && (v.created_by === profile.id || lead);

  return (
    <div className="max-w-4xl mx-auto space-y-5 pb-16">
      <PageHeader
        title={v.customers?.name ?? "Báo cáo đi viện"}
        subtitle={`Mã: ${v.code} · Ngày đi: ${fmtDate(v.visited_at)} · Người lập: ${v.creator?.full_name ?? "—"}`}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/in/di-vien/${v.id}`}
              target="_blank"
              className="btn-outline text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              <span>In báo cáo</span>
            </Link>

            {canEdit && (
              <Link
                href={`/di-vien/${v.id}/sua`}
                className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5"
              >
                <Edit3 className="w-4 h-4" />
                <span>Sửa</span>
              </Link>
            )}

            {canDelete && (
              <ActionButton
                action={deleteVisit.bind(null, v.id)}
                confirm="Xóa báo cáo đi viện này?"
                done="Đã xóa báo cáo"
                className="btn-outline text-danger hover:bg-danger-soft hover:border-danger/30 text-xs py-2 px-3"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa</span>
              </ActionButton>
            )}
          </div>
        }
      />

      {/* Tóm tắt nhanh trạng thái & tiềm năng */}
      <div className="flex flex-wrap items-center gap-2.5">
        <Pill className={v.status === "hoan_tat" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-soft text-muted border-line"}>
          {visitStatusLabel[v.status] ?? v.status}
        </Pill>
        <Pill className={potentialStyle[v.potential]}>
          {potentialLabel[v.potential] ?? v.potential}
        </Pill>
        <span className="text-xs text-muted">
          Mục đích: <b>{purposeLabel[v.purpose] ?? v.purpose}</b>
        </span>
      </div>

      {/* Thông tin buổi gặp */}
      <Card title="Chi tiết cuộc gặp">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <Building2 className="w-4 h-4 text-muted mt-0.5 shrink-0" />
              <div>
                <span className="text-xs text-muted block">Bệnh viện / Khách hàng</span>
                <span className="font-semibold">{v.customers?.name}</span>
                {v.customers?.address && <span className="block text-xs text-muted">{v.customers.address}</span>}
              </div>
            </div>

            <div className="flex items-start gap-2">
              <UserRound className="w-4 h-4 text-muted mt-0.5 shrink-0" />
              <div>
                <span className="text-xs text-muted block">Người tiếp đón & Khoa phòng</span>
                <span className="font-semibold">
                  {v.met_name || "Chưa ghi tên"} {v.met_title ? `(${v.met_title})` : ""}
                </span>
                {v.department && <span className="block text-xs text-muted">Khoa: {v.department}</span>}
                {v.met_phone && (
                  <a href={`tel:${v.met_phone}`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-0.5">
                    <Phone className="w-3 h-3" />
                    <span>{v.met_phone}</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-muted mt-0.5 shrink-0" />
              <div>
                <span className="text-xs text-muted block">Vị trí Check-in GPS</span>
                {v.checkin_lat && v.checkin_lng ? (
                  <span className="font-mono text-xs">
                    {v.checkin_lat.toFixed(5)}, {v.checkin_lng.toFixed(5)} (±{v.checkin_accuracy ?? 0}m)
                  </span>
                ) : (
                  <span className="text-xs text-muted italic">Không ghi nhận GPS</span>
                )}
              </div>
            </div>

            <div className="flex items-start gap-2">
              <TrendingUp className="w-4 h-4 text-muted mt-0.5 shrink-0" />
              <div>
                <span className="text-xs text-muted block">Ngân sách & Kế hoạch viện</span>
                <span className="font-semibold">
                  {v.budget ? fmtVND(v.budget) : "Chưa rõ ngân sách"}
                </span>
                {v.decision_time && <span className="block text-xs text-muted">Thời điểm quyết định: {v.decision_time}</span>}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-line">
          <span className="text-xs font-semibold text-muted block mb-1">Nội dung trao đổi:</span>
          <p className="whitespace-pre-line text-sm leading-relaxed">{v.summary}</p>
        </div>
      </Card>

      {/* Máy móc & Đối thủ */}
      {(v.equipment_notes || v.competitor) && (
        <Card title="Tình trạng thiết bị & Đối thủ">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            {v.equipment_notes && (
              <div>
                <span className="text-xs font-semibold text-muted block mb-1">Ghi chú máy móc / bảo trì:</span>
                <p className="whitespace-pre-line text-sm bg-soft/50 p-3 rounded-xl border border-line">
                  {v.equipment_notes}
                </p>
              </div>
            )}
            {v.competitor && (
              <div>
                <span className="text-xs font-semibold text-muted block mb-1">Hãng khác / Đối thủ:</span>
                <p className="whitespace-pre-line text-sm bg-soft/50 p-3 rounded-xl border border-line">
                  {v.competitor}
                </p>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Danh sách nhu cầu phát sinh */}
      <Card title={`Nhu cầu ghi nhận (${v.needs?.length ?? 0})`}>
        {!v.needs || v.needs.length === 0 ? (
          <p className="text-xs text-muted py-2">Không có nhu cầu phát sinh nào được ghi nhận.</p>
        ) : (
          <div className="space-y-3">
            {v.needs.map((n) => (
              <div key={n.id} className="p-3.5 rounded-xl border border-line bg-surface space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Pill className={priorityStyle[n.priority] ?? ""}>
                      {priorityLabel[n.priority] ?? n.priority}
                    </Pill>
                    <span className="font-semibold text-sm">
                      {needKindLabel[n.kind] ?? n.kind}
                    </span>
                    {n.quantity > 1 && (
                      <span className="text-xs text-muted">(SL: {n.quantity})</span>
                    )}
                  </div>
                </div>

                {n.description && (
                  <p className="text-sm text-fg leading-relaxed">{n.description}</p>
                )}

                {(n.device || n.product) && (
                  <div className="flex flex-wrap gap-2 text-xs text-muted">
                    {n.device && <span>Thiết bị: <b>{n.device.name}</b></span>}
                    {n.product && <span>Sản phẩm: <b>{n.product.name} ({n.product.code})</b></span>}
                  </div>
                )}

                {/* Các nút chuyển đổi */}
                <NeedActions
                  needId={n.id}
                  customerId={v.customer_id}
                  convertedOpportunityId={n.converted_opportunity_id ?? null}
                  convertedTicketId={n.converted_ticket_id ?? null}
                />
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Kế hoạch tiếp theo */}
      {(v.next_step || v.next_date) && (
        <Card title="Việc cần làm tiếp theo">
          <div className="space-y-1.5 text-sm">
            {v.next_step && <p className="font-medium text-fg">{v.next_step}</p>}
            {v.next_date && (
              <p className="text-xs text-muted flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-primary" />
                <span>Hẹn ngày: <b>{fmtDate(v.next_date)}</b> (Hệ thống tự động nhắc việc)</span>
              </p>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

