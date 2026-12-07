// Văn bản mẫu tự điền từ báo giá / khách hàng (trang /van-ban → bản in /in/van-ban)
export const docTemplates = {
  "hop-dong": { title: "Hợp đồng mua bán", hint: "Hàng hóa, giá trị, thanh toán, giao hàng, bảo hành" },
  "ban-giao": { title: "Biên bản bàn giao thiết bị", hint: "Danh sách máy, số serial, tình trạng khi giao" },
  "nghiem-thu": { title: "Biên bản nghiệm thu", hint: "Lắp đặt, chạy thử, hướng dẫn sử dụng" },
  "thanh-ly": { title: "Biên bản thanh lý hợp đồng", hint: "Giá trị đã thực hiện, đã thanh toán, còn lại" },
  "de-nghi-tt": { title: "Giấy đề nghị thanh toán", hint: "Số tiền đề nghị, thông tin chuyển khoản" },
} as const;
export type TemplateKey = keyof typeof docTemplates;
