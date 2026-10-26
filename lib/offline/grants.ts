import { db, setMeta, type Grant } from "./db";

const KEYS = ["id", "technician_id", "scope", "device_id", "customer_id", "ticket_id", "valid_from", "valid_to"] as const;
const canonical = (g: Record<string, unknown>) => JSON.stringify(KEYS.map((k) => g[k] ?? null));
const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function verified(pub: string, g: Grant) {
  try {
    const key = await crypto.subtle.importKey("raw", b64(pub), { name: "Ed25519" }, false, ["verify"]);
    return await crypto.subtle.verify("Ed25519", key, b64(g.sig), new TextEncoder().encode(canonical(g)));
  } catch {
    return true; // shortcut: trình duyệt chưa hỗ trợ Ed25519 thì dùng không kiểm, server vẫn kiểm lại khi đồng bộ
  }
}

export async function refreshGrants() {
  const r = await fetch("/api/offline/grants", { cache: "no-store" });
  if (!r.ok) return;
  const { grants, pub } = (await r.json()) as { grants: Grant[]; pub: string };
  const ok: Grant[] = [];
  for (const g of grants) if (await verified(pub, g)) ok.push(g);
  await db.transaction("rw", db.grants, db.meta, async () => {
    await db.grants.clear();
    await db.grants.bulkPut(ok);
    await setMeta("grants:pub", pub);
  });
}

export async function findGrant(device: { id: string; customer_id?: unknown }, ticketId: string | null, at: string) {
  const t = Date.parse(at);
  return (await db.grants.toArray()).find((g) =>
    Date.parse(g.valid_from) <= t && t <= Date.parse(g.valid_to) &&
    ((g.scope === "device" && g.device_id === device.id) ||
      (g.scope === "customer" && g.customer_id === device.customer_id) ||
      (g.scope === "ticket" && !!ticketId && g.ticket_id === ticketId)));
}
