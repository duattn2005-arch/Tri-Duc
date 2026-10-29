import { test, expect } from "@playwright/test";
import { quoteTotals } from "../lib/sales";

// Bản in báo giá nhiều trang: xuất PDF A4 từ dữ liệu đã lưu (cần mock Supabase: node scripts/mock-supabase.mjs)
const API = "http://127.0.0.1:54321";
const token = async (email: string) =>
  (await (await fetch(`${API}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "TriDuc@123" }) })).json()).access_token as string;

test("Báo giá nhiều dòng xuất PDF A4 nhiều trang, đủ tổng tiền và số tiền bằng chữ", async ({ page }, info) => {
  test.skip(info.project.name !== "Desktop Chrome", "PDF chỉ cần kiểm 1 lần");
  test.setTimeout(180_000);
  const items = Array.from({ length: 30 }, (_, i) => ({
    product_service_id: "", code: `IN-${i + 1}`, name: `Thiết bị kiểm thử in số ${i + 1}`,
    description: "Model: CS - 680\nHãng sản xuất: Dirui Industrial Co., Ltd\nNước sản xuất: Trung Quốc", unit: "Bộ",
    quantity: (i % 3) + 1, unit_price: 1_250_000 * (i + 1), discount_pct: i % 4 === 0 ? 5 : 0, vat_rate: [null, 8, 10][i % 3],
  }));
  // Trưởng bộ phận KD được nhập dòng tự do; quotation_save tính lại tiền ở database
  const t = await token("truongkd@triduc.vn");
  const res = await fetch(`${API}/rest/v1/rpc/quotation_save`, {
    method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${t}` },
    body: JSON.stringify({ p_id: null, p_data: { customer_id: "10000000-0000-0000-0000-000000000001", subject: "Kiểm thử bản in nhiều trang" }, p_items: items }),
  });
  expect(res.ok).toBeTruthy();
  const id = (await res.json()) as string;

  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", "truongkd@triduc.vn");
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((u) => !u.pathname.includes("/dang-nhap"));
  await page.goto(`/in/bao-gia/${id}`, { waitUntil: "networkidle" });

  const sheet = page.locator("article.quote");
  const total = quoteTotals(items).total.toLocaleString("vi-VN");
  await expect(sheet).toContainText(total);
  await expect(sheet).toContainText("Bằng chữ:");
  await expect(sheet).toContainText("BẢN NHÁP"); // chưa duyệt

  await page.emulateMedia({ media: "print" });
  const pdf = await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  const pages = (pdf.toString("latin1").match(/\/Type\s*\/Page[^s]/g) ?? []).length;
  expect(pages).toBeGreaterThanOrEqual(2);
});
