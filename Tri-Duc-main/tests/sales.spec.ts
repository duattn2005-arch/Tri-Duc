import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
  await page.waitForLoadState("networkidle");
}

const PS_SC = "50000000-0000-0000-0000-000000000001"; // Công sửa chữa 1.500.000, VAT 8%
const PS_LAMP = "50000000-0000-0000-0000-000000000003"; // Đèn Halogen 850.000, VAT 10%

test("Quy trình báo giá: khách hàng → báo giá → dòng → tổng tiền → lưu nháp → gửi duyệt → duyệt → in", async ({ page }) => {
  test.setTimeout(120_000);
  page.on("dialog", (d) => d.accept());
  const name = `Bệnh viện E2E ${Date.now()}`;
  await login(page, "kinhdoanh1@triduc.vn");

  // 1. Thêm khách hàng
  await page.goto("/khach-hang", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Thêm khách hàng" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.locator("input[name='name']").fill(name);
  await dlg.locator("input[name='tax_code']").fill("0101234567");
  await dlg.locator("input[name='contact_name']").fill("BS. Nguyễn Văn A");
  await dlg.getByRole("button", { name: "Thêm khách hàng" }).click();
  await expect(dlg).toBeHidden();
  await page.getByText(name).locator("visible=true").first().click();
  await page.waitForURL(/\/khach-hang\/[0-9a-f-]{36}$/);

  // 2. Lập báo giá từ khách hàng, thêm 2 dòng, đổi số lượng -> tổng tính lại ngay
  await page.getByRole("link", { name: "Lập báo giá" }).click();
  await page.waitForURL(/\/bao-gia\/moi\?khach=/);
  await page.getByPlaceholder(/Báo giá máy phân tích/).fill("Sửa chữa và thay đèn máy sinh hóa");
  await expect(page.locator("input[aria-label='Người liên hệ'], label:has-text('Người liên hệ') input").first()).toHaveValue("BS. Nguyễn Văn A");
  const add = page.getByLabel("Thêm từ danh mục");
  await add.selectOption(PS_SC);
  await add.selectOption(PS_LAMP);
  await page.getByLabel("Dòng 2").getByLabel("Số lượng").fill("3");
  // 1.500.000 + 8% = 1.620.000; 3 × 850.000 + 10% = 2.805.000
  await expect(page.getByTestId("quote-total")).toHaveText(/4\.425\.000/);
  await expect(page.getByText("Bốn triệu bốn trăm hai mươi lăm nghìn đồng")).toBeVisible();
  // NVKD không sửa được đơn giá danh mục
  await expect(page.getByLabel("Dòng 1").getByLabel("Đơn giá")).toHaveAttribute("readonly", "");

  // 3. Lưu nháp -> trang chi tiết, tổng do máy chủ tính khớp
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await page.waitForURL(/\/bao-gia\/[0-9a-f-]{36}$/);
  const url = page.url();
  await expect(page.getByText("Nháp").first()).toBeVisible();
  await expect(page.locator("main")).toContainText("4.425.000");

  // 4. Gửi duyệt; NVKD khác không xem được
  await page.getByRole("button", { name: "Gửi duyệt" }).click();
  await expect(page.getByText("Chờ duyệt").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Duyệt" })).toHaveCount(0);

  // 5. Trưởng bộ phận duyệt
  await page.context().clearCookies();
  await login(page, "truongkd@triduc.vn");
  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Duyệt", exact: true }).click();
  await expect(page.getByText("Đã duyệt").first()).toBeVisible();

  // 6. Bản in A4 từ dữ liệu đã lưu
  await page.goto(url.replace("/bao-gia/", "/in/bao-gia/"), { waitUntil: "networkidle" });
  const sheet = page.locator("article.quote");
  await expect(sheet).toContainText("Bảng báo giá");
  await expect(sheet).toContainText(name);
  await expect(sheet).toContainText("4.425.000");
  await expect(sheet).toContainText("Bốn triệu bốn trăm hai mươi lăm nghìn đồng");
  await expect(sheet).toContainText("110002783189");
  await expect(sheet).not.toContainText("BẢN NHÁP");

  // 7. NVKD khác không mở được báo giá này
  await page.context().clearCookies();
  await login(page, "kinhdoanh2@triduc.vn");
  await page.goto(url, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Sửa chữa và thay đèn máy sinh hóa");
});
