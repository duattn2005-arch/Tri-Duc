import { FileSpreadsheet, Download } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui";

// File mẫu Excel nằm ở public/bieu-mau/ (tên bỏ dấu); tải về bằng tên tiếng Việt gốc
const groups: { title: string; files: { name: string; file: string }[] }[] = [
  {
    title: "Danh mục",
    files: [
      { name: "Danh mục hàng hóa", file: "danh-muc-hang-hoa.xlsx" },
      { name: "Danh mục khách hàng", file: "danh-muc-khach-hang.xlsx" },
      { name: "Danh mục nhà cung cấp", file: "danh-muc-nha-cung-cap.xlsx" },
      { name: "Danh mục nhân viên", file: "danh-muc-nhan-vien.xls" },
    ],
  },
  {
    title: "Kho & bán hàng",
    files: [
      { name: "Mẫu tồn kho", file: "mau-ton-kho.xlsx" },
      { name: "Sổ chi tiết bán hàng", file: "so-chi-tiet-ban-hang.xlsx" },
    ],
  },
  {
    title: "Kế toán & công nợ",
    files: [
      { name: "Tổng hợp công nợ phải thu", file: "tong-hop-cong-no-phai-thu.xlsx" },
      { name: "Tổng hợp công nợ phải trả", file: "tong-hop-cong-no-phai-tra.xlsx" },
      { name: "Sổ chi tiết tiền vay", file: "so-chi-tiet-tien-vay.xlsx" },
      { name: "Sổ tiền gửi ngân hàng", file: "so-tien-gui-ngan-hang.xlsx" },
    ],
  },
];

export default function BieuMauPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Biểu mẫu Excel" subtitle="Tải file mẫu về điền rồi dùng" />
      {groups.map((g) => (
        <Card key={g.title} title={g.title}>
          <ul className="divide-y divide-[var(--c-border,#E2E8F0)]">
            {g.files.map((f) => (
              <li key={f.file} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-2 text-sm">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                  {f.name}
                  <span className="text-xs text-muted uppercase">.{f.file.split(".").pop()}</span>
                </span>
                <a className="btn-outline" href={`/bieu-mau/${f.file}`} download={`${f.name}.${f.file.split(".").pop()}`}>
                  <Download className="w-4 h-4" />Tải về
                </a>
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}
