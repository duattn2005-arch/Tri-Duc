import "server-only";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { createClient } from "@/lib/supabase/server";
import type { Levels, ModKey } from "@/lib/records";

// Kho file trên ổ đĩa hosting (thay Supabase Storage cho "ca-nhan" và "ho-so"): không giới hạn 50 MB/file.
// Thư mục gốc: FILES_DIR (deploy.yml ghi = <thư mục app>/files, nằm ngoài current/ nên deploy không xóa).
// Đường dẫn dạng "<kho>/<a>/<b>/tên": kho ca-nhan/<id người dùng>/..., ho-so/<bảng hoặc tai-lieu-x>/...
// Quyền khớp policy Storage cũ trong schema.sql.

export const ROOT = path.resolve(process.env.FILES_DIR || path.join(process.cwd(), ".files"));
export const BUCKETS = ["ca-nhan", "ho-so"] as const;
const PART = ".part";

// Phân hệ của thư mục hồ sơ (khớp file_module() trong schema.sql)
const tableMod: Record<string, ModKey> = {
  purchase_orders: "xnk", new_products: "xnk", shipments: "giao_hang", tech_requests: "ky_thuat", payment_requests: "ke_toan",
  invoices: "ke_toan", loans: "ke_toan", sales_projects: "kinh_doanh", legal_docs: "ho_so",
};
export const fileModule = (folder: string): ModKey | undefined =>
  folder.startsWith("tai-lieu-") ? (folder.slice(9) as ModKey) : tableMod[folder];

// Chuẩn hóa + chặn thoát khỏi thư mục gốc
export function clean(p: string) {
  const parts = String(p ?? "").replace(/\\/g, "/").split("/").filter(Boolean);
  if (!parts.length || parts.some((s) => s === "." || s === ".." || s.length > 200 || /[\0<>:"|?*]/.test(s))) throw new Error("Đường dẫn không hợp lệ");
  if (!(BUCKETS as readonly string[]).includes(parts[0])) throw new Error("Kho không hợp lệ");
  return parts;
}
export const abs = (parts: string[]) => {
  const a = path.join(ROOT, ...parts);
  if (a !== ROOT && !a.startsWith(ROOT + path.sep)) throw new Error("Đường dẫn không hợp lệ");
  return a;
};

export type Who = { uid: string; role: string; levels: Levels; supabase: Awaited<ReturnType<typeof createClient>> };

export async function who(): Promise<Who | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const [{ data: prof }, { data: lv }] = await Promise.all([
    supabase.from("profiles").select("role, active").eq("id", data.user.id).maybeSingle(),
    supabase.rpc("my_module_levels"),
  ]);
  if (!prof?.active) return null;
  return { uid: data.user.id, role: String(prof.role), levels: (lv ?? {}) as Levels, supabase };
}

type Mode = "read" | "write" | "delete";
const signCache = new WeakMap<Who, Map<string, { created_by: string; approvers: string[]; status: string } | null>>();

// Có quyền với đường dẫn (đã clean) không
export async function allowed(w: Who, parts: string[], mode: Mode): Promise<boolean> {
  const [bucket, a, b] = parts;
  if (bucket === "ca-nhan") return a === w.uid;
  if (!a) return mode === "read"; // gốc ho-so: chỉ liệt kê (đã lọc theo quyền từng thư mục)
  if (a === "sign_requests") {
    if (!b) return mode === "read";
    let cache = signCache.get(w);
    if (!cache) signCache.set(w, (cache = new Map()));
    if (!cache.has(b)) {
      const { data } = await w.supabase.from("sign_requests").select("created_by, approvers, status").eq("id", b).maybeSingle();
      cache.set(b, (data as { created_by: string; approvers: string[]; status: string } | null) ?? null);
    }
    const s = cache.get(b);
    if (!s) return false; // RLS: không thấy hồ sơ thì không thấy file
    if (mode === "read") return true;
    if (mode === "write") return s.created_by === w.uid || s.approvers.includes(w.uid);
    return s.created_by === w.uid && s.status === "pending";
  }
  const mod = fileModule(a);
  const lvl = mod ? w.levels[mod] ?? 0 : 0;
  return lvl >= (mode === "read" ? 1 : 2);
}

export type Entry = { name: string; folder: boolean; size: number; at?: string };

export async function list(parts: string[]): Promise<Entry[]> {
  const dir = abs(parts);
  const ents = await fsp.readdir(dir, { withFileTypes: true }).catch((e) => { if (e.code === "ENOENT") return []; throw e; });
  const out: Entry[] = [];
  for (const e of ents) {
    if (e.name.endsWith(PART) || e.name === ".keep") continue;
    const st = await fsp.stat(path.join(dir, e.name)).catch(() => null);
    if (!st) continue;
    out.push({ name: e.name, folder: st.isDirectory(), size: st.isDirectory() ? 0 : st.size, at: st.mtime.toISOString() });
  }
  return out.sort((x, y) => Number(y.folder) - Number(x.folder) || x.name.localeCompare(y.name, "vi"));
}

// Mọi file trong thư mục (đệ quy), đường dẫn tương đối
export async function tree(parts: string[], rel = ""): Promise<{ rel: string; size: number }[]> {
  const out: { rel: string; size: number }[] = [];
  for (const e of await list(parts)) {
    if (e.folder) out.push(...(await tree([...parts, e.name], `${rel}${e.name}/`)));
    else out.push({ rel: rel + e.name, size: e.size });
  }
  return out;
}

// Ghi 1 phần file (tải lên chia nhỏ để qua giới hạn kích thước request của proxy): offset 0 tạo mới, phần cuối đổi tên
export async function writeChunk(parts: string[], offset: number, body: ReadableStream<Uint8Array> | null, done: boolean) {
  const target = abs(parts);
  const tmp = target + PART;
  await fsp.mkdir(path.dirname(target), { recursive: true });
  const have = await fsp.stat(tmp).then((s) => s.size, () => 0);
  if (offset === 0) await fsp.writeFile(tmp, "");
  else if (offset !== have) throw new Error(`Lệch vị trí tải lên (${offset} ≠ ${have})`);
  if (body) {
    const ws = fs.createWriteStream(tmp, { flags: "a" });
    const reader = body.getReader();
    try {
      for (;;) {
        const { value, done: end } = await reader.read();
        if (end) break;
        if (!ws.write(value)) await new Promise<void>((r) => ws.once("drain", () => r()));
      }
    } finally {
      await new Promise<void>((r, j) => ws.end((e?: Error | null) => (e ? j(e) : r())));
    }
  }
  if (done) await fsp.rename(tmp, target);
  return fsp.stat(done ? target : tmp).then((s) => s.size);
}

export async function remove(parts: string[]) {
  await fsp.rm(abs(parts), { recursive: true, force: true });
}
export async function mkdir(parts: string[]) {
  await fsp.mkdir(abs(parts), { recursive: true });
}
export async function move(from: string[], to: string[]) {
  const t = abs(to);
  if (await fsp.stat(t).then(() => true, () => false)) throw new Error("Tên đã có, chọn tên khác");
  await fsp.mkdir(path.dirname(t), { recursive: true });
  await fsp.rename(abs(from), t);
}
export const exists = (parts: string[]) => fsp.stat(abs(parts)).then((s) => s, () => null);

// Tìm theo tên file trong các kho người dùng được xem
export async function search(w: Who, q: string, max = 200) {
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase();
  const term = fold(q).trim();
  if (term.length < 2) return [];
  const hits: { path: string; size: number; at: string }[] = [];
  const walk = async (parts: string[]) => {
    for (const e of await list(parts)) {
      if (hits.length >= max) return;
      const p = [...parts, e.name];
      if (e.folder) { if (p.length === 2 && !(await allowed(w, p, "read"))) continue; await walk(p); }
      else if (fold(e.name).includes(term)) hits.push({ path: p.join("/"), size: e.size, at: e.at ?? "" });
    }
  };
  await walk(["ca-nhan", w.uid]);
  await walk(["ho-so"]);
  return hits;
}

const TYPES: Record<string, string> = {
  pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", bmp: "image/bmp",
  mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime", mp3: "audio/mpeg", wav: "audio/wav", m4a: "audio/mp4", ogg: "audio/ogg",
  txt: "text/plain; charset=utf-8", csv: "text/csv; charset=utf-8", json: "application/json", xml: "application/xml", md: "text/plain; charset=utf-8", log: "text/plain; charset=utf-8",
  zip: "application/zip", doc: "application/msword", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};
export const typeOf = (name: string) => TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
