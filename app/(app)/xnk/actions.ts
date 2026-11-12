"use server";

import { revalidatePath } from "next/cache";
import { getLevels } from "@/lib/auth";
import { must, run } from "@/lib/action";
import { dayKey } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

async function guard() {
  if (((await getLevels()).xnk ?? 0) < 2) throw new Error("Bạn không có quyền lập kế hoạch nhập hàng");
  return createClient();
}

// "Đưa vào KH": thêm dòng kế hoạch nhập tháng này với số lượng đề xuất
export async function addToPlan(productId: string, quantity: number) {
  return run(async () => {
    if (!(quantity > 0)) throw new Error("Số lượng phải lớn hơn 0");
    const supabase = await guard();
    must(await supabase.from("import_plans").insert({ product_id: productId, quantity, plan_month: dayKey(new Date()).slice(0, 7) }));
    revalidatePath("/xnk", "layout");
  });
}

// "Tạo PO": gom các dòng kế hoạch chưa có PO của 1 nhà cung cấp (null = chưa gán) thành 1 đơn hàng nhập nháp
export async function createPoFromPlans(supplierId: string | null, planIds: string[]) {
  return run(async () => {
    if (!planIds.length) throw new Error("Không có dòng kế hoạch");
    const supabase = await guard();
    const total = (must(await supabase.from("import_plans").select("quantity, unit_price").in("id", planIds).is("po_id", null)) ?? [])
      .reduce((a, p) => a + Number(p.quantity) * Number(p.unit_price ?? 0), 0);
    const po = must(await supabase.from("purchase_orders").insert({ supplier_id: supplierId, total }).select("id").single());
    must(await supabase.from("import_plans").update({ po_id: po!.id }).in("id", planIds).is("po_id", null));
    revalidatePath("/xnk", "layout");
  });
}
