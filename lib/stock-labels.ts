// Lý do phiếu xuất trừ dần số lệch chờ xử lý hủy (tồn sổ kế toán − tồn hiện tại) của mặt hàng
export const LOSS_REASON = "Xuất hủy hàng lệch kiểm kê";
export const stockReasons = {
  in: ["Nhập mua hàng", "Nhập hàng trả lại", "Nhập tồn đầu kỳ", "Nhập điều chỉnh kiểm kê", "Khác"],
  out: ["Xuất bán theo đơn hàng", "Xuất sửa chữa / bảo hành", "Xuất sử dụng nội bộ", "Xuất điều chỉnh kiểm kê", LOSS_REASON, "Khác"],
};
export const stockKindLabel = { in: "Nhập kho", out: "Xuất kho" } as const;
