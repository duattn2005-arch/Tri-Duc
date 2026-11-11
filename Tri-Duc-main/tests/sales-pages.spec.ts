import { test, expect, type Page } from "@playwright/test";

// Các trang kinh doanh: Khách hàng, Hàng hóa & dịch vụ, Báo giá (nhân bản/phiên bản/lọc), Cài đặt báo giá
async function login(page: Page, email: string) {
  await page.context().clearCookies();
  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
  await page.waitForLoadState("networkidle");
}

const uid = () => `${Date.now()}${Math.floor(Math.random() * 1000)}`;
const visibleDialog = (page: Page, name: string | RegExp) => page.getByRole("dialog", { name }).locator("visible=true");

// Nút trong cột "Thao tác": máy tính nằm trong dòng bảng, điện thoại nằm trong menu "⋯" của thẻ
async function rowAction(page: Page, rowText: string, button: string) {
  if (page.viewportSize()!.width >= 1024) {
    await page.locator("tr", { hasText: rowText }).getByRole("button", { name: button }).click();
  } else {
    await page.locator(".card", { hasText: rowText }).locator("visible=true").first().getByRole("button", { name: "Thao tác" }).click();
    await visibleDialog(page, "Thao tác").getByRole("button", { name: button }).click();
  }
}

test("Khách hàng: thêm, kiểm MST, tìm, sửa SĐT, ghi lịch sử liên hệ", async ({ page }) => {
  const name = `Phòng khám Test ${uid()}`;
  await login(page, "kinhdoanh1@triduc.vn");
  await page.goto("/khach-hang", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "Thêm khách hàng" }).click();
  const dlg = visibleDialog(page, "Thêm khách hàng");
  await dlg.locator("input[name='name']").fill(name);
  await dlg.locator("select[name='kind']").selectOption("phong_kham");
  await dlg.locator("input[name='tax_code']").fill("123");
  await dlg.getByRole("button", { name: "Thêm khách hàng" }).click();
  await expect(dlg.getByRole("alert")).toHaveText("Mã số thuế gồm 10 số (hoặc 10 số-3 số)");
  await dlg.locator("input[name='tax_code']").fill("0312345678");
  await dlg.getByRole("button", { name: "Thêm khách hàng" }).click();
  await expect(dlg).toHaveCount(0);

  // Tìm theo tên
  await page.getByRole("searchbox").fill(name);
  await page.waitForURL(/[?&]q=/);
  await expect(page.getByText(name).locator("visible=true")).toHaveCount(1);
  await page.getByText(name).locator("visible=true").click();
  await page.waitForURL(/\/khach-hang\/[0-9a-f-]{36}$/);
  await expect(page.locator("h1")).toHaveText(name);

  // Sửa số điện thoại
  await page.getByRole("button", { name: "Sửa" }).click();
  const edit = visibleDialog(page, "Sửa khách hàng");
  await edit.locator("input[name='phone']").fill("0987 654 321");
  await edit.getByRole("button", { name: "Lưu" }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole("link", { name: "0987 654 321" })).toBeVisible();

  // Lịch sử liên hệ
  const note = `Gọi điện hỏi nhu cầu bảo trì ${uid()}`;
  await page.getByLabel("Nội dung").fill(note);
  await page.getByRole("button", { name: "Ghi lại" }).click();
  await expect(page.getByText(note)).toBeVisible();
});

test("Hàng hóa & dịch vụ: NVKD chỉ xem; trưởng bộ phận thêm, sửa giá, hiện trong form báo giá", async ({ page }) => {
  const code = `E2E-${uid()}`;
  await login(page, "kinhdoanh1@triduc.vn");
  await page.goto("/hang-hoa", { waitUntil: "networkidle" });
  await expect(page.getByText("Công sửa chữa thiết bị").locator("visible=true").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Thêm hàng hóa" })).toHaveCount(0);

  await login(page, "truongkd@triduc.vn");
  await page.goto("/hang-hoa", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Thêm hàng hóa" }).click();
  const add = visibleDialog(page, "Thêm hàng hóa / dịch vụ");
  await add.locator("input[name='code']").fill(code);
  await add.locator("input[name='name']").fill(`Bo mạch nguồn ${code}`);
  await add.locator("input[name='unit']").fill("Cái");
  await add.locator("input[name='price']").fill("1200000");
  await add.locator("select[name='vat_rate']").selectOption("10");
  await add.getByRole("button", { name: "Thêm", exact: true }).click();
  await expect(add).toHaveCount(0);
  await expect(page.getByText(code).locator("visible=true").first()).toBeVisible();

  await rowAction(page, code, "Sửa");
  const edit = visibleDialog(page, "Sửa hàng hóa / dịch vụ");
  await edit.locator("input[name='price']").fill("2500000");
  await edit.getByRole("button", { name: "Lưu" }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.locator("tr, .card", { hasText: code }).locator("visible=true").first()).toContainText("2.500.000");

  await page.goto("/bao-gia/moi", { waitUntil: "networkidle" });
  await expect(page.getByLabel("Thêm từ danh mục").locator("option", { hasText: code })).toContainText("2.500.000");
});

test("Báo giá: dòng tự do có CK + VAT, nhân bản, phiên bản mới sau khi duyệt, lọc theo trạng thái", async ({ page }) => {
  test.setTimeout(150_000);
  page.on("dialog", (d) => d.accept());
  await login(page, "truongkd@triduc.vn");
  await page.goto("/bao-gia/moi", { waitUntil: "networkidle" });
  await page.locator("select:has(option:text('Chọn khách hàng…'))").selectOption({ index: 1 });
  await page.getByPlaceholder(/Báo giá máy phân tích/).fill(`Báo giá dòng tự do ${uid()}`);
  await page.getByRole("button", { name: "Thêm dòng tự do" }).click();
  const line = page.getByLabel("Dòng 1");
  await line.getByLabel("Tên hàng").fill("Công hiệu chuẩn ngoài danh mục");
  await line.getByLabel("Số lượng").fill("2");
  await line.getByLabel("Đơn giá").fill("500000");
  await line.getByLabel("Chiết khấu phần trăm").fill("10");
  await line.getByLabel("Thuế VAT").selectOption("10");
  // 2 × 500.000 = 1.000.000; CK 10% = 100.000; VAT 10% của 900.000 = 90.000; tổng 990.000
  await expect(page.getByTestId("quote-total")).toHaveText(/990\.000/);
  await page.getByRole("button", { name: "Lưu nháp" }).click();
  await page.waitForURL(/\/bao-gia\/[0-9a-f-]{36}$/);
  const url = page.url();
  const code = (await page.locator("p span.font-mono").first().innerText()).trim();
  expect(code).toMatch(/^BG-\d{4}-\d{4}$/);
  await expect(page.locator("main")).toContainText("990.000");

  // Nhân bản -> mã mới, mở form sửa
  await page.getByRole("button", { name: "Nhân bản" }).click();
  await page.waitForURL(/\/bao-gia\/[0-9a-f-]{36}\/sua$/);
  const cloneCode = await page.locator("input[readonly].font-mono").inputValue();
  expect(cloneCode).toMatch(/^BG-\d{4}-\d{4}$/);
  expect(cloneCode).not.toBe(code);
  await expect(page.getByTestId("quote-total")).toHaveText(/990\.000/);

  // Gửi duyệt -> admin duyệt -> phiên bản mới = <mã>-V2
  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Gửi duyệt" }).click();
  await expect(page.getByText("Chờ duyệt").first()).toBeVisible();
  await login(page, "admin@triduc.vn");
  await page.goto(url, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Duyệt", exact: true }).click();
  await expect(page.getByText("Đã duyệt").first()).toBeVisible();
  await page.getByRole("button", { name: "Phiên bản mới" }).click();
  await page.waitForURL(/\/bao-gia\/[0-9a-f-]{36}\/sua$/);
  await expect(page.locator("input[readonly].font-mono")).toHaveValue(`${code}-V2`);

  // Lọc theo trạng thái: chỉ còn báo giá "Đã duyệt"
  await page.goto("/bao-gia", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  const filter = visibleDialog(page, "Bộ lọc");
  await filter.locator("select[name='trang_thai']").selectOption("approved");
  await filter.getByRole("button", { name: "Áp dụng" }).click();
  await page.waitForURL(/trang_thai=approved/);
  const main = page.locator("main");
  await expect(main.getByText(code, { exact: true }).locator("visible=true")).toHaveCount(1);
  expect(await main.getByText("Đã duyệt", { exact: true }).locator("visible=true").count()).toBeGreaterThan(0);
  for (const other of ["Nháp", "Chờ duyệt", "Đã gửi khách", "Bị từ chối"]) {
    await expect(main.getByText(other, { exact: true }).locator("visible=true"), other).toHaveCount(0);
  }
});

test("Cài đặt báo giá: admin đổi số điện thoại, bản in dùng số mới; NVKD không vào được", async ({ page }) => {
  await login(page, "kinhdoanh1@triduc.vn");
  await page.goto("/cai-dat-bao-gia");
  await expect(page).not.toHaveURL(/cai-dat-bao-gia/);

  await login(page, "admin@triduc.vn");
  await page.goto("/bao-gia", { waitUntil: "networkidle" });
  const href = await page.locator("a[href^='/bao-gia/']:not([href$='/moi']):not([href$='/sua'])").first().getAttribute("href");
  expect(href).toBeTruthy();
  await page.goto("/cai-dat-bao-gia", { waitUntil: "networkidle" });
  const phone = page.locator("input[name='company.phone']");
  const before = await phone.inputValue();
  const next = `0911.${uid().slice(-6)}`;
  try {
    await phone.fill(next);
    await page.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(page.getByText("Đã lưu cài đặt báo giá")).toBeVisible();
    await page.goto(`/in${href}`, { waitUntil: "networkidle" });
    await expect(page.locator("article.quote")).toContainText(`Tel: ${next}`);
  } finally {
    // Trả lại số cũ để không ảnh hưởng kiểm thử khác
    await page.goto("/cai-dat-bao-gia", { waitUntil: "networkidle" });
    await page.locator("input[name='company.phone']").fill(before);
    await page.getByRole("button", { name: "Lưu cài đặt" }).click();
    await expect(page.getByText("Đã lưu cài đặt báo giá")).toBeVisible();
  }
});
