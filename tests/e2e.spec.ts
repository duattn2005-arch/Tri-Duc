import { test, expect } from "@playwright/test";

test.describe("Authentication Flows", () => {
  test("Login page loads with correct branding and links", async ({ page }) => {
    await page.goto("/dang-nhap");
    await expect(page.locator("text=Đăng nhập")).toBeVisible();
    await expect(page.locator("input[name='email']")).toBeVisible();
    await expect(page.locator("input[name='password']")).toBeVisible();
    await expect(page.locator("a[href='/quen-mat-khau']")).toBeVisible();
    await expect(page.locator("a[href='/dang-ky']")).toBeVisible();
  });

  test("Forgot password page displays correctly with Vietnamese text", async ({ page }) => {
    await page.goto("/quen-mat-khau");
    await expect(page.locator("h1")).toContainText("Quên mật khẩu");
    await expect(page.locator("input[name='phone']").first()).toBeVisible();
    await expect(page.locator("input[name='code']").first()).toBeVisible();
  });

  test("Register page displays correctly with technician role guidance", async ({ page }) => {
    await page.goto("/dang-ky");
    await expect(page.locator("h1")).toContainText("Đăng ký tài khoản kỹ thuật viên");
    await expect(page.locator("input[name='full_name']")).toBeVisible();
    await expect(page.locator("input[name='phone']")).toBeVisible();
    await expect(page.locator("input[name='password']")).toBeVisible();
  });

  test("Login with invalid password shows Vietnamese error", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "admin@triduc.vn");
    await page.fill("input[name='password']", "SaiMatKhau123");
    await page.click("button[type='submit']");
    await expect(page.locator("text=Số điện thoại/email hoặc mật khẩu không đúng")).toBeVisible({ timeout: 5000 });
  });
});

test.describe("Role-based Navigation & Access Control", () => {
  test("Admin sees full management menu", async ({ page }, testInfo) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "admin@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    if (testInfo.project.name.includes("Desktop")) {
      const asideNav = page.locator("aside nav[aria-label='Điều hướng chính']");
      // Sidebar chỉ mở 1 nhóm: mở từng nhóm rồi kiểm mục
      for (const [group, hrefs] of [["Vận hành", ["/bao-tri"]], ["Thiết bị & QR", ["/phan-quyen", "/lich-su-quet"]], ["Hệ thống", ["/ky-thuat-vien"]]] as const) {
        const btn = asideNav.getByRole("button", { name: group });
        if ((await btn.getAttribute("aria-expanded")) !== "true") await btn.click();
        for (const h of hrefs) await expect(asideNav.locator(`a[href='${h}']`)).toBeVisible();
      }
    } else {
      // Mobile: check main navigation
      const bottom = page.locator("nav[aria-label='Điều hướng nhanh']");
      await expect(bottom.locator("a[href='/phieu']")).toBeVisible();
      await expect(bottom.locator("a[href='/quet']")).toBeVisible();
    }
  });

  test("Technician (KTV1) only sees allowed menu items", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "ktv1@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    // Verify technician does NOT see admin-only nav links
    await expect(page.locator("a[href='/phan-quyen']")).toHaveCount(0);
    await expect(page.locator("a[href='/ky-thuat-vien']")).toHaveCount(0);
    await expect(page.locator("a[href='/bao-tri']")).toHaveCount(0);
    await expect(page.locator("a[href='/lich-su-quet']")).toHaveCount(0);
  });

  test("Technician accessing restricted URLs directly gets redirected", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "ktv1@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    // Try navigating to restricted routes
    await page.goto("/phan-quyen");
    await expect(page).toHaveURL("http://localhost:3000/");

    await page.goto("/ky-thuat-vien");
    await expect(page).toHaveURL("http://localhost:3000/");

    await page.goto("/bao-tri");
    await expect(page).toHaveURL("http://localhost:3000/");

    await page.goto("/lich-su-quet");
    await expect(page).toHaveURL("http://localhost:3000/");

    await page.goto("/thiet-bi/tem");
    await expect(page).toHaveURL("http://localhost:3000/thiet-bi");
  });
});

// Mã phiếu sinh theo tháng (PSC-YYMM-…), nên nhận diện phiếu seed bằng ID cố định trong link
const T1 = 'href="/phieu/30000000-0000-0000-0000-000000000001"'; // giao KTV1
const T3 = 'href="/phieu/30000000-0000-0000-0000-000000000003"'; // giao KTV2

test.describe("Technician Ticket Scoping & Isolation", () => {
  test("KTV1 sees own assigned ticket but not KTV2 tickets", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "ktv1@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    await page.goto("/phieu");
    const content = await page.content();
    expect(content).toContain(T1);
    expect(content).not.toContain(T3);
  });

  test("KTV2 sees own assigned ticket but not KTV1 tickets", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "ktv2@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    await page.goto("/phieu");
    const content = await page.content();
    expect(content).toContain(T3);
    expect(content).not.toContain(T1);
  });
});

test.describe("QR Scanner & Manual Entry Fallback", () => {
  test("Scanner page shows camera guidance and manual code input", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "ktv1@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    await page.goto("/quet");
    await expect(page.locator("text=Đưa mã QR trên tem thiết bị vào khung")).toBeVisible();
    await expect(page.locator("text=Nhập mã thủ công (dự phòng)")).toBeVisible();

    const manualInput = page.locator("input[placeholder*='TB-0001']");
    await expect(manualInput).toBeVisible();

    // Test invalid code
    await manualInput.fill("TB-9999");
    await page.click("button:has-text('Xác nhận')");
    await expect(page.locator("text=Không tìm thấy thiết bị")).toBeVisible();

    // Test valid code
    await manualInput.fill("TB-0001");
    await page.click("button:has-text('Xác nhận')");
    await expect(page.locator("text=Máy thở Servo-u")).toBeVisible();
    await expect(page.locator("button:has-text('Check-in')")).toBeVisible();
    await expect(page.locator("button:has-text('Check-out')")).toBeVisible();
  });
});

test.describe("Schedule Calendar & Responsive Layout", () => {
  test("Calendar includes Day filter tab", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "admin@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    await page.goto("/lich");
    const calNav = page.locator("nav[aria-label='Kiểu xem lịch']");
    await expect(calNav.locator("a", { hasText: /^Ngày$/ })).toBeVisible();
    await expect(calNav.locator("a", { hasText: /^Tuần$/ })).toBeVisible();
    await expect(calNav.locator("a", { hasText: /^Tháng$/ })).toBeVisible();
    await expect(calNav.locator("a", { hasText: /^Quý$/ })).toBeVisible();
    await expect(calNav.locator("a", { hasText: /^Năm$/ })).toBeVisible();
    await expect(calNav.locator("a", { hasText: /^Tùy chọn$/ })).toBeVisible();
  });

  test("Print QR tags view renders printable barcodes", async ({ page }) => {
    await page.goto("/dang-nhap");
    await page.fill("input[name='email']", "admin@triduc.vn");
    await page.fill("input[name='password']", "TriDuc@123");
    await page.click("button[type='submit']");
    await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));

    await page.goto("/thiet-bi/tem?ids=20000000-0000-0000-0000-000000000001");
    await expect(page.locator("text=TB-0001")).toBeVisible();
    await expect(page.locator("text=Máy thở Servo-u")).toBeVisible();
  });
});
