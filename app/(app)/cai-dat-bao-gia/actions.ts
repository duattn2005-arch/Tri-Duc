"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { must, run } from "@/lib/action";
import { quoteFields } from "@/lib/quote-settings";
import { createClient } from "@/lib/supabase/server";

// Chỉ admin (RLS settings_write cũng chỉ cho admin ghi key company.* / quote.*)
export async function saveQuoteSettings(fd: FormData) {
  return run(async () => {
    await requireRole("admin");
    const rows = quoteFields.map((f) => ({ key: f.key, value: String(fd.get(f.key) ?? "").trim() }));
    const prefix = rows.find((r) => r.key === "quote.prefix")!.value;
    if (!/^[A-Za-zĐđ0-9.\-/]{1,12}$/.test(prefix)) throw new Error("Tiền tố mã báo giá: 1–12 ký tự chữ, số, dấu . - /");
    const days = Number(rows.find((r) => r.key === "quote.validity_days")!.value);
    if (!Number.isInteger(days) || days < 0 || days > 3650) throw new Error("Số ngày hiệu lực từ 0 đến 3650");
    const maxDisc = rows.find((r) => r.key === "quote.max_discount_sales")?.value;
    if (maxDisc !== undefined && maxDisc !== "") {
      const disc = Number(maxDisc);
      if (isNaN(disc) || disc < 0 || disc > 100) throw new Error("Chiết khấu tối đa từ 0 đến 100%");
    }
    const logo = rows.find((r) => r.key === "company.logo")?.value;
    if (logo && !/^https:\/\/[^\s"'<>]+$/.test(logo) && !/^\/api\/files\?p=branding%2F[\w.%-]+$/.test(logo)) throw new Error("Logo phải là đường dẫn https hoặc ảnh đã tải lên");
    const supabase = await createClient();
    must(await supabase.from("app_settings").upsert(rows, { onConflict: "key" }));
    revalidatePath("/cai-dat-bao-gia");
  });
}
