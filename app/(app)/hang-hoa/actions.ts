"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { must, run, str } from "@/lib/action";
import { productKindLabel } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

// Danh mục chỉ trưởng bộ phận KD/thủ kho/admin sửa (RLS ps_write cũng chặn)
export async function saveProduct(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "sales_manager", "warehouse");
    const code = str(fd, "code")?.toUpperCase(), name = str(fd, "name"), unit = str(fd, "unit");
    if (!code) throw new Error("Nhập mã hàng");
    if (!name) throw new Error("Nhập tên hàng hóa/dịch vụ");
    if (!unit) throw new Error("Nhập đơn vị tính");
    const kind = String(fd.get("kind"));
    if (!(kind in productKindLabel)) throw new Error("Loại không hợp lệ");
    const price = Number(String(fd.get("price") ?? "").replace(/\D/g, ""));
    if (!Number.isFinite(price) || price < 0 || price >= 1e12) throw new Error("Đơn giá không hợp lệ");
    const vat = str(fd, "vat_rate");
    const vat_rate = vat == null ? null : Number(vat);
    if (vat_rate != null && !(vat_rate >= 0 && vat_rate <= 100)) throw new Error("Thuế suất không hợp lệ");
    const row = { code, name, unit, kind, price, vat_rate, description: str(fd, "description"), active: fd.get("active") !== "off", updated_at: new Date().toISOString() };
    const supabase = await createClient();
    must(id ? await supabase.from("product_services").update(row).eq("id", id) : await supabase.from("product_services").insert(row));
    revalidatePath("/hang-hoa");
    revalidatePath("/kho", "layout");
  });
}
