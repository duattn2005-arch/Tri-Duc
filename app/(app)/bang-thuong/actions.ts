"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { must, run } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

export async function saveBonusRule(fd: FormData) {
  return run(async () => {
    await requireRole("admin");
    const days = Number(fd.get("days") || 0), pct = Number(fd.get("pct") || 0);
    if (!Number.isInteger(days) || days < 0 || days > 365) throw new Error("Số ngày từ 0 đến 365");
    if (!(pct >= 0 && pct <= 20)) throw new Error("Phần trăm thưởng từ 0 đến 20");
    const supabase = await createClient();
    must(await supabase.from("app_settings").upsert([{ key: "bonus.early_days", value: String(days) }, { key: "bonus.early_pct", value: String(pct) }], { onConflict: "key" }));
    revalidatePath("/bang-thuong");
  });
}
