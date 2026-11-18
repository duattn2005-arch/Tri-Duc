import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import writeXlsxFile from "write-excel-file/node";

// TRÍ ĐỨC ONE: các trang công nợ, kế toán, XNK, giao hàng, đề nghị kỹ thuật, kế hoạch/dự án/bảng giá, hệ thống
const login = async (page: Page, email: string) => {
  await page.goto("/dang-nhap");
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
};

const adminPages: [string, string][] = [
  ["/cong-no", "Công nợ & đối chiếu"], ["/ke-toan", "Tổng quan kế toán"], ["/ke-toan/phai-thu", "Hóa đơn phải thu"], ["/ke-toan/phai-tra", "Hóa đơn phải trả"],
  ["/ke-toan/thu-chi", "Phiếu thu / chi"], ["/ke-toan/so-quy", "Sổ quỹ"], ["/ke-toan/de-nghi", "Đề nghị chuyển khoản / giải ngân"], ["/ke-toan/khoan-vay", "Khoản vay"],
  ["/ke-toan/han-muc", "Hạn mức ngân hàng"], ["/xnk", "Tổng quan xuất nhập khẩu"], ["/xnk/po", "Đơn hàng nhập (PO)"], ["/xnk/ke-hoach", "Kế hoạch nhập hàng"], ["/xnk/san-pham-moi", "Sản phẩm mới"],
  ["/giao-hang", "Danh sách gửi hàng"], ["/giao-hang/nha-xe", "Nhà xe"], ["/giao-hang/bao-cao", "Báo cáo gửi hàng"], ["/de-nghi-ky-thuat", "Đề nghị kỹ thuật"],
  ["/bao-cao-ky-thuat", "Báo cáo kỹ thuật"], ["/ke-hoach-cong-tac", "Kế hoạch công tác"], ["/du-an", "Dự án"], ["/bang-gia", "Bảng giá & thưởng"],
  ["/bang-thuong", "Bảng thưởng tháng"], ["/phan-quyen-phan-he", "Phân quyền phân hệ"], ["/nhat-ky", "Nhật ký thao tác"], ["/sao-luu", "Nhập / xuất dữ liệu"],
];

test.describe("TRÍ ĐỨC ONE", () => {
  test("Admin mở được mọi trang mới, không lỗi", async ({ page }) => {
    test.setTimeout(240000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await login(page, "admin@triduc.vn");
    for (const [path, title] of adminPages) {
      await page.goto(path);
      await expect(page.locator("h1").first(), path).toHaveText(title);
      await expect(page.getByText("Không tải được trang"), path).toHaveCount(0);
    }
    await page.goto("/in/doi-chieu");
    await expect(page.getByRole("button", { name: /In \/ Lưu PDF/ })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("KTV không vào được kế toán, vào được đề nghị kỹ thuật", async ({ page }) => {
    await login(page, "ktv1@triduc.vn");
    await page.goto("/ke-toan");
    await expect(page).not.toHaveURL(/ke-toan/);
    await page.goto("/de-nghi-ky-thuat");
    await expect(page.locator("h1").first()).toHaveText("Đề nghị kỹ thuật");
  });

  test("Thủ kho vào được giao hàng", async ({ page }) => {
    await login(page, "thukho@triduc.vn");
    await page.goto("/giao-hang");
    await expect(page.locator("h1").first()).toHaveText("Danh sách gửi hàng");
  });

  test("Hóa đơn → thu tiền → công nợ; nhập Excel; duyệt đề nghị", async ({ page }, info) => {
    test.skip(!info.project.name.includes("Desktop"), "luồng nhập liệu chạy trên máy tính");
    test.setTimeout(180000);
    await login(page, "admin@triduc.vn");
    const sheet = page.locator("[role='dialog']");
    // Hóa đơn phải thu (số + số tiền khác nhau mỗi lần chạy vì DB giữ dữ liệu)
    const no = `E2E-${Date.now()}`, amount = 1_000_000 + Math.floor(Math.random() * 900) * 1000, paid = 234_000;
    const vnd = (n: number) => n.toLocaleString("vi-VN");
    await page.goto("/ke-toan/phai-thu?tao=1");
    await sheet.locator("select[name='customer_id']").selectOption({ index: 1 });
    const customer = (await sheet.locator("select[name='customer_id'] option:checked").textContent())!.split(" · ")[1];
    await sheet.locator("input[name='invoice_no']").fill(no);
    await sheet.locator("input[name='amount']").fill(String(amount));
    await sheet.getByRole("button", { name: "Thêm" }).click();
    await expect(page.getByText("Đã thêm hóa đơn phải thu")).toBeVisible();
    await page.getByPlaceholder(/Tìm/).first().fill(no);
    await page.keyboard.press("Enter");
    await expect(page.locator("table").getByText(no)).toBeVisible();
    // Thu tiền: phiếu thu điền sẵn hóa đơn + số còn nợ
    await page.locator("table").getByRole("link", { name: "Thu tiền" }).first().click();
    await expect(sheet.locator("input[name='amount']")).toHaveValue(String(amount));
    await sheet.locator("input[name='amount']").fill(String(paid));
    await sheet.getByRole("button", { name: "Thêm" }).click();
    await expect(page.getByText("Đã thêm phiếu thu/chi")).toBeVisible();
    // Còn nợ của hóa đơn = số tiền - đã thu
    await page.goto(`/ke-toan/phai-thu?q=${no}`);
    await expect(page.locator("table tbody tr").filter({ hasText: no })).toContainText(vnd(amount - paid));
    // Công nợ tháng này có khách
    await page.goto(`/cong-no?q=${encodeURIComponent(customer)}`);
    const row = page.locator("table tbody tr").filter({ hasText: customer }).first();
    await expect(row).toContainText("Còn nợ");
    // Biên bản đối chiếu của khách
    await page.goto(`/in/doi-chieu?kh=${await row.getByRole("link", { name: /In biên bản/ }).getAttribute("href").then((h) => new URL(h!, "http://x").searchParams.get("kh"))}`);
    await expect(page.getByText("Biên bản đối chiếu công nợ")).toBeVisible();
    await expect(page.getByText(vnd(amount)).first()).toBeVisible();

    // Nhập Excel nhà xe theo mẫu
    const file = test.info().outputPath("nha-xe.xlsx");
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await writeXlsxFile([[{ value: "Tên nhà xe *" }, { value: "Điện thoại" }, { value: "Tuyến" }], [{ value: `Nhà xe ${no}` }, { value: "0900000000" }, { value: "HN - HP" }]]).toFile(file);
    await page.goto("/giao-hang/nha-xe");
    await page.locator("input[type='file'][accept='.xlsx']").setInputFiles(file);
    await expect(page.getByText("Đã nhập 1 dòng")).toBeVisible();
    await expect(page.locator("table").getByText(`Nhà xe ${no}`)).toBeVisible();

    // Đề nghị kỹ thuật do KTV lập -> chờ duyệt; quản lý duyệt
    await page.context().clearCookies();
    await login(page, "ktv1@triduc.vn");
    await page.goto("/de-nghi-ky-thuat?tao=1&loai=sua_ngoai");
    await sheet.locator("textarea[name='content']").fill(`Gửi sửa bo nguồn ${no}`);
    await sheet.getByRole("button", { name: "Thêm" }).click();
    await expect(page.getByText("Đã thêm đề nghị")).toBeVisible();
    await expect(page.locator("table tbody tr").filter({ hasText: `Gửi sửa bo nguồn ${no}` })).toContainText("Chờ duyệt");
    await page.context().clearCookies();
    await login(page, "quanly@triduc.vn");
    await page.goto("/de-nghi-ky-thuat?trang_thai=pending");
    const req = page.locator("table tbody tr").filter({ hasText: `Gửi sửa bo nguồn ${no}` });
    await req.getByRole("button", { name: "Duyệt" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Đã duyệt" })).toBeVisible();
    await page.goto("/de-nghi-ky-thuat");
    await expect(page.locator("table tbody tr").filter({ hasText: `Gửi sửa bo nguồn ${no}` })).toContainText("Đã duyệt");
  });
});
