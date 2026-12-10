import "server-only";
import fsp from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { after } from "next/server";
import { ROOT } from "@/lib/fileStore";
import { createServiceClient } from "@/lib/supabase/server";
import { toDelete } from "./backupPrune";

// Sao lưu toàn bộ dữ liệu Supabase (mọi bảng + danh sách tài khoản) thành 1 file .json.gz trên ổ hosting:
// <thư mục app>/backups (cạnh thư mục files, nằm ngoài current/ nên deploy không xóa).
// Chạy sau mỗi lần ghi dữ liệu (gộp các lần ghi sát nhau) + mỗi sáng (cron), giữ 60 bản gần nhất + 1 bản/ngày trong 60 ngày.
export const BACKUP_DIR = path.join(path.dirname(ROOT), process.env.FILES_DIR ? "backups" : ".backups");
const GAP = 3 * 60 * 1000; // các lần ghi trong 3 phút gộp thành 1 bản

let running: Promise<string> | null = null;
let lastAt = 0;
let timer: ReturnType<typeof setTimeout> | null = null;

// Gọi sau khi ghi dữ liệu: chạy sau khi trả kết quả cho người dùng, không làm chậm thao tác
export function backupSoon() {
  try {
    after(() => schedule());
  } catch {
    schedule(); // ngoài request (không có after)
  }
}

async function schedule() {
  if (!lastAt) lastAt = await newestTime();
  const wait = lastAt + GAP - Date.now();
  if (wait <= 0) return void runBackup().catch((e) => console.error("[sao-luu]", e));
  if (!timer) timer = setTimeout(() => { timer = null; runBackup().catch((e) => console.error("[sao-luu]", e)); }, wait);
}

export function runBackup(): Promise<string> {
  running ??= doBackup().finally(() => { running = null; });
  return running;
}

async function doBackup() {
  lastAt = Date.now();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  // Danh sách bảng từ OpenAPI của PostgREST; chỉ lấy bảng có khóa chính (bỏ view tính toán)
  const api = await fetch(`${url}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" }).then((r) => r.json());
  const defs = (api?.definitions ?? {}) as Record<string, { properties?: Record<string, { description?: string }> }>;
  const db = createServiceClient();
  const tables: Record<string, unknown[]> = {};
  for (const [name, def] of Object.entries(defs).sort()) {
    const pk = Object.entries(def.properties ?? {}).filter(([, p]) => p.description?.includes("<pk/>")).map(([c]) => c);
    if (!pk.length) continue;
    const rows: unknown[] = [];
    for (let from = 0; ; from += 1000) {
      let q = db.from(name).select("*");
      for (const c of pk) q = q.order(c);
      const { data, error } = await q.range(from, from + 999);
      if (error) throw new Error(`${name}: ${error.message}`);
      rows.push(...(data ?? []));
      if (!data || data.length < 1000) break;
    }
    tables[name] = rows;
  }
  // Tài khoản đăng nhập (không có mật khẩu: Supabase không cho đọc)
  const users: unknown[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`auth.users: ${error.message}`);
    users.push(...data.users.map((u) => ({ id: u.id, email: u.email, phone: u.phone, app_metadata: u.app_metadata, user_metadata: u.user_metadata, created_at: u.created_at })));
    if (data.users.length < 1000) break;
  }
  const at = new Date();
  const name = `sao-luu-${stamp(at)}.json.gz`;
  const body = await promisify(gzip)(JSON.stringify({ exported_at: at.toISOString(), auth_users: users, tables }));
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  await fsp.writeFile(path.join(BACKUP_DIR, name + ".part"), body);
  await fsp.rename(path.join(BACKUP_DIR, name + ".part"), path.join(BACKUP_DIR, name));
  await prune();
  return name;
}

// Giờ Việt Nam trong tên file: sao-luu-2026-12-10_2135.json.gz
const stamp = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace("T", "_").replace(":", "");

export async function listBackups() {
  const names = (await fsp.readdir(BACKUP_DIR).catch(() => [] as string[])).filter((n) => /^sao-luu-[\d_-]+\.json\.gz$/.test(n)).sort().reverse();
  return Promise.all(names.map(async (name) => ({ name, size: (await fsp.stat(path.join(BACKUP_DIR, name))).size })));
}

const newestTime = async () => {
  const [first] = await listBackups();
  return first ? (await fsp.stat(path.join(BACKUP_DIR, first.name))).mtimeMs : 0;
};

async function prune() {
  for (const n of toDelete((await listBackups()).map((b) => b.name), stamp(new Date()).slice(0, 10))) await fsp.rm(path.join(BACKUP_DIR, n), { force: true });
}
