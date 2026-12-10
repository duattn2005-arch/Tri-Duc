import { NextResponse } from "next/server";
import { backupSoon } from "@/lib/backup";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { must } from "@/lib/action";
import { applyOfflineScan } from "@/lib/offline/scan-server";
import { priorityLabel, statusLabel, techStatuses, type TicketStatus } from "@/lib/types";

type In = { id: string; kind: string; entity: string; payload: Record<string, unknown>; base?: Record<string, unknown> };
type Out = { id: string; ok: boolean; error?: string; conflict?: string[]; result?: unknown };

const FIELDS = ["title", "description", "customer_id", "device_id", "technician_id", "priority", "scheduled_start", "scheduled_end"];
const isUuid = (v: unknown) => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);
const pick = (p: Record<string, unknown>) => Object.fromEntries(FIELDS.filter((k) => k in p).map((k) => [k, p[k] ?? null]));

function checkFields(f: Record<string, unknown>) {
  if ("title" in f && !String(f.title ?? "").trim()) throw new Error("Nhập tiêu đề phiếu");
  if ("priority" in f && !((f.priority as string) in priorityLabel)) throw new Error("Mức ưu tiên không hợp lệ");
  if (f.scheduled_start && f.scheduled_end && String(f.scheduled_end) <= String(f.scheduled_start)) throw new Error("Giờ kết thúc phải sau giờ bắt đầu");
}

async function apply(sb: SupabaseClient, role: string, op: In): Promise<Out> {
  const { id, kind, entity, payload, base } = op;
  const staff = role === "admin" || role === "manager";
  if (!isUuid(entity)) throw new Error("Mã phiếu không hợp lệ");
  if (kind === "ticket.create") {
    if (!staff) throw new Error("Bạn không có quyền tạo phiếu");
    const f = pick(payload);
    checkFields(f);
    must(await sb.from("tickets").insert({ ...f, id: entity }));
    return { id, ok: true };
  }
  if (kind === "ticket.update") {
    if (!staff) throw new Error("Bạn không có quyền sửa phiếu");
    const f = pick(payload);
    checkFields(f);
    const cur = must(await sb.from("tickets").select(FIELDS.join(",")).eq("id", entity).maybeSingle()) as unknown as Record<string, unknown> | null;
    if (!cur) throw new Error("Không tìm thấy phiếu hoặc đã bị xóa");
    const conflict: string[] = [];
    const patch: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(f)) {
      const same = (a: unknown, b: unknown) => (k.startsWith("scheduled") ? (a ? +new Date(a as string) : null) === (b ? +new Date(b as string) : null) : (a ?? null) === (b ?? null));
      const serverChanged = base && k in base && !same(cur[k], base[k]);
      if (serverChanged && !same(cur[k], v)) conflict.push(k);
      else patch[k] = v;
    }
    if (Object.keys(patch).length) must(await sb.from("tickets").update(patch).eq("id", entity));
    return { id, ok: true, conflict };
  }
  if (kind === "ticket.status") {
    const status = payload.status as TicketStatus;
    if (!(status in statusLabel)) throw new Error("Trạng thái không hợp lệ");
    if (!staff && !techStatuses.includes(status)) throw new Error("Kỹ thuật viên không được chuyển sang trạng thái này");
    const rows = must(await sb.from("tickets").update({ status, result_note: (payload.result_note as string) || null }).eq("id", entity).select("id"));
    if (!rows?.length) throw new Error("Không tìm thấy phiếu hoặc bạn không có quyền");
    return { id, ok: true };
  }
  if (kind === "part.add") {
    const name = String(payload.name ?? "").trim();
    const quantity = Number(payload.quantity || 1);
    if (!name) throw new Error("Nhập tên linh kiện");
    if (!(quantity > 0)) throw new Error("Số lượng phải lớn hơn 0");
    if (!isUuid(payload.id)) throw new Error("Mã linh kiện không hợp lệ");
    must(await sb.from("ticket_parts").insert({ id: payload.id, ticket_id: entity, name, quantity, note: (payload.note as string) || null }));
    return { id, ok: true };
  }
  if (kind === "scan") {
    const r = await applyOfflineScan(sb, payload, id);
    // Lượt bị từ chối vẫn là đồng bộ thành công (server đã ghi log); lỗi thật thì applyOfflineScan ném ra
    return { id, ok: true, result: r.result };
  }
  throw new Error("Loại thao tác không hợp lệ");
}

export async function POST(req: Request) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  const ops = ((await req.json().catch(() => null))?.ops ?? []) as In[];
  if (!Array.isArray(ops) || ops.length > 100) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
  const { data: prof } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const role = prof?.role ?? "technician";

  const results: Out[] = [];
  for (const op of ops) {
    if (!isUuid(op?.id)) { results.push({ id: String(op?.id), ok: false, error: "Mã thao tác không hợp lệ" }); continue; }
    const ins = await sb.from("sync_ops").insert({ id: op.id, user_id: user.id, kind: op.kind });
    if (ins.error) {
      if (ins.error.code === "23505") {
        const { data } = await sb.from("sync_ops").select("result").eq("id", op.id).maybeSingle();
        results.push((data?.result as Out | null) ?? { id: op.id, ok: false, error: "Thao tác đang được xử lý, thử lại sau" });
      } else results.push({ id: op.id, ok: false, error: "Chưa cấu hình bảng đồng bộ (sync_ops) trên máy chủ" });
      continue;
    }
    let out: Out;
    try { out = await apply(sb, role, op); } catch (e) { out = { id: op.id, ok: false, error: e instanceof Error ? e.message : "Có lỗi xảy ra" }; }
    // Lỗi thì xóa dấu để người dùng thử lại được; thành công/xung đột thì lưu kết quả chống áp dụng lại
    if (out.ok) await sb.from("sync_ops").update({ result: out }).eq("id", op.id);
    else await sb.from("sync_ops").delete().eq("id", op.id);
    results.push(out);
  }
  if (results.some((r) => r.ok)) backupSoon();
  return NextResponse.json({ results });
}
