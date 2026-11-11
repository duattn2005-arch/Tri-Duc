"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { must, run, str } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

const SELL = ["admin", "sales_manager", "sales"] as const;

export type QuoteItemInput = {
  product_service_id: string | null; code: string; name: string; description: string; unit: string;
  quantity: number; unit_price: number; discount_pct: number; vat_rate: number | null;
};
export type QuoteInput = Record<
  "customer_id" | "opportunity_id" | "subject" | "contact_name" | "address" | "phone" | "email" | "device_id" | "issue_date" | "valid_until" |
  "price_terms" | "delivery_terms" | "delivery_place" | "warranty_terms" | "payment_terms" | "validity_terms" | "note", string
>;

// Lưu báo giá + toàn bộ dòng trong 1 giao dịch (quotation_save); database tự tính lại tiền, kiểm giá danh mục và quyền
export async function saveQuote(id: string | null, data: QuoteInput, items: QuoteItemInput[], submit = false): Promise<{ error?: string; id?: string }> {
  try {
    await requireRole(...SELL);
    if (!items.length) throw new Error("Thêm ít nhất một dòng hàng hóa / dịch vụ");
    items.forEach((it, i) => {
      if (!it.name.trim() && !it.product_service_id) throw new Error(`Dòng ${i + 1}: nhập tên hàng hóa / dịch vụ`);
      if (!(it.quantity > 0)) throw new Error(`Dòng ${i + 1}: số lượng phải lớn hơn 0`);
      if (!(it.unit_price >= 0)) throw new Error(`Dòng ${i + 1}: đơn giá không hợp lệ`);
      if (!(it.discount_pct >= 0 && it.discount_pct <= 100)) throw new Error(`Dòng ${i + 1}: chiết khấu từ 0 đến 100%`);
    });
    if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw new Error("Email không hợp lệ");
    if (data.valid_until && data.issue_date && data.valid_until < data.issue_date) throw new Error("Ngày hết hiệu lực phải sau ngày lập");
    const supabase = await createClient();
    const newId = must(await supabase.rpc("quotation_save", { p_id: id, p_data: data, p_items: items })) as string;
    if (submit) must(await supabase.rpc("quotation_action", { p_id: newId, p_action: "submit", p_note: null }));
    revalidatePath("/bao-gia");
    revalidatePath(`/bao-gia/${newId}`);
    return { id: newId };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}

// Chuyển trạng thái: submit/approve/reject/send/accept/decline/cancel (kiểm quyền + trạng thái trong quotation_action)
export async function quoteAction(id: string, action: string, fd?: FormData) {
  return run(async () => {
    await requireRole(...SELL);
    const supabase = await createClient();
    must(await supabase.rpc("quotation_action", { p_id: id, p_action: action, p_note: fd ? str(fd, "note") : null }));
    revalidatePath("/bao-gia");
    revalidatePath(`/bao-gia/${id}`);
  });
}

// Nhân bản (mã mới) hoặc phiên bản mới (mã gốc -V2...), trả id để mở báo giá mới
export async function copyQuote(id: string, newVersion: boolean): Promise<{ error?: string; id?: string }> {
  try {
    await requireRole(...SELL);
    const supabase = await createClient();
    const newId = must(await supabase.rpc("quotation_copy", { p_id: id, p_new_version: newVersion })) as string;
    revalidatePath("/bao-gia");
    return { id: newId };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}

export async function deleteQuote(id: string): Promise<{ error?: string }> {
  try {
    await requireRole(...SELL);
    const supabase = await createClient();
    const gone = must(await supabase.from("quotations").delete().eq("id", id).select("id"));
    if (!gone?.length) throw new Error("Chỉ xóa được báo giá nháp do bạn lập");
    revalidatePath("/bao-gia");
    return {};
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}
