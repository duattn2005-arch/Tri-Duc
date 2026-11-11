import { test, expect, type Page } from "@playwright/test";

// Giao diện mới: điều hướng, Tổng quan khớp dữ liệu seed, bảng lệnh Ctrl K, theme, đăng xuất, không lỗi console
async function login(page: Page, email: string) {
  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
  await page.waitForLoadState("networkidle"); // chờ hydrate xong mới bấm phím tắt/nút
}

// Lỗi môi trường không thuộc app (Realtime cần server websocket của Supabase)
const ignorable = (t: string) => t.includes("realtime/v1");

test.describe("Giao diện & điều hướng", () => {
  test("Mọi trang trong menu mở được, không trang trắng/404, không lỗi console", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error" && !ignorable(m.text())) errors.push(`${page.url()}: ${m.text().slice(0, 200)}`); });
    page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`));
    await login(page, "admin@triduc.vn");
    for (const path of ["/", "/phieu", "/lich", "/bao-tri", "/thiet-bi", "/quet", "/lich-su-quet", "/phan-quyen", "/ky-thuat-vien", "/thong-bao", "/dong-bo"]) {
      const res = await page.goto(path, { waitUntil: "networkidle" });
      expect(res?.status(), path).toBeLessThan(400);
      await expect(page.locator("h1").first(), path).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} cuộn ngang`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });

  test("Tổng quan: KPI và bảng phiếu khớp dữ liệu seed", async ({ page }) => {
    await login(page, "admin@triduc.vn");
    const kpi = (label: string | RegExp) => page.locator("a.card").filter({ has: page.locator("p", { hasText: label }) }).first();
    // Seed: 5 phiếu mở, 1 hoàn thành trong tháng, 6 thiết bị (1 không có phiếu mở)
    await expect(kpi("Phiếu đang mở")).toContainText("5", { timeout: 5000 });
    await expect(kpi(/^Hoàn thành T\d+$/)).toContainText("1");
    await expect(kpi("Thiết bị đang hoạt động")).toContainText("trên 6 thiết bị");
    await expect(kpi("Phiếu đang mở")).toHaveAttribute("href", "/phieu?trang_thai=mo");
    // Bảng phiếu gần đây: tab lọc + tìm kiếm
    const table = page.locator("section[aria-labelledby='recent-h']");
    const rows = table.locator("a[href^='/phieu/3']:visible");
    await expect(rows).toHaveCount(6);
    await table.getByRole("tab", { name: /Đang sửa/ }).click();
    await expect(rows).toHaveCount(1);
    await expect(table).toContainText("Máy thở");
    await table.getByRole("tab", { name: /Tất cả/ }).click();
    await table.getByLabel("Tìm trong phiếu gần đây").fill("sieu am");
    await expect(rows).toHaveCount(1);
  });

  test("Tạo phiếu mới từ Tổng quan mở form tạo phiếu", async ({ page }) => {
    await login(page, "admin@triduc.vn");
    await page.getByRole("link", { name: /Tạo phiếu mới|Tạo/ }).first().click();
    await page.waitForURL(/\/phieu\?tao=1/);
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("Bấm KPI lọc đúng danh sách phiếu", async ({ page }) => {
    await login(page, "admin@triduc.vn");
    await page.locator('a[href="/phieu?trang_thai=qua_han"]').first().click();
    await page.waitForURL(/trang_thai=qua_han/);
    await expect(page.locator("h1")).toContainText("Phiếu sửa chữa");
  });

  test("Ctrl K mở bảng lệnh và điều hướng tới trang", async ({ page }) => {
    await login(page, "admin@triduc.vn");
    await page.keyboard.press("Control+k");
    const dialog = page.getByRole("dialog", { name: "Tìm kiếm nhanh" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Từ khóa").fill("lich su");
    await page.keyboard.press("Enter");
    await page.waitForURL("**/lich-su-quet");
  });

  test("Đổi giao diện sáng/tối được nhớ sau khi tải lại", async ({ page }) => {
    await login(page, "admin@triduc.vn");
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.locator("button[aria-label^='Chuyển sang giao diện']:visible").first().click();
    const after = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(after).not.toBe(before);
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(after);
  });

  test("Kỹ thuật viên đăng nhập, thấy menu rút gọn, đăng xuất về trang đăng nhập", async ({ page }) => {
    await login(page, "ktv1@triduc.vn");
    await expect(page.locator("h1").first()).toContainText("Chào");
    await expect(page.locator("a[href='/ky-thuat-vien']")).toHaveCount(0);
    await page.locator("button[aria-label^='Tài khoản']:visible").first().click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.waitForURL(/\/dang-nhap/);
  });
});

test("Ctrl K: gõ mã phiếu rồi Enter thì tìm phiếu", async ({ page }) => {
  await login(page, "admin@triduc.vn");
  await page.keyboard.press("Control+k");
  await page.getByLabel("Từ khóa").fill("PSC-");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/phieu\?q=PSC-/);
});

test.describe("Bộ phận kinh doanh", () => {
  test("Nhân viên kinh doanh vào Tổng quan kinh doanh, không thấy và không mở được trang kỹ thuật", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await login(page, "kinhdoanh1@triduc.vn");
    await expect(page).toHaveURL(/\/kinh-doanh$/);
    await expect(page.locator("h1")).toContainText("Tổng quan kinh doanh");
    await expect(page.locator("a[href='/phieu']")).toHaveCount(0);
    await expect(page.locator("a[href='/quet']")).toHaveCount(0);
    for (const path of ["/", "/phieu", "/quet", "/phan-quyen", "/ky-thuat-vien"]) {
      await page.goto(path);
      await expect(page, path).toHaveURL(/\/kinh-doanh$/);
    }
    expect(errors).toEqual([]);
  });

  test("Kỹ thuật viên không vào được trang kinh doanh", async ({ page }) => {
    await login(page, "ktv1@triduc.vn");
    await expect(page.locator("a[href='/kinh-doanh']")).toHaveCount(0);
    await page.goto("/kinh-doanh");
    await expect(page).not.toHaveURL(/kinh-doanh/);
  });

  test("Admin thấy cả nhóm Kinh doanh và tạo được tài khoản vai trò kinh doanh", async ({ page }) => {
    await login(page, "admin@triduc.vn");
    await page.goto("/kinh-doanh");
    await expect(page.locator("h1")).toContainText("Tổng quan kinh doanh");
    await page.goto("/ky-thuat-vien");
    await expect(page.locator("h1")).toContainText("Nhân viên");
    await page.getByRole("button", { name: "Thêm tài khoản" }).click();
    const role = page.getByRole("dialog").locator("select[name='role']");
    await expect(role.locator("option[value='sales']")).toHaveText("Nhân viên kinh doanh");
    await expect(role.locator("option[value='sales_manager']")).toHaveText("Trưởng bộ phận kinh doanh");
  });
});

// Nút tạo mới nổi (.fab) phải nằm trong màn hình (từng bị đẩy khỏi màn hình do transform của animation tiêu đề)
test("Nút tạo mới nổi nằm trong màn hình và bấm được", async ({ page }) => {
  await login(page, "admin@triduc.vn");
  for (const path of ["/phieu", "/ky-thuat-vien"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    const box = await page.locator(".fab").first().boundingBox();
    const vh = page.viewportSize()!.height;
    expect(box && box.y >= 0 && box.y + box.height <= vh, `${path}: ${JSON.stringify(box)}`).toBeTruthy();
  }
  await page.locator(".fab").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
