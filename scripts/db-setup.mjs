// Tự chạy supabase/schema.sql (an toàn khi chạy lại) và seed.sql (chỉ khi DB còn trống)
// trước mỗi lần build trên Vercel. Dùng biến POSTGRES_URL do tích hợp Supabase của Vercel tạo.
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
