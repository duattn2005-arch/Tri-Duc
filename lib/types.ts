export type Role = "admin" | "manager" | "technician";
export type TicketStatus = "new" | "assigned" | "in_progress" | "waiting_parts" | "done" | "cancelled";
export type Priority = "low" | "normal" | "high" | "urgent";
export type ScanScope = "device" | "customer" | "ticket";

export type Profile = { id: string; full_name: string; email: string | null; phone: string | null; role: Role; active: boolean; created_at: string; reset_requested_at: string | null };
export type Customer = { id: string; name: string; address: string | null; contact_name: string | null; phone: string | null; lat: number | null; lng: number | null; radius_m: number };
export type Device = { id: string; code: string; name: string; model: string | null; serial: string | null; customer_id: string | null; location: string | null; qr_token: string; customers?: { name: string } | null };
export type Ticket = {
  id: string; code: string; title: string; description: string | null; device_id: string | null; customer_id: string | null;
  technician_id: string | null; status: TicketStatus; priority: Priority; scheduled_start: string | null; scheduled_end: string | null;
  result_note: string | null; signature_path: string | null; signed_by: string | null; signed_at: string | null; completed_at: string | null; created_at: string;
  tech_signature_path: string | null; tech_signed_at: string | null;
  company_signature_path: string | null; company_signed_by: string | null; company_signed_name: string | null; company_signed_at: string | null;
  devices?: { code: string; name: string } | null; customers?: { name: string } | null; technician?: { full_name: string } | null;
};

// Chuỗi select dùng chung cho danh sách phiếu
export const ticketSelect = "*, devices(code, name), customers(name), technician:profiles!technician_id(full_name)";

export const roleLabel: Record<Role, string> = { admin: "Quản trị", manager: "Quản lý", technician: "Kỹ thuật viên" };

export const statusLabel: Record<TicketStatus, string> = {
  new: "Mới", assigned: "Đã phân công", in_progress: "Đang sửa", waiting_parts: "Chờ linh kiện", done: "Hoàn thành", cancelled: "Đã hủy",
};
export const statusStyle: Record<TicketStatus, string> = {
  new: "bg-slate-100 text-slate-700 border-slate-200",
  assigned: "bg-[#ddfbff] text-[#00626a] border-[#98f0fb]",
  in_progress: "bg-sky-50 text-sky-700 border-sky-200",
  waiting_parts: "bg-amber-50 text-amber-800 border-amber-200",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

export const priorityLabel: Record<Priority, string> = { low: "Thấp", normal: "Bình thường", high: "Cao", urgent: "Khẩn cấp" };
export const priorityStyle: Record<Priority, string> = {
  low: "bg-slate-50 text-slate-600 border-slate-200",
  normal: "bg-[#f1f5f9] text-[#505f76] border-[#e2e8f0]",
  high: "bg-amber-50 text-amber-800 border-amber-200",
  urgent: "bg-rose-50 text-rose-700 border-rose-200",
};

export const scopeLabel: Record<ScanScope, string> = { device: "Thiết bị", customer: "Khách hàng", ticket: "Phiếu" };

// Trạng thái KTV được tự chuyển (khớp trigger tickets_before_update)
export const techStatuses: TicketStatus[] = ["in_progress", "waiting_parts", "done"];
