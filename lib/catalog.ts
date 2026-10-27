// Danh mục dòng máy xét nghiệm (tên + ảnh theo thietbiytegroup.com, ảnh lưu sẵn trong public/devices/)
// và mẫu bảo dưỡng định kỳ theo loại máy. Thêm máy mới: thêm 1 dòng vào `catalog`.

export type Category = "sinh-hoa" | "huyet-hoc" | "nuoc-tieu" | "dien-giai" | "hba1c" | "mien-dich" | "dong-mau";

export const categories: Record<Category, { label: string; interval: number; checklist: string[] }> = {
  "sinh-hoa": {
    label: "Máy sinh hóa", interval: 3,
    checklist: ["Vệ sinh kim hút mẫu, kim thuốc thử, que khuấy", "Rửa / thay cuvette phản ứng", "Kiểm tra đèn quang, đo năng lượng đèn", "Vệ sinh trạm rửa; kiểm tra bơm, van, đường ống", "Kiểm tra hệ thống nước RO / nước cất", "Kiểm tra nhiệt độ ủ 37°C và khay lạnh thuốc thử", "Hiệu chuẩn và chạy QC sau bảo dưỡng"],
  },
  "huyet-hoc": {
    label: "Máy huyết học", interval: 3,
    checklist: ["Ngâm rửa buồng đếm, khe đếm bằng dung dịch tẩy", "Kiểm tra số nền (background)", "Vệ sinh kim hút và bộ rửa kim", "Kiểm tra bơm, van, ống dẫn, rò rỉ", "Kiểm tra áp suất / chân không", "Kiểm tra hóa chất, thay lọc", "Chạy QC 3 mức"],
  },
  "nuoc-tieu": {
    label: "Máy nước tiểu", interval: 3,
    checklist: ["Vệ sinh khay que thử, băng chuyền", "Vệ sinh đầu đọc quang", "Kiểm tra cảm biến nhận que", "Hiệu chuẩn bằng que chuẩn", "Kiểm tra máy in, phần mềm", "Chạy QC"],
  },
  "dien-giai": {
    label: "Máy điện giải", interval: 1,
    checklist: ["Vệ sinh, kiểm tra điện cực Na / K / Cl / Ca", "Thay dung dịch điện cực tham chiếu", "Kiểm tra bơm nhu động, ống bơm", "Vệ sinh đường dẫn mẫu, chống tắc", "Kiểm tra gói hóa chất", "Hiệu chuẩn 2 điểm và chạy QC"],
  },
  hba1c: {
    label: "Máy HbA1c", interval: 6,
    checklist: ["Vệ sinh khoang đo, đầu đọc quang", "Kiểm tra nguồn, nhiệt độ hoạt động", "Kiểm tra lô test và mã hiệu chuẩn", "Chạy mẫu chuẩn / QC", "Cập nhật phần mềm"],
  },
  "mien-dich": {
    label: "Máy miễn dịch", interval: 3,
    checklist: ["Vệ sinh kim hút, trạm rửa", "Kiểm tra bộ đo quang (PMT), buồng tối", "Kiểm tra nhiệt độ ủ 37°C và khay lạnh", "Kiểm tra bơm, van, đường ống; thay lọc", "Kiểm tra cơ cấu cấp cuvette / đầu côn", "Hiệu chuẩn và chạy QC"],
  },
  "dong-mau": {
    label: "Máy đông máu", interval: 3,
    checklist: ["Vệ sinh kênh đo, đầu dò quang / từ", "Kiểm tra nhiệt độ 37°C", "Vệ sinh kim hút / pipet", "Kiểm tra cuvette, bi từ", "Chạy QC PT, APTT, Fibrinogen"],
  },
};

export type CatalogItem = { id: string; name: string; title: string; code: string; category: Category; brand: string; origin: string; summary: string; url: string };

export const catalog: CatalogItem[] = [
  { id: "cs-t180", name: "DIRUI CS-T180", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-T180", code: "CS-T180", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "180 test/h, 80 vị trí mẫu & thuốc thử, 12 bước sóng", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-t180" },
  { id: "cs-680", name: "DIRUI CS-680", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-680", code: "CS-680", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "600 test/h (1.000 với ISE), 112 vị trí thuốc thử, 12 bước sóng", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-680" },
  { id: "cs-600b", name: "DIRUI CS-600B", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-600B", code: "CS-600B", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "600 test/h, 88 test so màu đồng thời, 3 kim hút ceramic", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-600b" },
  { id: "cs-480", name: "DIRUI CS-480", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-480", code: "CS-480", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "400 test/h, 115 vị trí mẫu, 112 vị trí thuốc thử, dải 3.6 Abs", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-480" },
  { id: "cs-400", name: "DIRUI CS-400", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-400", code: "CS-400", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "400 test/h, 3 kim hút riêng, cảm biến phát hiện cục đông", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-400" },
  { id: "cs-300b", name: "DIRUI CS-300B", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-300B", code: "CS-300B", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "300 test/h (450 với ISE), 115 vị trí mẫu, 20 vị trí STAT", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-300b" },
  { id: "cs-1600", name: "DIRUI CS-1600", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-1600", code: "CS-1600", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "tới 7.040 test/h, nạp mẫu đường ray tự động", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-1600" },
  { id: "cs-t240", name: "DIRUI CS-T240", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-T240", code: "CS-T240", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "240 test/h, khay làm mát 67 vị trí, kim hút nano chống va chạm", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-t240" },
  { id: "cs-t300", name: "DIRUI CS-T300", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-T300", code: "CS-T300", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "300 test/h, 67 vị trí mẫu & thuốc thử làm mát 24/24, kết nối LIS", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-t300" },
  { id: "cs-1200", name: "DIRUI CS-1200", title: "Máy xét nghiệm sinh hóa tự động DIRUI CS-1200", code: "CS-1200", category: "sinh-hoa", brand: "Dirui", origin: "Trung Quốc", summary: "800 test/h sinh hóa, 160 cuvette phản ứng, 140 vị trí mẫu", url: "https://thietbiytegroup.com/san-pham/chi-tiet/cs-1200" },
  { id: "bf-6900", name: "DIRUI BF-6900", title: "Máy xét nghiệm huyết học tự động Dirui BF-6900", code: "BF-6900", category: "huyet-hoc", brand: "Dirui", origin: "Trung Quốc", summary: "35 thông số, 60 test/h, 25 µL mẫu", url: "https://thietbiytegroup.com/san-pham/chi-tiet/bf-6900" },
  { id: "bcc-3900", name: "DIRUI BCC-3900", title: "Máy xét nghiệm huyết học Dirui BCC-3900", code: "BCC-3900", category: "huyet-hoc", brand: "Dirui", origin: "Trung Quốc", summary: "21 thông số, 70 test/h, chỉ 6 µL máu, lưu 500.000 kết quả", url: "https://thietbiytegroup.com/san-pham/chi-tiet/bcc-3900" },
  { id: "hc-300", name: "DIRUI HC-300", title: "Máy xét nghiệm nước tiểu DIRUI HC-300", code: "HC-300", category: "nuoc-tieu", brand: "Dirui", origin: "Trung Quốc", summary: "màn hình cảm ứng màu, 120 test/h, 14 thông số, lưu 10.000 kết quả qua thẻ SD", url: "https://thietbiytegroup.com/san-pham/chi-tiet/hc-300" },
  { id: "h-1600", name: "DIRUI H-1600", title: "Máy xét nghiệm nước tiểu tự động DIRUI H-1600", code: "H-1600", category: "nuoc-tieu", brand: "Dirui", origin: "Trung Quốc", summary: "240 test/h, 14 thông số sinh hóa + 4 thông số vật lý, kết nối LIS 2 chiều", url: "https://thietbiytegroup.com/san-pham/chi-tiet/h-1600" },
  { id: "h-800", name: "DIRUI H-800", title: "Máy xét nghiệm nước tiểu tự động DIRUI H-800", code: "H-800", category: "nuoc-tieu", brand: "Dirui", origin: "Trung Quốc", summary: "240 mẫu/h, công nghệ nhỏ giọt chống nhiễm chéo, màn hình cảm ứng, đọc mã vạch", url: "https://thietbiytegroup.com/san-pham/chi-tiet/h-800" },
  { id: "h-500", name: "DIRUI H-500", title: "Máy xét nghiệm nước tiểu DIRUI H-500", code: "H-500", category: "nuoc-tieu", brand: "Dirui", origin: "Trung Quốc", summary: "514 test/giờ, 11 thông số, in kết quả ngay", url: "https://thietbiytegroup.com/san-pham/chi-tiet/may-xet-nghiem-nuoc-tieu-dirui-h-500" },
  { id: "h-100", name: "DIRUI H-100", title: "Máy xét nghiệm nước tiểu DIRUI H-100", code: "H-100", category: "nuoc-tieu", brand: "Dirui", origin: "Trung Quốc", summary: "60/120 que/giờ, nguồn sáng lạnh 4 bước sóng, xử lý que thải tự động, in kết quả ngay", url: "https://thietbiytegroup.com/san-pham/chi-tiet/h-100" },
  { id: "dus-r-720", name: "DFI DUS R-720", title: "Máy xét nghiệm nước tiểu DFI DUS R-720", code: "DUS R-720", category: "nuoc-tieu", brand: "DFI", origin: "Hàn Quốc", summary: "720 test/giờ, tự phân tích sau khi đặt que, kết nối LIS", url: "https://thietbiytegroup.com/san-pham/chi-tiet/dus-r-720" },
  { id: "dus-r-300", name: "DFI DUS R-300", title: "Máy xét nghiệm nước tiểu DFI DUS R-300", code: "DUS R-300", category: "nuoc-tieu", brand: "DFI", origin: "Hàn Quốc", summary: "300 test/giờ, tối đa 1.000 test/giờ, khay nhiều que, kết nối LIS", url: "https://thietbiytegroup.com/san-pham/chi-tiet/dus-r-300" },
  { id: "dus-r-50s", name: "DFI DUS R-50S", title: "Máy xét nghiệm nước tiểu DFI DUS R-50S", code: "DUS R-50S", category: "nuoc-tieu", brand: "DFI", origin: "Hàn Quốc", summary: "kết quả sau 60 giây, tối đa 120 test/giờ, đo Microalbumin", url: "https://thietbiytegroup.com/san-pham/chi-tiet/dus-r-50s" },
  { id: "ac9803", name: "Audicom AC9803", title: "Máy xét nghiệm điện giải Audicom AC9803 gồm các chất NA, K, CL, CA/LI", code: "AC9803", category: "dien-giai", brand: "Audicom", origin: "Trung Quốc", summary: "Máy xét nghiệm điện giải Audicom AC9803 đo K, Na, Cl, Ca hoặc Li, pH trong ≤90 giây, 26 vị trí mẫu, đọc mã vạch", url: "https://thietbiytegroup.com/san-pham/chi-tiet/ac9803" },
  { id: "ac9203", name: "Audicom AC9203", title: "Máy xét nghiệm điện giải Audicom AC9203", code: "AC9203", category: "dien-giai", brand: "Audicom", origin: "Trung Quốc", summary: "Máy xét nghiệm điện giải Audicom AC9203 đo K, Na, Cl, Ca, pH trong ≤45 giây với 160 µL mẫu, màn hình cảm ứng", url: "https://thietbiytegroup.com/san-pham/chi-tiet/ac9203" },
  { id: "quo-test", name: "EKF Quo-Test HbA1c", title: "Máy xét nghiệm HbA1c EKF", code: "Quo-Test", category: "hba1c", brand: "EKF", origin: "Đức", summary: "4 µL máu đầu ngón tay, kết quả theo %, mmol/mol và eAG, lưu 7.000 kết quả", url: "https://thietbiytegroup.com/san-pham/chi-tiet/hba1c" },
  { id: "istar-500", name: "YHLO iStar 500", title: "Máy xét nghiệm miễn dịch hóa phát quang - iStar 500 YHLO", code: "iStar 500", category: "mien-dich", brand: "YHLO", origin: "Trung Quốc", summary: "đơn test, 36 test/giờ, kết quả đầu tiên sau 11 phút, 5 vị trí mẫu", url: "https://thietbiytegroup.com/san-pham/chi-tiet/istar-500" },
  { id: "ocg-102", name: "Wondfo OCG-102", title: "Máy xét nghiệm đông máu Wondfo OCG-102", code: "OCG-102", category: "dong-mau", brand: "Wondfo", origin: "Trung Quốc", summary: "que khô PT/INR, APTT, FIB, nặng 850 g, pin sạc, kết nối LIS", url: "https://thietbiytegroup.com/san-pham/chi-tiet/ocg-102" },
];

export const catalogImage = (id: string) => `/devices/${id}.webp`;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
// Mã dài khớp trước (CS-1600 trước CS-600B...) để không nhận nhầm
const byCodeLength = [...catalog].sort((a, b) => norm(b.code).length - norm(a.code).length);

// Dòng máy của 1 thiết bị: theo catalog_id đã chọn, không thì đoán theo mã máy trong tên/model
export function catalogFor(d: { catalog_id?: string | null; name?: string | null; model?: string | null }) {
  if (d.catalog_id) return catalog.find((c) => c.id === d.catalog_id);
  const text = norm(`${d.name ?? ""} ${d.model ?? ""}`);
  return text ? byCodeLength.find((c) => text.includes(norm(c.code))) : undefined;
}

// Máy chưa gán dòng: đoán loại theo tên ("Máy xét nghiệm sinh hóa"...) để vẫn có ảnh thật đại diện + mẫu bảo dưỡng
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();
const keywords: [RegExp, Category][] = [
  [/sinh hoa|biochem/, "sinh-hoa"], [/huyet hoc|cong thuc mau|hematolog/, "huyet-hoc"], [/nuoc tieu|urin/, "nuoc-tieu"],
  [/dien giai|electrolyte|ise/, "dien-giai"], [/hba1c/, "hba1c"], [/mien dich|immuno/, "mien-dich"], [/dong mau|coagul/, "dong-mau"],
];
const representative: Record<Category, string> = {
  "sinh-hoa": "cs-680", "huyet-hoc": "bf-6900", "nuoc-tieu": "h-800", "dien-giai": "ac9803", hba1c: "quo-test", "mien-dich": "istar-500", "dong-mau": "ocg-102",
};
type D = Parameters<typeof catalogFor>[0];
export function categoryFor(d: D): Category | null {
  const c = catalogFor(d);
  if (c) return c.category;
  const text = plain(`${d.name ?? ""} ${d.model ?? ""}`);
  return keywords.find(([re]) => re.test(text))?.[1] ?? null;
}
export function imageFor(d: D): string | null {
  const c = catalogFor(d);
  if (c) return catalogImage(c.id);
  const cat = categoryFor(d);
  return cat ? catalogImage(representative[cat]) : null;
}
