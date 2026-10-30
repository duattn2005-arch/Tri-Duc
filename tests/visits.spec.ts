import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
  await page.waitForLoadState("networkidle");
}

test("Quy trình Đi viện: tạo báo cáo → 2 nhu cầu → chuyển thành cơ hội & phiếu SC → hoàn tất → in → phân quyền", async ({ page }) => {
  test.setTimeout(120_000);
  await login(page, "kinhdoanh1@triduc.vn");

  // 1. Vào danh sách Đi viện
  await page.goto("/di-vien", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Đi viện (Báo cáo)" })).toBeVisible();

  // 2. Mở form thêm mới
  await page.getByRole("link", { name: "Báo cáo đi viện" }).first().click();
  await page.waitForURL("/di-vien/moi");

  // Điền form
  // Bước 1: Chọn khách hàng
  const custSelect = page.locator("select").first();
  await custSelect.selectOption({ index: 1 });

  // Bước 2: Người tiếp đón
  await page.fill("input[placeholder*='Khoa Xét nghiệm']", "Khoa Hóa sinh");
  await page.fill("input[placeholder*='BS. Nguyễn Văn A']", "BS. Lê Văn Tuấn");
  await page.fill("input[placeholder*='09xx']", "0912345678");

  // Bước 3: Nội dung
  await page.locator("textarea[placeholder*='Nội dung đã trao đổi']").fill("Gặp BS. Tuấn khảo sát hiện trạng máy xét nghiệm và tư vấn nâng cấp");

  // Bước 5: Thêm nhu cầu
  // Nhu cầu 1: Mua máy mới
  await page.getByRole("button", { name: "Thêm nhu cầu" }).click();
  const need1Desc = page.locator("textarea[placeholder*='Mô tả chi tiết nhu cầu']").first();
  await need1Desc.fill("Cần đầu tư thêm 01 máy miễn dịch tự động công suất cao");

  // Thêm nhu cầu 2: Sửa chữa
  await page.getByRole("button", { name: "Thêm nhu cầu" }).click();
  const needKinds = page.locator("select").filter({ hasText: "Mua máy mới" });
  await needKinds.nth(1).selectOption("sua_chua");
  const need2Desc = page.locator("textarea[placeholder*='Mô tả chi tiết nhu cầu']").nth(1);
  await need2Desc.fill("Kim hút mẫu máy sinh hóa bị cong nhẹ cần nắn hoặc thay thế");

  // Lưu nháp
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await page.waitForURL(/\/di-vien\/[0-9a-f-]{36}$/);
  const detailUrl = page.url();

  await expect(page.locator("main")).toContainText("Nháp");
  await expect(page.locator("main")).toContainText("Khoa Hóa sinh");
  await expect(page.locator("main")).toContainText("BS. Lê Văn Tuấn");
  await expect(page.locator("main")).toContainText("Cần đầu tư thêm 01 máy miễn dịch tự động công suất cao");
  await expect(page.locator("main")).toContainText("Kim hút mẫu máy sinh hóa bị cong nhẹ cần nắn hoặc thay thế");

  // 3. Chuyển nhu cầu 1 thành cơ hội
  await page.getByRole("button", { name: "Tạo cơ hội" }).first().click();
  await expect(page.getByText("Đã tạo cơ hội").first()).toBeVisible();

  // 4. Chuyển nhu cầu 2 thành phiếu sửa chữa
  await page.getByRole("button", { name: "Yêu cầu sửa chữa" }).first().click();
  await expect(page.getByText("Đã tạo phiếu sửa chữa").first()).toBeVisible();

  // 5. Chỉnh sửa và Hoàn tất báo cáo
  await page.getByRole("link", { name: "Chỉnh sửa" }).click();
  await page.waitForURL(/\/di-vien\/[0-9a-f-]{36}\/sua$/);
  await page.getByRole("button", { name: "Hoàn tất báo cáo" }).click();
  await page.waitForURL(detailUrl);
  await expect(page.locator("main")).toContainText("Đã hoàn tất");

  // 6. Xem trang in A4
  const id = detailUrl.split("/").pop();
  await page.goto(`/in/di-vien/${id}`, { waitUntil: "networkidle" });
  await expect(page.getByText("PHIẾU BÁO CÁO ĐI VIỆN")).toBeVisible();
  await expect(page.locator("body")).toContainText("Khoa Hóa sinh");
  await expect(page.getByRole("button", { name: "In phiếu" })).toBeVisible();

  // 7. Kỹ thuật viên không có quyền vào /di-vien -> bị redirect về /
  await page.context().clearCookies();
  await login(page, "ktv1@triduc.vn");
  await page.goto("/di-vien", { waitUntil: "networkidle" });
  await page.waitForURL((u) => u.pathname === "/");
  expect(page.url()).not.toContain("/di-vien");
});

