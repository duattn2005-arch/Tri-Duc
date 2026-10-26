"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";
import { roleLabel, type Role } from "@/lib/types";

const role = (fd: FormData) => {
  const r = String(fd.get("role"));
  if (!(r in roleLabel)) throw new Error("Vai trò không hợp lệ");
  return r as Role;
};

// Tạo tài khoản đăng nhập mới (cần SUPABASE_SERVICE_ROLE_KEY)
export async function createUser(fd: FormData) {
  return run(async () => {
    await requireRole("admin");
    const email = str(fd, "email");
    const password = String(fd.get("password") ?? "");
    const full_name = str(fd, "full_name");
    if (!email || !full_name) throw new Error("Nhập họ tên và email");
    if (password.length < 8) throw new Error("Mật khẩu tối thiểu 8 ký tự");
    const admin = createServiceClient();
    // Vai trò đặt trong app_metadata (người dùng không tự sửa được) -> tài khoản kích hoạt ngay
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name }, app_metadata: { role: role(fd) } });
    if (error) throw new Error(error.message.includes("already") ? "Email đã được dùng" : error.message);
    must(await admin.from("profiles").update({ phone: str(fd, "phone") }).eq("id", data.user.id));
    revalidatePath("/ky-thuat-vien");
  });
}

export async function approveUser(id: string) {
  return run(async () => {
    await requireRole("admin");
    const supabase = await createClient();
    must(await supabase.from("profiles").update({ active: true }).eq("id", id));
    revalidatePath("/ky-thuat-vien");
  });
}

export async function updateUser(id: string, fd: FormData) {
  return run(async () => {
    const me = await requireRole("admin");
    const active = fd.get("active") === "on";
    const r = role(fd);
    if (id === me.id && (!active || r !== "admin")) throw new Error("Không thể tự khóa hoặc tự hạ quyền tài khoản của mình");
    const supabase = await createClient();
    must(await supabase.from("profiles").update({ full_name: str(fd, "full_name") ?? "", phone: str(fd, "phone"), role: r, active }).eq("id", id));
    revalidatePath("/ky-thuat-vien");
  });
}
