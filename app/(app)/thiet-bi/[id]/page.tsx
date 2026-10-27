import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarClock, Cpu, MapPin } from "lucide-react";
import { DeviceAnimation } from "@/components/device-anim/DeviceAnimation";
import { deviceStatusLabel, findModel, statusFromTickets } from "@/components/device-anim/models";
import { PageHeader } from "@/components/PageHeader";
import { PriorityBadge, StatusBadge } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Priority, TicketStatus } from "@/lib/types";

type T = { id: string; code: string; title: string; status: TicketStatus; priority: Priority; created_at: string; completed_at: string | null };

export default async function DevicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await getProfile();
  const supabase = await createClient();
  const [{ data: d }, { data: t }, { data: plans }] = await Promise.all([
    supabase.from("devices").select("id, code, name, model, serial, location, customers(name)").eq("id", id).maybeSingle(),
    supabase.from("tickets").select("id, code, title, status, priority, created_at, completed_at").eq("device_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("maintenance_plans").select("id, title, next_due, interval_months, active").eq("device_id", id).order("next_due"),
  ]);
  if (!d) notFound();
  const device = d as unknown as { id: string; code: string; name: string; model: string | null; serial: string | null; location: string | null; customers: { name: string } | null };
  const tickets = (t ?? []) as T[];
  const open = tickets.filter((x) => x.status !== "done" && x.status !== "cancelled");
  const model = findModel(device.model, device.name);
  const status = statusFromTickets(open);

  return (
    <>
      <Link href="/thiet-bi" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-primary mb-2"><ArrowLeft className="w-4 h-4" />Thiết bị</Link>
      <PageHeader title={device.name} subtitle={`${device.code}${device.model ? ` · ${device.model}` : ""}`} />
      <div className="grid gap-4 lg:grid-cols-12">
        <section className={`card p-4 lg:p-5 ${model ? "lg:col-span-7 hero-soft" : "lg:col-span-12"}`}>
          {model ? <DeviceAnimation modelId={model.id} status={status} /> : (
            <p className="text-sm text-muted">Chưa có mô phỏng cho dòng máy này. Trạng thái: <b className="text-fg">{deviceStatusLabel[status]}</b></p>
          )}
        </section>
        <section className={`card p-4 lg:p-5 ${model ? "lg:col-span-5" : "lg:col-span-12"}`}>
          <h2 className="text-[17px] font-semibold mb-3">Thông tin thiết bị</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted flex items-center gap-1.5"><Cpu className="w-4 h-4" />Model</dt><dd>{device.model ?? "—"}{device.serial && <span className="font-mono text-subtle"> · {device.serial}</span>}</dd>
            <dt className="text-muted flex items-center gap-1.5"><Building2 className="w-4 h-4" />Bệnh viện</dt><dd>{device.customers?.name ?? "—"}</dd>
            <dt className="text-muted flex items-center gap-1.5"><MapPin className="w-4 h-4" />Vị trí</dt><dd>{device.location ?? "—"}</dd>
            <dt className="text-muted">Trạng thái</dt><dd className="font-semibold">{deviceStatusLabel[status]}</dd>
          </dl>
          {(plans ?? []).length > 0 && (
            <div className="mt-4">
              <h3 className="text-sm font-semibold mb-1.5 flex items-center gap-1.5"><CalendarClock className="w-4 h-4 text-primary" />Bảo trì định kỳ</h3>
              <ul className="text-sm space-y-1">
                {plans!.map((p) => <li key={p.id}><Link href="/bao-tri" className="hover:text-primary">{p.title}</Link> <span className="text-muted">· {p.interval_months} tháng/lần · lần tới {fmtDate(p.next_due)}{!p.active && " · tạm dừng"}</span></li>)}
              </ul>
            </div>
          )}
        </section>
        <section className="card p-4 lg:p-5 lg:col-span-12">
          <h2 className="text-[17px] font-semibold mb-3">Lịch sử sửa chữa ({tickets.length})</h2>
          {tickets.length ? (
            <ul className="divide-y divide-line">
              {tickets.map((x) => (
                <li key={x.id}><Link href={`/phieu/${x.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:text-primary">
                  <span className="min-w-0"><span className="font-mono text-xs text-muted">{x.code}</span><span className="block font-medium leading-snug">{x.title}</span><span className="block text-xs text-muted">{fmtDateTime(x.created_at)}{x.completed_at && ` · xong ${fmtDate(x.completed_at)}`}</span></span>
                  <span className="flex gap-1.5"><StatusBadge s={x.status} /><PriorityBadge p={x.priority} /></span>
                </Link></li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">Chưa có phiếu sửa chữa cho thiết bị này.</p>}
        </section>
      </div>
    </>
  );
}
