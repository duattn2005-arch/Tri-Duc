// Danh mục sản phẩm (máy) lưu ở bảng products (quản lý ở tab Sản phẩm, /thiet-bi?tab=san-pham);
// file này giữ loại máy + mẫu bảo dưỡng và các hàm nhận dạng dòng máy của thiết bị.

export type Category = "sinh-hoa" | "huyet-hoc" | "nuoc-tieu" | "dien-giai" | "hba1c" | "mien-dich" | "dong-mau" | "khac";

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
  khac: {
    label: "Thiết bị khác", interval: 6,
    checklist: ["Vệ sinh tổng thể, kiểm tra ngoại quan", "Kiểm tra nguồn điện, dây cáp, tiếp địa", "Kiểm tra chức năng hoạt động theo hướng dẫn hãng", "Thay vật tư tiêu hao (nếu có)", "Ghi nhận thông số, đề xuất sửa chữa"],
  },
  "dong-mau": {
    label: "Máy đông máu", interval: 3,
    checklist: ["Vệ sinh kênh đo, đầu dò quang / từ", "Kiểm tra nhiệt độ 37°C", "Vệ sinh kim hút / pipet", "Kiểm tra cuvette, bi từ", "Chạy QC PT, APTT, Fibrinogen"],
  },
};

export type Product = { id: string; name: string; title: string; code: string; category: string; brand: string; origin: string; summary: string; url: string | null; image: string | null; sort: number };

export const isCategory = (v: string): v is Category => v in categories;
export const productCategory = (p: Product): Category => (isCategory(p.category) ? p.category : "khac");
// Ảnh: đường dẫn tĩnh (/devices/...) hoặc tệp trong bucket công khai "products"
export const productImage = (p: Pick<Product, "image">) =>
  !p.image ? null : p.image.startsWith("/") || p.image.startsWith("http") ? p.image : `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/products/${p.image}`;

type D = { catalog_id?: string | null; name?: string | null; model?: string | null };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").toLowerCase();

// Dòng máy của 1 thiết bị: theo catalog_id đã chọn, không thì đoán theo mã máy trong tên/model (mã dài khớp trước)
export function catalogFor(d: D, products: Product[]) {
  if (d.catalog_id) return products.find((p) => p.id === d.catalog_id);
  const text = norm(`${d.name ?? ""} ${d.model ?? ""}`);
  if (!text) return undefined;
  return [...products].filter((p) => norm(p.code).length >= 3).sort((a, b) => norm(b.code).length - norm(a.code).length).find((p) => text.includes(norm(p.code)));
}

// Máy chưa gán dòng: đoán loại theo tên ("Máy xét nghiệm sinh hóa"...) để vẫn có ảnh thật đại diện + mẫu bảo dưỡng
const keywords: [RegExp, Category][] = [
  [/sinh hoa|biochem/, "sinh-hoa"], [/huyet hoc|cong thuc mau|hematolog/, "huyet-hoc"], [/nuoc tieu|urin/, "nuoc-tieu"],
  [/dien giai|electrolyte|ise/, "dien-giai"], [/hba1c/, "hba1c"], [/mien dich|immuno/, "mien-dich"], [/dong mau|coagul/, "dong-mau"],
];
const representative: Partial<Record<Category, string>> = {
  "sinh-hoa": "cs-680", "huyet-hoc": "bf-6900", "nuoc-tieu": "h-800", "dien-giai": "ac9803", hba1c: "quo-test", "mien-dich": "istar-500", "dong-mau": "ocg-102",
};
export function categoryFor(d: D, products: Product[]): Category | null {
  const c = catalogFor(d, products);
  if (c) return productCategory(c);
  const text = plain(`${d.name ?? ""} ${d.model ?? ""}`);
  return keywords.find(([re]) => re.test(text))?.[1] ?? null;
}
export function imageFor(d: D, products: Product[]): string | null {
  const c = catalogFor(d, products);
  if (c) return productImage(c);
  const cat = categoryFor(d, products);
  const rep = cat && products.find((p) => p.id === representative[cat]);
  return rep ? productImage(rep) : null;
}
