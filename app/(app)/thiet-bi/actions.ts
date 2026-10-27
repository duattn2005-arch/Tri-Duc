"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";
import { isCategory } from "@/lib/catalog";

const refresh = () => revalidatePath("/thiet-bi");

export async function saveDevice(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const code = str(fd, "code");
    const name = str(fd, "name");
    if (!code || !name) throw new Error("Nhập mã và tên thiết bị");
    const catalog_id = str(fd, "catalog_id");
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

// Sản phẩm (danh mục máy): ảnh là đường dẫn trong bucket "products" (tải lên từ trình duyệt) hoặc đường dẫn tĩnh /devices/...
export async function saveProduct(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const name = str(fd, "name");
    if (!name) throw new Error("Nhập tên sản phẩm");
    const category = String(fd.get("category") ?? "khac");
    if (!isCategory(category)) throw new Error("Loại máy không hợp lệ");
    const url = str(fd, "url");
    if (url && !/^https?:\/\//.test(url)) throw new Error("Link phải bắt đầu bằng http:// hoặc https://");
    const image = str(fd, "image");
    if (image && (image.includes("..") || /^(javascript|data):/i.test(image))) throw new Error("Ảnh không hợp lệ");
    const row = { name, title: str(fd, "title") ?? name, code: str(fd, "code") ?? "", category, brand: str(fd, "brand") ?? "", origin: str(fd, "origin") ?? "", summary: str(fd, "summary") ?? "", url, image };
    const supabase = await createClient();
    must(id ? await supabase.from("products").update(row).eq("id", id) : await supabase.from("products").insert(row));
    revalidatePath("/thiet-bi");
    revalidatePath("/bao-tri");
  });
}

export async function deleteProduct(id: string) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    const p = must(await supabase.from("products").select("image").eq("id", id).maybeSingle());
    must(await supabase.from("products").delete().eq("id", id));
    // Ảnh tải lên (không phải ảnh tĩnh có sẵn) thì xóa khỏi Storage; thiết bị đang gắn dòng máy này sẽ tự đoán lại theo tên
    if (p?.image && !p.image.startsWith("/") && !p.image.startsWith("http")) await supabase.storage.from("products").remove([p.image]);
    revalidatePath("/thiet-bi");
    revalidatePath("/bao-tri");
  });
}
