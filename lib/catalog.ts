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

export type CatalogItem = { id: string; name: string; code: string; category: Category };

export const catalog: CatalogItem[] = [
  ...["CS-T180", "CS-680", "CS-600B", "CS-480", "CS-400", "CS-300B", "CS-1600", "CS-T240", "CS-T300", "CS-1200"].map((c) => ({ id: c.toLowerCase(), name: `DIRUI ${c}`, code: c, category: "sinh-hoa" as const })),
  { id: "bf-6900", name: "DIRUI BF-6900", code: "BF-6900", category: "huyet-hoc" },
  { id: "bcc-3900", name: "DIRUI BCC-3900", code: "BCC-3900", category: "huyet-hoc" },
  ...["HC-300", "H-1600", "H-800", "H-500", "H-100"].map((c) => ({ id: c.toLowerCase(), name: `DIRUI ${c}`, code: c, category: "nuoc-tieu" as const })),
  ...["R-720", "R-300", "R-50S"].map((c) => ({ id: `dus-${c.toLowerCase()}`, name: `DFI DUS ${c}`, code: `DUS ${c}`, category: "nuoc-tieu" as const })),
  { id: "ac9803", name: "Audicom AC9803", code: "AC9803", category: "dien-giai" },
  { id: "ac9203", name: "Audicom AC9203", code: "AC9203", category: "dien-giai" },
  { id: "quo-test", name: "EKF Quo-Test HbA1c", code: "Quo-Test", category: "hba1c" },
  { id: "istar-500", name: "YHLO iStar 500", code: "iStar 500", category: "mien-dich" },
  { id: "ocg-102", name: "Wondfo OCG-102", code: "OCG-102", category: "dong-mau" },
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
