"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { must, run } from "@/lib/action";
import { modules } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";

const uuid = /^[0-9a-f-]{36}$/i;

// Ô "Mặc định" -> xóa dòng ghi đè; ô có mức -> ghi đè (RLS user_perms chỉ cho admin ghi)
export async function savePerms(fd: FormData) {
  return run(async () => {
    await requireRole("admin");
    const mods = new Set<string>(modules.map((m) => m.key));
    const upserts: { user_id: string; module: string; level: number }[] = [];
    const clears: { user_id: string; module: string }[] = [];
    for (const [k, v] of fd.entries()) {
      const [user_id, module] = k.split(":");
      if (!uuid.test(user_id ?? "") || !mods.has(module)) continue;
      if (v === "") clears.push({ user_id, module });
      else if (["0", "1", "2", "3"].includes(String(v))) upserts.push({ user_id, module, level: Number(v) });
    }
    const supabase = await createClient();
    if (upserts.length) must(await supabase.from("user_perms").upsert(upserts, { onConflict: "user_id,module" }));
    for (const m of mods) {
      const ids = clears.filter((c) => c.module === m).map((c) => c.user_id);
      if (ids.length) must(await supabase.from("user_perms").delete().eq("module", m).in("user_id", ids));
    }
    revalidatePath("/", "layout");
  });
}
