"use server";

import { revalidatePath } from "next/cache";
import { canSell, isSalesLead, requireRole } from "@/lib/auth";
import { must, run, str } from "@/lib/action";
import { activityKindLabel, customerKindLabel } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

const SELL = ["admin", "sales_manager", "sales"] as const;
const email = (v: string | null) => {
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new Error("Email không hợp lệ");
  return v;
};

// Thêm/sửa khách hàng (RLS: is_staff() hoặc can_sell())
export async function saveCustomer(id: string | null, fd: FormData) {
  return run(async () => {
    const me = await requireRole(...SELL);
    const name = str(fd, "name");
    if (!name) throw new Error("Nhập tên khách hàng");
    const kind = String(fd.get("kind") ?? "benh_vien");
    if (!(kind in customerKindLabel)) throw new Error("Loại khách hàng không hợp lệ");
    const tax = str(fd, "tax_code");
    if (tax && !/^\d{10}(-\d{3})?$/.test(tax)) throw new Error("Mã số thuế gồm 10 số (hoặc 10 số-3 số)");
    const row = {
      name, kind, tax_code: tax, address: str(fd, "address"), contact_name: str(fd, "contact_name"), phone: str(fd, "phone"),
      email: email(str(fd, "email")), billing_address: str(fd, "billing_address"), shipping_address: str(fd, "shipping_address"), note: str(fd, "note"),
      updated_at: new Date().toISOString(),
    };
    const supabase = await createClient();
    if (id) must(await supabase.from("customers").update(row).eq("id", id));
    else must(await supabase.from("customers").insert({ ...row, owner_id: me.id }));
    revalidatePath("/khach-hang");
    if (id) revalidatePath(`/khach-hang/${id}`);
  });
}

export async function deleteCustomer(id: string) {
  return run(async () => {
    const me = await requireRole(...SELL);
    if (!isSalesLead(me.role)) throw new Error("Chỉ trưởng bộ phận kinh doanh hoặc quản trị viên được xóa khách hàng");
    const supabase = await createClient();
    must(await supabase.from("customers").delete().eq("id", id));
    revalidatePath("/khach-hang");
  });
}

// Ghi lịch sử liên hệ
export async function addActivity(customerId: string, fd: FormData) {
  return run(async () => {
    const me = await requireRole(...SELL);
    if (!canSell(me.role)) throw new Error("Bạn không có quyền thực hiện thao tác này");
    const content = str(fd, "content");
    if (!content) throw new Error("Nhập nội dung");
    const kind = String(fd.get("kind") ?? "ghi_chu");
    if (!(kind in activityKindLabel)) throw new Error("Loại hoạt động không hợp lệ");
    const at = str(fd, "at");
    const supabase = await createClient();
    must(await supabase.from("sales_activities").insert({ customer_id: customerId, kind, content, created_by: me.id, ...(at && { at: new Date(`${at}:00+07:00`).toISOString() }) }));
    revalidatePath(`/khach-hang/${customerId}`);
  });
}

export async function deleteActivity(id: string, customerId: string) {
  return run(async () => {
    await requireRole(...SELL);
    const supabase = await createClient();
    const gone = must(await supabase.from("sales_activities").delete().eq("id", id).select("id"));
    if (!gone?.length) throw new Error("Chỉ người ghi hoặc trưởng bộ phận được xóa");
    revalidatePath(`/khach-hang/${customerId}`);
  });
}
