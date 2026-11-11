// Xem dashboard với nhiều số liệu mẫu trên máy này: npm run demo → mở http://localhost:3100
// Supabase giả lập (PGlite, cổng 54321) + supabase/demo.sql; KHÔNG đụng DB thật (biến môi trường ở đây đè .env.local).
import { spawn } from "node:child_process";
import net from "node:net";

const env = { ...process.env, DEMO: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_ANON_KEY: "demo", SUPABASE_SERVICE_ROLE_KEY: "demo" };
const run = (args) => spawn(process.execPath, args, { env, stdio: "inherit" });

const mock = run(["scripts/mock-supabase.mjs"]);
// Chờ máy chủ giả lập mở cổng (nạp schema + demo mất vài giây)
for (let i = 0; ; i++) {
  const up = await new Promise((ok) => net.connect(54321, "127.0.0.1").on("connect", function () { this.end(); ok(true); }).on("error", () => ok(false)));
  if (up) break;
  if (i > 120) { console.error("Supabase giả lập không chạy được"); mock.kill(); process.exit(1); }
  await new Promise((r) => setTimeout(r, 500));
}
const next = run(["node_modules/next/dist/bin/next", "dev", "-p", "3100"]);
console.log("\nDEMO: mở http://localhost:3100 — đăng nhập admin@triduc.vn / TriDuc@123 (Ctrl+C để tắt)\n");
const stop = () => { next.kill(); mock.kill(); process.exit(); };
process.on("SIGINT", stop);
next.on("exit", stop);
mock.on("exit", stop);
