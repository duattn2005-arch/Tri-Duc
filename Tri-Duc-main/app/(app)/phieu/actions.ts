"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getProfile, isStaff, requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { must, run, str } from "@/lib/action";
import { fromLocalInput } from "@/lib/format";
import { priorityLabel, statusLabel, techStatuses, type Priority, type TicketStatus } from "@/lib/types";

function ticketFields(fd: FormData) {
  const title = str(fd, "title");
  if (!title) throw new Error("Nhập tiêu đề phiếu");
  const priority = String(fd.get("priority") ?? "normal");
  if (!(priority in priorityLabel)) throw new Error("Mức ưu tiên không hợp lệ");
  const scheduled_start = fromLocalInput(str(fd, "scheduled_start"));
  const scheduled_end = fromLocalInput(str(fd, "scheduled_end"));
  if (scheduled_start && scheduled_end && scheduled_end <= scheduled_start) throw new Error("Giờ kết thúc phải sau giờ bắt đầu");
  return {
    title,
    description: str(fd, "description"),
    customer_id: str(fd, "customer_id"),
    device_id: str(fd, "device_id"),
    technician_id: str(fd, "technician_id"),
    priority: priority as Priority,
    scheduled_start,
    scheduled_end,
  };
}

const refresh = (id?: string) => {
  revalidatePath("/phieu");
  if (id) revalidatePath(`/phieu/${id}`);
  revalidatePath("/lich");
  revalidatePath("/");
};

export async function createTicket(fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("tickets").insert(ticketFields(fd)));
    refresh();
  });
}

export async function updateTicket(id: string, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    must(await supabase.from("tickets").update(ticketFields(fd)).eq("id", id));
    refresh(id);
  });
}

export async function deleteTicket(id: string) {
  const res = await run(async () => {
    await requireRole("admin", "manager");
    const supabase = await createClient();
    const photos = must(await supabase.from("ticket_photos").select("path").eq("ticket_id", id)) ?? [];
    const sig = must(await supabase.from("tickets").select("signature_path, tech_signature_path, company_signature_path").eq("id", id).single());
    const paths = [...photos.map((p) => p.path), sig?.signature_path, sig?.tech_signature_path, sig?.company_signature_path].filter(Boolean) as string[];
    if (paths.length) await supabase.storage.from("ticket-files").remove(paths);
    must(await supabase.from("tickets").delete().eq("id", id));
    refresh();
  });
  if (res?.error) return res;
  redirect("/phieu");
}

// Kanban: chỉ đổi trạng thái (database vẫn kiểm điều kiện từng bước)
export async function setStatus(id: string, status: TicketStatus) {
  return run(async () => {
    await requireRole("admin", "manager");
    if (!(status in statusLabel)) throw new Error("Trạng thái không hợp lệ");
    const supabase = await createClient();
    must(await supabase.from("tickets").update({ status }).eq("id", id));
    refresh(id);
  });
}

export async function changeStatus(id: string, fd: FormData) {
  return run(async () => {
    const profile = await getProfile();
    const status = String(fd.get("status")) as TicketStatus;
    if (!(status in statusLabel)) throw new Error("Trạng thái không hợp lệ");
    if (!isStaff(profile.role) && !techStatuses.includes(status)) throw new Error("Kỹ thuật viên không được chuyển sang trạng thái này");
    const supabase = await createClient();
    const rows = must(await supabase.from("tickets").update({ status, result_note: str(fd, "result_note") }).eq("id", id).select("id"));
    if (!rows?.length) throw new Error("Không tìm thấy phiếu hoặc bạn không có quyền");
    refresh(id);
  });
}

const checkPath = (id: string, path: string) => {
  if (!path.startsWith(`${id}/`) || path.includes("..")) throw new Error("Đường dẫn tệp không hợp lệ");
};

export async function addPhoto(id: string, path: string) {
  return run(async () => {
    await getProfile();
    checkPath(id, path);
    const supabase = await createClient();
    must(await supabase.from("ticket_photos").insert({ ticket_id: id, path }));
    refresh(id);
  });
}

export async function deletePhoto(ticketId: string, photoId: string) {
  return run(async () => {
    await getProfile();
    const supabase = await createClient();
    const rows = must(await supabase.from("ticket_photos").delete().eq("id", photoId).select("path"));
    if (!rows?.length) throw new Error("Bạn không có quyền xóa ảnh này");
    await supabase.storage.from("ticket-files").remove(rows.map((r) => r.path));
    refresh(ticketId);
  });
}

export async function addPart(id: string, fd: FormData) {
  return run(async () => {
    await getProfile();
    const name = str(fd, "name");
    const quantity = Number(fd.get("quantity") || 1);
    if (!name) throw new Error("Nhập tên linh kiện");
    if (!(quantity > 0)) throw new Error("Số lượng phải lớn hơn 0");
    const supabase = await createClient();
    must(await supabase.from("ticket_parts").insert({ ticket_id: id, name, quantity, note: str(fd, "note") }));
    refresh(id);
  });
}

export async function deletePart(ticketId: string, partId: string) {
  return run(async () => {
    await getProfile();
    const supabase = await createClient();
    const rows = must(await supabase.from("ticket_parts").delete().eq("id", partId).select("id"));
    if (!rows?.length) throw new Error("Bạn không có quyền xóa linh kiện này");
    refresh(ticketId);
  });
}

export type SignKind = "customer" | "technician" | "company";

// Lưu chữ ký điện tử: khách (nhập tên), KTV được giao (tên tự lấy), đại diện công ty (admin/quản lý)
export async function saveSignature(id: string, kind: SignKind, path: string, signedBy = "") {
  return run(async () => {
    const profile = await getProfile();
    checkPath(id, path);
    const now = new Date().toISOString();
    let patch: Record<string, string>;
    if (kind === "customer") {
      if (!signedBy.trim()) throw new Error("Nhập tên người ký");
      patch = { signature_path: path, signed_by: signedBy.trim(), signed_at: now };
    } else if (kind === "technician") {
      if (profile.role !== "technician") throw new Error("Chỉ kỹ thuật viên được giao mới ký phần này");
      patch = { tech_signature_path: path, tech_signed_at: now };
    } else if (kind === "company") {
      if (!isStaff(profile.role)) throw new Error("Chỉ quản lý/admin được ký thay mặt công ty");
      patch = { company_signature_path: path, company_signed_by: profile.id, company_signed_name: profile.full_name, company_signed_at: now };
    } else throw new Error("Loại chữ ký không hợp lệ");
    const supabase = await createClient();
    const rows = must(await supabase.from("tickets").update(patch).eq("id", id).select("id"));
    if (!rows?.length) throw new Error("Không tìm thấy phiếu hoặc bạn không có quyền");
    refresh(id);
  });
}
