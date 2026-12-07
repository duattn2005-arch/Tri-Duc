export type Role = "admin" | "manager" | "technician" | "sales_manager" | "sales" | "warehouse" | "accountant" | "import_export";
export type TicketStatus = "new" | "assigned" | "in_progress" | "waiting_parts" | "done" | "cancelled";
export type Priority = "low" | "normal" | "high" | "urgent";
export type ScanScope = "device" | "customer" | "ticket";

export type Profile = { id: string; full_name: string; email: string | null; phone: string | null; role: Role; active: boolean; created_at: string; reset_requested_at: string | null; avatar_path?: string | null };
export type Customer = { id: string; name: string; address: string | null; contact_name: string | null; phone: string | null };
export type Device = { id: string; code: string; name: string; model: string | null; serial: string | null; customer_id: string | null; location: string | null; qr_token: string; catalog_id?: string | null; customers?: { name: string } | null };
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

export const roleLabel: Record<Role, string> = { admin: "Quản trị viên", manager: "Quản lý kỹ thuật", technician: "Kỹ thuật viên", sales_manager: "Trưởng bộ phận kinh doanh", sales: "Nhân viên kinh doanh", warehouse: "Thủ kho", accountant: "Kế toán", import_export: "Xuất nhập khẩu" };

export const statusLabel: Record<TicketStatus, string> = {
  new: "Mới", assigned: "Đã phân công", in_progress: "Đang sửa", waiting_parts: "Chờ linh kiện", done: "Hoàn thành", cancelled: "Đã hủy",
};
// Badge thống nhất (dùng cả cho thẻ lịch): xanh dương = đã phân công; tím = đang sửa; xanh lá = xong; vàng = chờ; xám = mới/hủy. Đỏ chỉ cho khẩn/quá hạn/lỗi.
export const statusStyle: Record<TicketStatus, string> = {
  new: "bg-slate-100 text-slate-700 border-slate-200",
  assigned: "bg-blue-50 text-blue-700 border-blue-200",
  in_progress: "bg-violet-50 text-violet-700 border-violet-200",
  waiting_parts: "bg-amber-50 text-amber-800 border-amber-200",
  done: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200 line-through",
};

// Màu đậm cùng tông cho chấm/thanh (Kanban, lịch tháng trên điện thoại)
export const statusDot: Record<TicketStatus, string> = {
  new: "bg-slate-400", assigned: "bg-blue-500", in_progress: "bg-violet-500", waiting_parts: "bg-amber-500", done: "bg-emerald-500", cancelled: "bg-slate-300",
};

export const priorityLabel: Record<Priority, string> = { low: "Thấp", normal: "Bình thường", high: "Cao", urgent: "Khẩn cấp" };
export const priorityStyle: Record<Priority, string> = {
  low: "bg-slate-100 text-slate-600 border-slate-200",
  normal: "bg-slate-100 text-slate-600 border-slate-200",
  high: "bg-orange-50 text-orange-700 border-orange-200",
  urgent: "bg-danger-soft text-danger border-danger/30",
};

export const scopeLabel: Record<ScanScope, string> = { device: "Thiết bị", customer: "Khách hàng", ticket: "Phiếu" };

// Trạng thái KTV được tự chuyển (khớp trigger tickets_before_update)
export const techStatuses: TicketStatus[] = ["in_progress", "waiting_parts", "done"];

// Lượt quét bị từ chối vì quy tắc GPS/bán kính cũ (đã gỡ 18/11/2026): ẩn khỏi màn hình, dữ liệu vẫn giữ trong DB
export const isLegacyGpsDenial = (l: { allowed: boolean; reason: string | null }) =>
  !l.allowed && !!l.reason && /GPS|vị trí khách hàng|vị trí GPS|bán kính/i.test(l.reason);
