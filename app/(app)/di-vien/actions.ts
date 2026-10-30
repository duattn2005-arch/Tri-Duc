"use server";

import { revalidatePath } from "next/cache";
import { must, run } from "@/lib/action";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const SELL = ["admin", "sales_manager", "sales"] as const;

export type VisitInput = {
  customer_id: string;
  opportunity_id?: string;
  visited_at?: string;
  checkin_lat?: number | null;
  checkin_lng?: number | null;
  checkin_accuracy?: number | null;
  department?: string;
  met_name?: string;
  met_title?: string;
  met_phone?: string;
  purpose: string;
  summary: string;
  equipment_notes?: string;
  competitor?: string;
  budget?: number | null;
  decision_time?: string;
  potential: "thap" | "trung_binh" | "cao";
  next_step?: string;
  next_date?: string;
  status: "nhap" | "hoan_tat";
};

export type VisitNeedInput = {
  id?: string;
  kind: string;
  device_id?: string | null;
  product_service_id?: string | null;
  description: string;
  quantity: number;
  priority: string;
  converted_opportunity_id?: string | null;
  converted_ticket_id?: string | null;
};

// Lưu báo cáo đi viện + danh sách nhu cầu qua RPC visit_save
export async function saveVisit(
  id: string | null,
  data: VisitInput,
  needs: VisitNeedInput[]
): Promise<{ error?: string; id?: string }> {
  try {
    await requireRole(...SELL);
    if (!data.customer_id) throw new Error("Vui lòng chọn khách hàng / bệnh viện");
    if (!data.summary?.trim()) throw new Error("Vui lòng nhập tóm tắt nội dung cuộc gặp");

    const supabase = await createClient();
    const newId = must(
      await supabase.rpc("visit_save", {
        p_id: id,
        p_data: data,
        p_needs: needs,
      })
    ) as string;

    revalidatePath("/di-vien");
    revalidatePath(`/di-vien/${newId}`);
    revalidatePath("/kinh-doanh");
    return { id: newId };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}

// Chuyển nhu cầu đi viện thành Cơ hội kinh doanh
export async function convertNeedToOpportunity(needId: string): Promise<{ error?: string; id?: string }> {
  try {
    await requireRole(...SELL);
    const supabase = await createClient();
    const oppId = must(await supabase.rpc("visit_to_opportunity", { p_need: needId })) as string;
    revalidatePath("/di-vien");
    revalidatePath("/co-hoi");
    return { id: oppId };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra khi tạo cơ hội" };
  }
}

// Chuyển nhu cầu đi viện thành Yêu cầu sửa chữa cho kỹ thuật (tạo ticket)
export async function convertNeedToRepair(needId: string): Promise<{ error?: string; id?: string }> {
  try {
    await requireRole(...SELL);
    const supabase = await createClient();
    const ticketId = must(await supabase.rpc("visit_request_repair", { p_need: needId })) as string;
    revalidatePath("/di-vien");
    revalidatePath("/phieu");
    return { id: ticketId };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra khi yêu cầu sửa chữa" };
  }
}

// Xóa báo cáo đi viện (chỉ khi đang ở bản nháp)
export async function deleteVisit(id: string) {
  return run(async () => {
    await requireRole(...SELL);
    const supabase = await createClient();
    must(await supabase.from("sales_visits").delete().eq("id", id));
    revalidatePath("/di-vien");
    revalidatePath("/kinh-doanh");
  });
}

