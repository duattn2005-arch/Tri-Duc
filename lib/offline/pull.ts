// Tải dữ liệu theo quyền (RLS) về máy để dùng khi mất mạng
import { createClient } from "@/lib/supabase/client";
import { db, getMeta, setMeta } from "./db";

const DAY = 24 * 3600 * 1000;
const OPEN = ["pending", "syncing", "failed", "conflict"];

export async function clearLocalData() {
  await Promise.all([db.tickets, db.devices, db.customers, db.profiles, db.parts, db.grants, db.scans].map((t) => t.clear()));
  await db.meta.where("key").startsWith("pull:").delete();
}

export async function pullAll(): Promise<void> {
  try {
    const sb = createClient();
    const { data: { session } } = await sb.auth.getSession();
    const uid = session?.user?.id;
    if (!uid) return;
    if ((await getMeta<string>("pull:user")) !== uid) {
      await clearLocalData();
      await setMeta("pull:user", uid);
    }

    const pending = new Set((await db.ops.where("status").anyOf(OPEN).toArray()).map((o) => o.entity));
    const now = Date.now();
    const full = now - Number((await getMeta<number>("pull:full")) ?? 0) > DAY;
    const cursor = full ? undefined : await getMeta<string>("pull:tickets");

    let q = sb.from("tickets").select("*");
    if (cursor) q = q.gt("updated_at", cursor);
    const t = await q;
    if (t.error) throw t.error;
    const [d, c, p, tp] = await Promise.all([
      sb.from("devices").select("id,code,name,model,serial,location,qr_token,customer_id"),
      sb.from("customers").select("id,name,address,lat,lng,radius_m"),
      sb.from("profiles").select("id,full_name,role,active"),
      sb.from("ticket_parts").select("*"),
    ]);
    if (d.error || c.error || p.error || tp.error) throw d.error || c.error || p.error || tp.error;

    const rows = (t.data ?? []) as { id: string; updated_at?: string }[];
    await db.transaction("rw", [db.tickets, db.devices, db.customers, db.profiles, db.parts], async () => {
      await db.tickets.bulkPut(rows.filter((r) => !pending.has(r.id)));
      if (full) {
        const keep = new Set(rows.map((r) => r.id));
        await db.tickets.filter((r) => !keep.has(r.id) && !pending.has(r.id)).delete();
      }
      // thiết bị/khách/KTV/linh kiện không có updated_at: thay toàn bộ
      await db.devices.clear(); await db.devices.bulkPut(d.data ?? []);
      await db.customers.clear(); await db.customers.bulkPut(c.data ?? []);
      await db.profiles.clear(); await db.profiles.bulkPut(p.data ?? []);
      await db.parts.filter((r) => !pending.has(String(r.ticket_id))).delete();
      await db.parts.bulkPut((tp.data ?? []).filter((r) => !pending.has(String(r.ticket_id))));
    });

    const max = rows.reduce((m, r) => (r.updated_at && r.updated_at > m ? r.updated_at : m), cursor ?? "");
    if (max) await setMeta("pull:tickets", max);
    if (full) await setMeta("pull:full", now);
    await setMeta("pull:at", new Date().toISOString());
  } catch {
    // mất mạng: bỏ qua, dùng dữ liệu đã lưu
  }
}
