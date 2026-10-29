import { test, expect, type Page } from "@playwright/test";

async function login(page: Page, email: string) {
  await page.goto("/dang-nhap", { waitUntil: "networkidle" });
  await page.fill("input[name='email']", email);
  await page.fill("input[name='password']", "TriDuc@123");
  await page.click("button[type='submit']");
  await page.waitForURL((url) => !url.pathname.includes("/dang-nhap"));
  await page.waitForLoadState("networkidle");
}

test("Cơ hội kinh doanh: tạo, đổi trạng thái, NVKD khác không thấy", async ({ page }) => {
  test.setTimeout(120_000);
  const name = `Mua máy sinh hóa E2E ${Date.now()}`;
  await login(page, "kinhdoanh1@triduc.vn");
  await page.goto("/co-hoi", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Thêm cơ hội" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.locator("input[name='name']").fill(name);
  await dlg.locator("select[name='customer_id']").selectOption({ index: 1 });
  await dlg.locator("input[name='expected_value']").fill("700000000");
  await dlg.getByRole("button", { name: "Thêm cơ hội" }).click();
  await expect(dlg).toBeHidden();

  await page.getByText(name).locator("visible=true").first().click();
  await page.waitForURL(/\/co-hoi\/[0-9a-f-]{36}$/);
  const url = page.url();
  await expect(page.locator("main")).toContainText("700.000.000");
  await page.getByRole("button", { name: "Đổi trạng thái" }).click();
  await page.getByRole("dialog").locator("select[name='stage']").selectOption("dam_phan");
  await page.getByRole("dialog").locator("textarea[name='note']").fill("Khách hẹn chốt tuần sau");
  await page.getByRole("dialog").getByRole("button", { name: "Cập nhật" }).click();
  await expect(page.locator("main")).toContainText("Mới → Đàm phán: Khách hẹn chốt tuần sau");
  await expect(page.getByRole("link", { name: "Chuyển thành báo giá" })).toHaveAttribute("href", /\/bao-gia\/moi\?khach=.+&co_hoi=/);

  await page.goto("/co-hoi?trang_thai=dam_phan", { waitUntil: "networkidle" });
  await expect(page.getByText(name).locator("visible=true").first()).toBeVisible();

  await page.context().clearCookies();
  await login(page, "kinhdoanh2@triduc.vn");
  await page.goto("/co-hoi", { waitUntil: "networkidle" });
  await expect(page.locator("body")).not.toContainText(name);
  await page.goto(url, { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
});
