import { db, type LocalScan } from "@/lib/offline/db";
import { findGrant } from "@/lib/offline/grants";
import { enqueue } from "@/lib/offline/queue";
import type { ScanResult } from "./actions";

const dist = (la1: number, ln1: number, la2: number, ln2: number) => {
  const r = Math.PI / 180;
  const a = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((ln2 - ln1) * r) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
};

export async function localDevice(token: string) {
  const d = await db.devices.where("qr_token").equals(token).first();
  if (!d) return null;
  const c = d.customer_id ? await db.customers.get(d.customer_id as string) : undefined;
  return { code: d.code as string, name: d.name as string, location: (d.location as string | null) ?? null, qr_token: (d.qr_token as string) ?? token, customers: c ? { name: c.name as string } : null };
}

// Quét khi mất mạng: kiểm như perform_scan, lưu trên máy + xếp hàng đồng bộ (server kiểm lại tại giờ quét)
export async function scanOffline(
  token: string,
  action: "check_in" | "check_out",
  lat: number | null,
  lng: number | null,
  accuracy: number | null,
  p_ticket_id?: string | null
): Promise<ScanResult> {
  const at = new Date().toISOString();
  const dev = await db.devices.where("qr_token").equals(token).first();
  const cust = dev?.customer_id ? await db.customers.get(dev.customer_id as string) : undefined;
  const me = (await db.grants.toArray())[0]?.technician_id;
  const ticket = p_ticket_id
    ? await db.tickets.get(p_ticket_id)
    : dev && me
      ? (await db.tickets.where("technician_id").equals(me).toArray())
          .filter((t) => t.device_id === dev.id && !["done", "cancelled"].includes(t.status as string))
          .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]
      : undefined;
  const ticketId = (ticket?.id as string | undefined) ?? p_ticket_id ?? null;
  const grant = dev ? await findGrant({ id: dev.id, customer_id: dev.customer_id }, ticketId, at) : undefined;

  let reason: string | null = null;
  const d = cust && cust.lat != null && lat != null && lng != null ? dist(lat, lng, cust.lat as number, cust.lng as number) : null;
  if (!dev) reason = "Mã QR không hợp lệ hoặc đã bị thay";
  else if (lat == null || lng == null) reason = "Không lấy được vị trí GPS";
  else if (d != null && (accuracy ?? 0) > 200) reason = `GPS chưa chính xác (sai số ${Math.round(accuracy!)} m), ra chỗ thoáng và quét lại`;
  else if (d != null && d > (cust!.radius_m as number))
    reason = `Cách vị trí khách hàng ${d >= 1000 ? `${(Math.round(d / 100) / 10).toString().replace(".", ",")} km` : `${Math.round(d)} m`} (cho phép ${cust!.radius_m} m)`;
  else if (!grant) reason = "Không có quyền quét còn hạn cho thiết bị này";
  else {
    const last = (await db.scans.where("device_id").equals(dev.id).filter((s) => s.allowed).sortBy("at")).pop();
    if (action === "check_out" && last?.action !== "check_in") reason = "Chưa check-in thiết bị này";
    else if (action === "check_in" && last?.action === "check_in") reason = "Đã check-in, cần check-out trước";
  }

  const id = crypto.randomUUID();
  const rec: LocalScan = { id, device_id: dev?.id ?? "", ticket_id: ticketId, action, allowed: !reason, reason, at, lat, lng, accuracy };
  await db.scans.put(rec);
  if (!reason && action === "check_in" && ticket && ["new", "assigned", "waiting_parts"].includes(ticket.status as string))
    await db.tickets.update(ticket.id, { status: "in_progress" });
  await enqueue("scan", ticketId ?? dev?.id ?? token, { token, action, lat, lng, accuracy, at, grant_id: grant?.id ?? null, sig: grant?.sig ?? null });
  return { allowed: !reason, reason, device: (dev?.name as string) ?? null, device_code: (dev?.code as string) ?? null, at };
}
