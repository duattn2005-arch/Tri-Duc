import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Printer, ScanLine, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, Field, Modal } from "@/components/forms";
import { PhotoUpload } from "@/components/PhotoUpload";
import { SignaturePad } from "@/components/SignaturePad";
import { Pill, PriorityBadge, StatusBadge } from "@/components/ui";
import { requireTech, isStaff } from "@/lib/auth";
import { fmtDateTime } from "@/lib/format";
import { getOptions } from "@/lib/options";
import { createClient } from "@/lib/supabase/server";
import { statusLabel, techStatuses, ticketSelect, type Ticket, type TicketStatus } from "@/lib/types";
import { addPart, changeStatus, deletePart, deletePhoto, deleteTicket, updateTicket } from "../actions";
import { TicketFields } from "../TicketFields";
import { EditTicketForm, PartForm, StatusForm } from "../OfflineForms";

export default async function TicketDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireTech();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const { data } = await supabase.from("tickets").select(ticketSelect).eq("id", id).maybeSingle();
  if (!data) notFound();
  const t = data as Ticket;

  const [{ data: photos }, { data: parts }, { data: logs }, o] = await Promise.all([
    supabase.from("ticket_photos").select("id, path, created_by").eq("ticket_id", id).order("created_at"),
    supabase.from("ticket_parts").select("id, name, quantity, note, created_by").eq("ticket_id", id).order("created_at"),
    supabase.from("scan_logs").select("id, action, allowed, reason, created_at, lat, lng, technician:profiles!technician_id(full_name)").eq("ticket_id", id).order("created_at", { ascending: false }),
    staff ? getOptions() : null,
  ]);
  const sigs = [
    { kind: "customer" as const, title: "Đại diện khách hàng", path: t.signature_path, name: t.signed_by, at: t.signed_at, canSign: true, who: "" },
    { kind: "technician" as const, title: "Kỹ thuật viên", path: t.tech_signature_path, name: t.technician?.full_name, at: t.tech_signed_at, canSign: !!t.technician_id && t.technician_id === profile.id, who: "Kỹ thuật viên được giao tự ký trên tài khoản của mình" },
    { kind: "company" as const, title: "Đại diện Trí Đức (duyệt)", path: t.company_signature_path, name: t.company_signed_name, at: t.company_signed_at, canSign: staff, who: "Quản lý/admin ký duyệt" },
  ];
  const paths = [...(photos ?? []).map((p) => p.path), ...sigs.flatMap((s) => (s.path ? [s.path] : []))];
  const { data: signed } = paths.length ? await supabase.storage.from("ticket-files").createSignedUrls(paths, 3600) : { data: [] };
  const url = (p: string) => signed?.find((s) => s.path === p)?.signedUrl ?? undefined;

  const statuses = (staff ? Object.keys(statusLabel) : [t.status, ...techStatuses.filter((s) => s !== t.status)]) as TicketStatus[];
  const info: [string, React.ReactNode][] = [
    ["Thiết bị", t.devices ? `${t.devices.code} · ${t.devices.name}` : "—"],
    ["Khách hàng", t.customers?.name ?? "—"],
    ["Kỹ thuật viên", t.technician?.full_name ?? "Chưa phân công"],
    ["Lịch hẹn", t.scheduled_start || t.scheduled_end ? `${fmtDateTime(t.scheduled_start)} → ${fmtDateTime(t.scheduled_end)}` : "Chưa hẹn lịch"],
    ["Ngày tạo", fmtDateTime(t.created_at)],
    ["Hoàn thành", t.completed_at ? fmtDateTime(t.completed_at) : "Chưa hoàn thành"],
  ];

  return (
    <>
      <Link href="/phieu" className="inline-flex items-center gap-1 text-sm text-muted hover:text-primary mb-3"><ArrowLeft className="w-4 h-4" />Danh sách phiếu</Link>
      <PageHeader
        title={t.title}
        subtitle={t.code}
        actions={(
          <>
            {t.device_id && t.status !== "done" && t.status !== "cancelled" && (
              <Link href={`/quet?ticket=${t.id}`} className="btn-outline text-primary">
                <ScanLine className="w-4 h-4" />Quét QR máy
              </Link>
            )}
            <Link href={`/in/phieu/${t.id}`} target="_blank" className="btn-primary"><Printer className="w-4 h-4" />In biên bản</Link>
            {staff && o && (
          <>
            <Modal title="Sửa phiếu" triggerClassName="btn-outline" trigger={<><Pencil className="w-4 h-4" />Sửa</>}>
              <EditTicketForm action={updateTicket.bind(null, t.id)} id={t.id} base={{ title: t.title, description: t.description, customer_id: t.customer_id, device_id: t.device_id, technician_id: t.technician_id, priority: t.priority, scheduled_start: t.scheduled_start, scheduled_end: t.scheduled_end }}><TicketFields o={o} t={t} /></EditTicketForm>
            </Modal>
            <ActionButton action={deleteTicket.bind(null, t.id)} confirm={`Xóa phiếu ${t.code}? Ảnh và chữ ký cũng bị xóa.`} className="btn-outline text-danger">
              <Trash2 className="w-4 h-4" />Xóa
            </ActionButton>
          </>
            )}
          </>
        )}
      />

      {/* Điện thoại: 1 cột theo thứ tự order (trạng thái lên ngay sau thông tin); máy tính: 2 cột */}
      <div className="flex flex-col gap-3 sm:gap-4 lg:grid lg:grid-cols-3 lg:items-start">
        <div className="contents lg:block lg:col-span-2 lg:space-y-4">
          <section className="card p-4 sm:p-5 order-1">
            <div className="flex flex-wrap gap-2 mb-4"><StatusBadge s={t.status} /><PriorityBadge p={t.priority} /></div>
            <dl className="grid grid-cols-2 gap-x-4 sm:gap-x-6 gap-y-3 text-[15px] lg:text-sm">
              {info.map(([k, v]) => (
                <div key={k} className={k === "Lịch hẹn" ? "col-span-2" : ""}><dt className="text-[13px] text-muted">{k}</dt><dd className="font-medium mt-0.5 break-words">{v}</dd></div>
              ))}
            </dl>
            {t.description && <p className="mt-4 pt-4 border-t border-line text-[15px] lg:text-sm whitespace-pre-line break-words">{t.description}</p>}
          </section>

          <section className="card p-4 sm:p-5 order-3">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-semibold">Ảnh hiện trường ({photos?.length ?? 0})</h2>
              <PhotoUpload ticketId={t.id} />
            </div>
            {photos?.length ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {photos.map((p) => (
                  <div key={p.id} className="relative group aspect-square rounded-lg overflow-hidden bg-soft">
                    <a href={url(p.path)} target="_blank" rel="noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url(p.path)} alt="Ảnh phiếu" className="w-full h-full object-cover" />
                    </a>
                    {(staff || p.created_by === profile.id) && (
                      <ActionButton action={deletePhoto.bind(null, t.id, p.id)} confirm="Xóa ảnh này?" className="absolute top-1.5 right-1.5 w-9 h-9 flex items-center justify-center rounded-full bg-surface/90 text-danger shadow">
                        <X className="w-4 h-4" /><span className="sr-only">Xóa ảnh</span>
                      </ActionButton>
                    )}
                  </div>
                ))}
              </div>
            ) : <p className="text-[15px] lg:text-sm text-muted">Chưa có ảnh. Bấm nút tải ảnh để thêm ảnh hiện trường.</p>}
          </section>

          <section className="card p-4 sm:p-5 order-3">
            <h2 className="font-semibold mb-3">Linh kiện thay thế ({parts?.length ?? 0})</h2>
            {parts?.length ? (
              <ul className="divide-y divide-line text-[15px] lg:text-sm mb-3">
                {parts.map((p) => (
                  <li key={p.id} className="flex items-start justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{p.name} <span className="text-muted font-normal">× {Number(p.quantity).toLocaleString("vi-VN")}</span></p>
                      {p.note && <p className="text-[13px] text-muted break-words">{p.note}</p>}
                    </div>
                    {(staff || p.created_by === profile.id) && (
                      <ActionButton action={deletePart.bind(null, t.id, p.id)} confirm={`Xóa linh kiện ${p.name}?`} className="w-10 h-10 -my-1 -mr-2 shrink-0 flex items-center justify-center rounded-lg text-danger hover:bg-danger-soft">
                        <X className="w-4 h-4" /><span className="sr-only">Xóa linh kiện</span>
                      </ActionButton>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="text-[15px] lg:text-sm text-muted mb-3">Chưa có linh kiện thay thế.</p>}
            {t.status !== "done" && t.status !== "cancelled" && (
              <PartForm action={addPart.bind(null, t.id)} id={t.id} submit="Thêm" resetOnSuccess className="grid grid-cols-[1fr_6.5rem] gap-2 items-end [&>button]:col-span-2 sm:[&>button]:justify-self-start [&>p]:col-span-2">
                <Field label="Tên linh kiện"><input name="name" required className="input" /></Field>
                <Field label="Số lượng"><input name="quantity" type="number" min="0.01" step="any" defaultValue={1} className="input" /></Field>
                <div className="col-span-2"><Field label="Ghi chú"><input name="note" className="input" /></Field></div>
              </PartForm>
            )}
          </section>

          <section className="card p-4 sm:p-5 order-4">
            <h2 className="font-semibold mb-1">Chữ ký điện tử</h2>
            <p className="text-[13px] text-muted mb-4">Chữ ký được in vào biên bản sửa chữa kèm tên và thời điểm ký.</p>
            <div className="space-y-5 divide-y divide-line">
              {sigs.map((s) => (
                <div key={s.kind} className="pt-4 first:pt-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <h3 className="text-[15px] lg:text-sm font-semibold">{s.title}</h3>
                    {s.path
                      ? <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Đã ký</Pill>
                      : <Pill className="bg-amber-50 text-amber-800 border-amber-200">Chưa ký</Pill>}
                  </div>
                  {s.path && (
                    <div className="mb-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url(s.path)} alt={`Chữ ký ${s.title.toLowerCase()}`} className="h-28 max-w-full border border-line rounded-lg bg-white" />
                      <p className="text-[13px] text-muted mt-1 break-words">{s.name || "—"} · {fmtDateTime(s.at)}</p>
                    </div>
                  )}
                  {s.canSign
                    ? <SignaturePad ticketId={t.id} kind={s.kind} signerName={s.kind === "customer" ? undefined : profile.full_name} />
                    : !s.path && s.who && <p className="text-[13px] text-subtle">{s.who}</p>}
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="contents lg:block lg:space-y-4">
          <section className="card p-4 sm:p-5 order-2">
            <h2 className="font-semibold mb-3">Cập nhật trạng thái</h2>
            <StatusForm action={changeStatus.bind(null, t.id)} id={t.id} submit="Cập nhật">
              <Field label="Trạng thái">
                <select name="status" defaultValue={t.status} className="input">
                  {statuses.map((s) => <option key={s} value={s}>{statusLabel[s]}</option>)}
                </select>
              </Field>
              <Field label="Kết quả / ghi chú"><textarea name="result_note" rows={3} defaultValue={t.result_note ?? ""} className="input" /></Field>
            </StatusForm>
          </section>

          <section className="card p-4 sm:p-5 order-5">
            <h2 className="font-semibold mb-3">Lượt quét QR</h2>
            {logs?.length ? (
              <ul className="space-y-2.5 text-[15px] lg:text-sm">
                {logs.map((l) => (
                  <li key={l.id} className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{(l.technician as unknown as { full_name: string } | null)?.full_name ?? "—"}</p>
                      <p className="text-[13px] text-muted break-words">{fmtDateTime(l.created_at)}{l.reason && ` · ${l.reason}`}</p>
                    </div>
                    <Pill className={l.allowed ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-danger-soft text-danger border-danger/30"}>
                      {l.action === "check_in" ? "Check-in" : "Check-out"}{!l.allowed && " · bị từ chối"}
                    </Pill>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[15px] lg:text-sm text-muted">Chưa có lượt quét QR cho phiếu này.</p>}
          </section>
        </div>
      </div>
    </>
  );
}
