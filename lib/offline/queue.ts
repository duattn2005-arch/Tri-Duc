// Hàng đợi thao tác ngoại tuyến: ghi nhận trên máy (lạc quan) rồi đồng bộ lên /api/sync
import { db, getMeta, type Op, type OpKind } from "./db";
import { offlineSession } from "./auth";
import { pullAll } from "./pull";
import { refreshGrants } from "./grants";

const BATCH = 20;
const emit = () => window.dispatchEvent(new Event("triduc-sync"));

export async function enqueue(kind: OpKind, entity: string, payload: Record<string, unknown>, base?: Record<string, unknown>) {
  const user_id = (await getMeta<string>("pull:user")) ?? offlineSession()?.id ?? "";
  const now = new Date().toISOString();
  const op: Op = { id: crypto.randomUUID(), kind, entity, payload, base, user_id, created_at: now, status: "pending", tries: 0 };
  await db.ops.put(op);
  // Áp dụng lạc quan lên bản sao trên máy
  if (kind === "ticket.create") {
    await db.tickets.put({ code: "Chưa đồng bộ", status: "new", created_at: now, ...payload, id: entity, updated_at: now });
  } else if (kind === "ticket.update") {
    await db.tickets.update(entity, { ...payload, updated_at: now });
  } else if (kind === "ticket.status") {
    await db.tickets.update(entity, { status: payload.status, result_note: payload.result_note ?? null, updated_at: now });
  } else if (kind === "part.add") {
    await db.parts.put({ created_at: now, ...payload, id: String(payload.id), ticket_id: entity });
  }
  emit();
  if (navigator.onLine) void flush();
  return op;
}

// Lấy dữ liệu form phiếu (cùng quy tắc với server action ticketFields)
export function ticketFieldsFromForm(fd: FormData, toIso: (v: FormDataEntryValue | null) => string | null) {
  const s = (k: string) => String(fd.get(k) ?? "").trim() || null;
  const title = s("title");
  if (!title) throw new Error("Nhập tiêu đề phiếu");
  const scheduled_start = toIso(s("scheduled_start"));
  const scheduled_end = toIso(s("scheduled_end"));
  if (scheduled_start && scheduled_end && scheduled_end <= scheduled_start) throw new Error("Giờ kết thúc phải sau giờ bắt đầu");
  return { title, description: s("description"), customer_id: s("customer_id"), device_id: s("device_id"), technician_id: s("technician_id"), priority: s("priority") ?? "normal", scheduled_start, scheduled_end };
}

type Res = { id: string; ok: boolean; error?: string; conflict?: string[] };

async function run() {
  const all = await db.ops.where("status").anyOf("pending", "syncing").sortBy("created_at");
  const blocked = new Set<string>();
  const queue = all.filter((o) => o.status === "pending" || o.status === "syncing");
  for (let i = 0; i < queue.length; i += BATCH) {
    const batch = queue.slice(i, i + BATCH).filter((o) => !blocked.has(o.entity));
    if (!batch.length) continue;
    await db.ops.bulkPut(batch.map((o) => ({ ...o, status: "syncing" as const })));
    let results: Res[];
    try {
      const r = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ops: batch }) });
      if (r.status === 401) throw new Error("auth");
      if (!r.ok) throw new Error("server");
      results = (await r.json()).results;
    } catch {
      await db.ops.bulkPut(batch.map((o) => ({ ...o, status: "pending" as const }))); // lỗi mạng: giữ nguyên, dừng
      return;
    }
    for (const o of batch) {
      const r = results.find((x) => x.id === o.id);
      if (r?.ok && !r.conflict?.length) await db.ops.delete(o.id);
      else {
        blocked.add(o.entity);
        const conflict = r?.conflict?.length;
        await db.ops.put({ ...o, tries: o.tries + 1, status: conflict ? "conflict" : "failed", error: conflict ? `Dữ liệu đã bị người khác sửa trên máy chủ (${r!.conflict!.join(", ")}); giữ giá trị trên máy chủ` : r?.error ?? "Có lỗi xảy ra" });
      }
    }
  }
}

let running = false;
export async function flush() {
  if (running || !navigator.onLine) return;
  running = true;
  try { await run(); } finally { running = false; emit(); }
}

export async function retry(id: string) {
  await db.ops.update(id, { status: "pending", error: undefined });
  emit();
  void flush();
}

export async function discard(id: string) {
  await db.ops.delete(id);
  emit();
}

// Đẩy hàng đợi mỗi 30 giây (rẻ khi trống); tải lại dữ liệu + quyền quét tối đa 5 phút/lần vì nặng trên điện thoại
async function cycle(force = false) {
  await flush();
  const last = Number(localStorage.getItem("pull-at") ?? 0); // nhớ qua lần tải lại trang: trước đây mỗi F5 lại tải toàn bộ
  if (!navigator.onLine || (!force && Date.now() - last < 300000)) return;
  localStorage.setItem("pull-at", String(Date.now()));
  await pullAll().catch(() => {});
  await refreshGrants().catch(() => {});
  emit();
}

export function startAutoSync(): () => void {
  const onVis = () => document.visibilityState === "visible" && void cycle();
  const on = () => void cycle(true);
  window.addEventListener("online", on);
  document.addEventListener("visibilitychange", onVis);
  const t = setInterval(() => navigator.onLine && void cycle(), 30000);
  void cycle();
  return () => { window.removeEventListener("online", on); document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
}
