// Chụp màn hình trang (máy tính 1440 + điện thoại 390) để soát giao diện trước/sau khi sửa.
// Dùng: node scripts/shot.mjs <nhãn> /duong-dan [/duong-dan-2 ...]   (cần `npm run dev` đang chạy ở cổng 3000)
// Tài khoản đăng nhập: SHOT_USER / SHOT_PASS (mặc định tài khoản mẫu admin@triduc.vn, chỉ có khi DB đã chạy seed.sql)
// Ảnh lưu ở test-results/shots/<nhãn>-<trang>-<may>.png
import { chromium, devices } from "@playwright/test";
import fs from "node:fs";

const [label = "shot", ...paths] = process.argv.slice(2);
const BASE = process.env.SHOT_BASE || "http://localhost:3000";
const out = "test-results/shots";
fs.mkdirSync(out, { recursive: true });

// Chưa `npx playwright install` thì dùng Edge / Chrome có sẵn trên máy
const browser = await chromium.launch().catch(() => chromium.launch({ channel: "msedge" })).catch(() => chromium.launch({ channel: "chrome" }));
for (const [kind, opts] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["mobile", { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }]]) {
  const page = await (await browser.newContext(opts)).newPage();
  // Tài khoản mẫu trong README (seed.sql)
  await page.goto(`${BASE}/dang-nhap`, { waitUntil: "networkidle" });
  await page.fill("input[name='email']", process.env.SHOT_USER || "admin@triduc.vn");
  await page.fill("input[name='password']", process.env.SHOT_PASS || "TriDuc@123");
  await page.click("button[type='submit']");
  const ok = await page.waitForURL((u) => !u.pathname.includes("/dang-nhap"), { timeout: 30000 }).then(() => true, () => false);
  if (!ok) {
    // DB thật không có tài khoản mẫu: đặt SHOT_USER / SHOT_PASS là tài khoản quản trị thật
    console.error("Đăng nhập không được. Chạy lại với tài khoản thật: SHOT_USER=<sđt hoặc email> SHOT_PASS=<mật khẩu> node scripts/shot.mjs ...");
    await browser.close();
    process.exit(1);
  }
  for (const p of paths.length ? paths : ["/"]) {
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    await page.waitForTimeout(800); // chờ hiệu ứng vào trang
    const file = `${out}/${label}-${p.replace(/[^\w]+/g, "_") || "home"}-${kind}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);
  }
}
await browser.close();
