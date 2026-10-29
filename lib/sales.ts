// Nhãn + màu dùng chung cho phân hệ kinh doanh (khớp các check trong schema.sql)
export type QuoteStatus = "draft" | "pending" | "approved" | "rejected" | "sent" | "accepted" | "declined" | "cancelled";
export const quoteStatusLabel: Record<QuoteStatus, string> = {
  draft: "Nháp", pending: "Chờ duyệt", approved: "Đã duyệt", rejected: "Bị từ chối", sent: "Đã gửi khách", accepted: "Khách chấp nhận", declined: "Khách từ chối", cancelled: "Đã hủy",
};
export const quoteStatusStyle: Record<QuoteStatus, string> = {
  draft: "bg-slate-100 text-slate-700 border-slate-200",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  rejected: "bg-danger-soft text-danger border-danger/30",
  sent: "bg-violet-50 text-violet-700 border-violet-200",
  accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
  declined: "bg-orange-50 text-orange-700 border-orange-200",
  cancelled: "bg-slate-100 text-slate-600 border-slate-200 line-through",
};
export const quoteActionLabel: Record<string, string> = {
  create: "Tạo báo giá", clone: "Nhân bản", new_version: "Tạo phiên bản mới", submit: "Gửi duyệt", approve: "Duyệt", reject: "Từ chối duyệt",
  send: "Đánh dấu đã gửi khách", accept: "Khách chấp nhận", decline: "Khách từ chối", cancel: "Hủy báo giá",
};

export type CustomerKind = "benh_vien" | "phong_kham" | "doanh_nghiep" | "ca_nhan";
export const customerKindLabel: Record<CustomerKind, string> = { benh_vien: "Bệnh viện", phong_kham: "Phòng khám", doanh_nghiep: "Doanh nghiệp", ca_nhan: "Cá nhân" };

export const activityKindLabel: Record<string, string> = { goi_dien: "Gọi điện", gap_mat: "Gặp mặt", email: "Email", ghi_chu: "Ghi chú", cap_nhat: "Cập nhật" };

// Tiền VNĐ: số nguyên đồng, dấu chấm phân cách nghìn
export const fmtVND = (n: number | string | null | undefined) => `${Math.round(Number(n ?? 0)).toLocaleString("vi-VN")} ₫`;
// Rút gọn cho thẻ/biểu đồ: 1,2 tỷ / 350 tr
export const fmtShortVND = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr` : Math.round(n).toLocaleString("vi-VN");
