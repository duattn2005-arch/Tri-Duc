"use server";

import { clean, remove as removeFile } from "@/lib/fileStore";
import { revalidatePath } from "next/cache";
import { getProfile, requireRole } from "@/lib/auth";
import { createClient, createServiceClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";
import { roleLabel, type Role } from "@/lib/types";
import { isPhoneEmail, normalizePhone, phoneEmail } from "@/lib/phone";
import { tempPassword } from "@/lib/recovery";

const role = (fd: FormData) => {
  const r = String(fd.get("role"));
  if (!(r in roleLabel)) throw new Error("Vai trò không hợp lệ");
  return r as Role;
};

// Tạo tài khoản đăng nhập mới (cần SUPABASE_SERVICE_ROLE_KEY)
export async function createUser(fd: FormData) {
  return run(async () => {
    await requireRole("admin");
    const password = String(fd.get("password") ?? "");
    const full_name = str(fd, "full_name");
    const phone = normalizePhone(str(fd, "phone") ?? "");
    if (!full_name) throw new Error("Nhập họ tên");
    if (!phone) throw new Error("Số điện thoại phải có 10 số");
    if (password.length < 8) throw new Error("Mật khẩu tối thiểu 8 ký tự");
    // Đăng nhập bằng email nếu có, không thì bằng SĐT
    const email = str(fd, "email")?.toLowerCase() ?? phoneEmail(phone);
    const admin = createServiceClient();
    // Vai trò đặt trong app_metadata (người dùng không tự sửa được) -> tài khoản kích hoạt ngay
    const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name, phone }, app_metadata: { role: role(fd) } });
    if (error) throw new Error(/already|registered|exists/i.test(error.message) ? "Email/số điện thoại đã được dùng" : "Không tạo được tài khoản, vui lòng thử lại");
    revalidatePath("/ky-thuat-vien");
  });
}

// Cấp mật khẩu tạm ngẫu nhiên, trả về để admin báo cho người dùng (qua điện thoại/Zalo)
export async function grantTempPassword(id: string): Promise<{ error?: string; password?: string }> {
  try {
    await requireRole("admin");
    const password = tempPassword();
    const admin = createServiceClient();
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) return { error: "Không cấp được mật khẩu tạm, vui lòng thử lại" };
    await admin.from("profiles").update({ reset_requested_at: null }).eq("id", id);
    revalidatePath("/ky-thuat-vien");
    return { password };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}

// Duyệt kèm chọn bộ phận (vai trò); điền sẵn bộ phận người dùng chọn khi đăng ký
export async function approveUser(id: string, fd: FormData) {
  return run(async () => {
    await requireRole("admin");
    const r = role(fd);
    const supabase = await createClient();
    const p = must(await supabase.from("profiles").update({ active: true, role: r }).eq("id", id).select("id").maybeSingle());
    if (!p) throw new Error("Không tìm thấy tài khoản");
    // Tự đăng ký chưa có vai trò trong app_metadata: ghi vào để proxy đưa về đúng trang của bộ phận
    const { error } = await createServiceClient().auth.admin.updateUserById(id, { app_metadata: { role: r } });
    if (error) throw new Error("Đã duyệt nhưng chưa cập nhật được vai trò đăng nhập, vui lòng thử lại");
    revalidatePath("/ky-thuat-vien");
  });
}

export async function updateUser(id: string, fd: FormData) {
  return run(async () => {
    const me = await requireRole("admin");
    const active = fd.get("active") === "on";
    const r = role(fd);
    if (id === me.id && (!active || r !== "admin")) throw new Error("Không thể tự khóa hoặc tự hạ quyền tài khoản của mình");
    const phone = normalizePhone(str(fd, "phone") ?? "");
    if (str(fd, "phone") && !phone) throw new Error("Số điện thoại phải có 10 số");
    const full_name = str(fd, "full_name");
    if (!full_name) throw new Error("Nhập họ tên");
    const password = String(fd.get("new_password") ?? "");
    if (password && password.length < 8) throw new Error("Mật khẩu mới tối thiểu 8 ký tự");
    const supabase = await createClient();
    const current = must(await supabase.from("profiles").select("email").eq("id", id).maybeSingle());
    if (!current) throw new Error("Không tìm thấy tài khoản");
    // Tài khoản đăng nhập bằng SĐT: đổi SĐT thì đổi luôn tên đăng nhập
    const newLogin = isPhoneEmail(current.email) && phone && current.email !== phoneEmail(phone) ? phoneEmail(phone) : null;
    if (password || newLogin) {
      const { error } = await createServiceClient().auth.admin.updateUserById(id, { ...(password && { password }), ...(newLogin && { email: newLogin, email_confirm: true }) });
      if (error) throw new Error(/already|registered|exists/i.test(error.message) ? "Số điện thoại đã được dùng cho tài khoản khác" : "Không cập nhật được tài khoản, vui lòng thử lại");
    }
    const before = must(await supabase.from("profiles").select("role").eq("id", id).maybeSingle());
    must(await supabase.from("profiles").update({ full_name, phone, role: r, active, ...(newLogin && { email: newLogin }) }).eq("id", id));
    // Đổi vai trò: cập nhật cả app_metadata để proxy (đọc từ JWT) chuyển hướng đúng ở lần đăng nhập/làm mới phiên sau
    if (before?.role !== r) {
      const { error } = await createServiceClient().auth.admin.updateUserById(id, { app_metadata: { role: r } });
      if (error) throw new Error("Đã lưu hồ sơ nhưng chưa cập nhật được vai trò đăng nhập, vui lòng thử lại");
    }
    revalidatePath("/ky-thuat-vien");
  });
}

// Ảnh đại diện: chính chủ hoặc admin; đường dẫn phải nằm trong thư mục của người đó. Xóa ảnh cũ trên Storage
export async function setAvatar(id: string, path: string | null) {
  return run(async () => {
    const me = await getProfile();
    if (me.id !== id && me.role !== "admin") throw new Error("Bạn không có quyền đổi ảnh của người khác");
    if (path && (!path.startsWith(`${id}/`) || path.includes(".."))) throw new Error("Đường dẫn ảnh không hợp lệ");
    const admin = createServiceClient();
    const old = must(await admin.from("profiles").select("avatar_path").eq("id", id).maybeSingle());
    if (!old) throw new Error("Không tìm thấy tài khoản");
    must(await admin.from("profiles").update({ avatar_path: path }).eq("id", id));
    if (old.avatar_path && old.avatar_path !== path) await removeFile(clean(`avatars/${old.avatar_path}`)).catch(() => {});
    revalidatePath("/", "layout");
  });
}

// Xóa hẳn tài khoản: phiếu đã giao thành "chưa phân công", lịch sử quét giữ lại (không còn tên), quyền quét/thông báo bị xóa
export async function deleteUser(id: string) {
  return run(async () => {
    const me = await requireRole("admin");
    if (id === me.id) throw new Error("Không thể tự xóa tài khoản của mình");
    const admin = createServiceClient();
    const p = must(await admin.from("profiles").select("avatar_path").eq("id", id).maybeSingle());
    // Xóa qua hàm DB (auth.admin.deleteUser báo "Database error deleting user" trên DB thật)
    const { error } = await admin.rpc("delete_auth_user", { p_id: id });
    if (error) { console.error("deleteUser", id, error); throw new Error(`Không xóa được tài khoản (${error.message})`); }
    if (p?.avatar_path) await removeFile(clean(`avatars/${p.avatar_path}`)).catch(() => {});
    revalidatePath("/", "layout");
  });
}
