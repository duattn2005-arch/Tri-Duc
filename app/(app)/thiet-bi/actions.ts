"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";
import { catalog } from "@/lib/catalog";

const refresh = () => revalidatePath("/thiet-bi");

export async function saveDevice(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const code = str(fd, "code");
    const name = str(fd, "name");
    if (!code || !name) throw new Error("Nhập mã và tên thiết bị");
    const catalog_id = str(fd, "catalog_id");
    if (catalog_id && !catalog.some((c) => c.id === catalog_id)) throw new Error("Dòng máy không hợp lệ");
    const row = { code, name, model: str(fd, "model"), serial: str(fd, "serial"), customer_id: str(fd, "customer_id"), location: str(fd, "location"), catalog_id };
    const supabase = await createClient();
    const res = id ? await supabase.from("devices").update(row).eq("id", id) : await supabase.from("devices").insert(row);
    if (res.error?.code === "23505") throw new Error("Mã thiết bị đã tồn tại");
    must(res);
    refresh();
  });
}

export async function deleteDevice(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("devices").delete().eq("id", id));
    refresh();
  });
}

// Tạo token mới: tem cũ hết hiệu lực ngay
export async function rotateToken(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("devices").update({ qr_token: randomBytes(18).toString("hex") }).eq("id", id));
    refresh();
  });
}

export async function saveCustomer(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const name = str(fd, "name");
    if (!name) throw new Error("Nhập tên khách hàng");
    // Chấp nhận cả dấu phẩy thập phân; tọa độ phải đủ cả hai hoặc để trống cả hai
    const num = (k: string) => { const v = str(fd, k)?.replace(",", "."); return v ? Number(v) : null; };
    const lat = num("lat"), lng = num("lng"), radius_m = num("radius_m") ?? 600;
    if ((lat == null) !== (lng == null)) throw new Error("Nhập đủ cả vĩ độ và kinh độ, hoặc để trống cả hai");
    if (lat != null && !(Math.abs(lat) <= 90 && Math.abs(lng!) <= 180)) throw new Error("Tọa độ không hợp lệ");
    if (!(radius_m >= 50 && radius_m <= 5000)) throw new Error("Bán kính từ 50 đến 5000 m");
    const row = { name, address: str(fd, "address"), contact_name: str(fd, "contact_name"), phone: str(fd, "phone"), lat, lng, radius_m: Math.round(radius_m) };
    const supabase = await createClient();
    must(id ? await supabase.from("customers").update(row).eq("id", id) : await supabase.from("customers").insert(row));
    refresh();
  });
}

export async function deleteCustomer(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("customers").delete().eq("id", id));
    refresh();
  });
}
