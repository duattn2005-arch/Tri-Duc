// Tự chạy supabase/schema.sql (an toàn khi chạy lại) và seed.sql (chỉ khi DB còn trống)
// trước mỗi lần build (GitHub Actions deploy.yml). Dùng biến POSTGRES_URL (chuỗi kết nối Postgres của Supabase).
import crypto from "node:crypto";
import fs from "node:fs";
import pg from "pg";

const raw = process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING;
if (!raw) {
  console.log("[db-setup] Không có POSTGRES_URL, bỏ qua.");
  process.exit(0);
}
const url = raw.split("?")[0];
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  await client.query(fs.readFileSync("supabase/schema.sql", "utf8"));
  console.log("[db-setup] Đã chạy schema.sql");
  // Thông báo đẩy: cho database biết địa chỉ + khóa gọi /api/push/send (chỉ bản production, khớp lib/push.ts)
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY, site = process.env.SITE_URL?.replace(/^https?:\/\//, "").replace(/\/$/, "");
  if (key && site) {
    const secret = crypto.createHash("sha256").update(`${key}:push-webhook`).digest("hex");
    await client.query(`insert into public.app_settings (key, value) values ('push_url', $1), ('push_secret', $2)
      on conflict (key) do update set value = excluded.value`, [`https://${site}/api/push/send`, secret]);
    console.log("[db-setup] Đã cấu hình thông báo đẩy");
  }
  const { rows } = await client.query("select count(*)::int as n from public.customers");
  if (rows[0].n === 0) {
    await client.query(fs.readFileSync("supabase/seed.sql", "utf8"));
    console.log("[db-setup] Đã chạy seed.sql");
  } else {
    console.log("[db-setup] Đã có dữ liệu, bỏ qua seed.sql");
  }
} finally {
  await client.end();
}
