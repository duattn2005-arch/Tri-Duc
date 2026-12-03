import { ExportExcel } from "@/components/ExportExcel";
import { PrintPreview } from "@/components/PrintPreview";

type Cell = string | number;

// Cặp nút chuẩn cho mọi trang danh sách / báo cáo: "Xem trước / In" (in, tải PDF, Word, Excel) + "Xuất Excel".
// header/rows = đúng các dòng đang lọc trên màn hình.
export function ListExport({ title, subtitle, header, rows, fileName, landscape }: {
  title: string; subtitle?: string; header: string[]; rows: Cell[][]; fileName: string; landscape?: boolean;
}) {
  const base = fileName.replace(/\.\w+$/, "");
  return <>
    <PrintPreview title={title} subtitle={subtitle} header={header} rows={rows} fileName={base} landscape={landscape} signers={["Người lập", "Thủ trưởng đơn vị"]} />
    <ExportExcel fileName={`${base}.xlsx`} header={header} rows={rows} />
  </>;
}
