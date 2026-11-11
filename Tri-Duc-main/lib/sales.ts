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

// Tính một dòng báo giá, khớp cột generated amount/discount/tax trong schema.sql (mỗi bước làm tròn tới đồng).
// Dùng số nguyên (SL ×1000, % ×100) để tránh sai số dấu phẩy động; máy chủ vẫn tính lại khi lưu.
export function lineCalc(quantity: number, unitPrice: number, discountPct: number, vatRate: number | null) {
  const q = Math.round((quantity || 0) * 1000), p = Math.round(unitPrice || 0), d = Math.round((discountPct || 0) * 100), v = Math.round((vatRate ?? 0) * 100);
  const amount = Math.round((q * p) / 1000);
  const discount = Math.round((amount * d) / 10000);
  const tax = Math.round(((amount - discount) * v) / 10000);
  return { amount, discount, tax, total: amount - discount + tax };
}
export function quoteTotals(lines: { quantity: number; unit_price: number; discount_pct: number; vat_rate: number | null }[]) {
  return lines.reduce((s, l) => {
    const c = lineCalc(l.quantity, l.unit_price, l.discount_pct, l.vat_rate);
    return { subtotal: s.subtotal + c.amount, discount: s.discount + c.discount, tax: s.tax + c.tax, total: s.total + c.total };
  }, { subtotal: 0, discount: 0, tax: 0, total: 0 });
}

// Số tiền bằng chữ: 4284750 -> "Bốn triệu hai trăm tám mươi tư nghìn bảy trăm năm mươi đồng"
const digit = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];
function triple(n: number, full: boolean) {
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), u = n % 10, w: string[] = [];
  if (full || h) w.push(digit[h], "trăm");
  if (t === 0 && u && (full || h)) w.push("linh", digit[u]);
  else if (t === 1) w.push("mười", ...(u === 5 ? ["lăm"] : u ? [digit[u]] : []));
  else if (t > 1) w.push(digit[t], "mươi", ...(u === 1 ? ["mốt"] : u === 4 ? ["tư"] : u === 5 ? ["lăm"] : u ? [digit[u]] : []));
  else if (u) w.push(digit[u]);
  return w;
}
export function vndInWords(value: number) {
  let n = Math.round(Math.abs(value));
  if (!n) return "Không đồng";
  const scale = ["", "nghìn", "triệu", "tỷ", "nghìn tỷ", "triệu tỷ"];
  const groups: number[] = [];
  for (; n > 0; n = Math.floor(n / 1000)) groups.push(n % 1000);
  const w: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    w.push(...triple(groups[i], w.length > 0), ...(scale[i] ? [scale[i]] : []));
  }
  const s = `${w.join(" ")} đồng`;
  return s[0].toUpperCase() + s.slice(1);
}

// Thuế suất: null = không tính thêm VAT (giá đã gồm thuế hoặc không chịu thuế)
export const vatOptions: { value: string; label: string }[] = [
  { value: "", label: "Không tính thêm" }, { value: "0", label: "0%" }, { value: "5", label: "5%" }, { value: "8", label: "8%" }, { value: "10", label: "10%" },
];
export const productKindLabel: Record<string, string> = { thiet_bi: "Thiết bị", linh_kien: "Linh kiện", vat_tu: "Vật tư", dich_vu: "Dịch vụ" };

// Tiền VNĐ: số nguyên đồng, dấu chấm phân cách nghìn
export const fmtVND = (n: number | string | null | undefined) => `${Math.round(Number(n ?? 0)).toLocaleString("vi-VN")} ₫`;
// Rút gọn cho thẻ/biểu đồ: 1,2 tỷ / 350 tr
export const fmtShortVND = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tỷ` : n >= 1e6 ? `${(n / 1e6).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} tr` : Math.round(n).toLocaleString("vi-VN");
