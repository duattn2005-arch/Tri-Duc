import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
  await page.waitForLoadState("networkidle");
}

test("Admin mở Báo cáo kinh doanh: có tổng hợp, theo nhân viên, nút xuất Excel, không có doanh thu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await login(page, "admin@triduc.vn");
  await page.goto("/bao-cao-kinh-doanh", { waitUntil: "networkidle" });
  await expect(page.locator("h1")).toContainText("Báo cáo kinh doanh");
  for (const t of ["Số báo giá", "Tổng giá trị", "Giá trị khách chấp nhận", "Tỷ lệ chuyển đổi", "Theo nhân viên lập", "Theo khách hàng"]) {
    await expect(page.getByText(t).first()).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "Xuất Excel" })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Doanh thu");
  // Lọc khoảng ngày không có báo giá -> 0
  await page.goto("/bao-cao-kinh-doanh?tu=2020-01-01&den=2020-01-31", { waitUntil: "networkidle" });
  await expect(page.getByText("Số báo giá").locator("..")).toContainText("0");
  expect(errors).toEqual([]);
});

test("Nhân viên KD không thấy bảng theo nhân viên; kỹ thuật viên bị chuyển khỏi báo cáo", async ({ page }) => {
  await login(page, "kinhdoanh1@triduc.vn");
  await page.goto("/bao-cao-kinh-doanh", { waitUntil: "networkidle" });
  await expect(page.locator("h1")).toContainText("Báo cáo kinh doanh");
  await expect(page.getByText("Theo nhân viên lập")).toHaveCount(0);
  await page.context().clearCookies();
  await login(page, "ktv1@triduc.vn");
  await page.goto("/bao-cao-kinh-doanh");
  await expect(page).not.toHaveURL(/bao-cao-kinh-doanh/);
});
