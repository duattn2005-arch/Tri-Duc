// Xuất bảng ra .xlsx: tiêu đề in đậm, cố định dòng tiêu đề và bật bộ lọc (AutoFilter) cho cả bảng
type Cell = string | number | null | undefined;

const sheetXml = "xl/worksheets/sheet{id}.xml" as const;

export async function writeTable(header: string[], rows: Cell[][], fileName: string) {
  const [{ default: writeXlsxFile }, u] = await Promise.all([import("write-excel-file/browser"), import("write-excel-file/utility")]);
  // write-excel-file không có sẵn AutoFilter: chèn <autoFilter ref="A1:…"/> vào sheet theo đúng thứ tự phần tử của XLSX
  const ref = `A1:${u.getCellAddress(rows.length, header.length - 1)}`;
  const autoFilter = {
    files: { transform: { [sheetXml]: { transform: (xml: string) => xml.includes("<autoFilter") ? xml
      : u.insertElementMarkupAccordingToOrderOfSiblings(xml, u.getSelfClosingTagMarkup("autoFilter", { ref }), u.getOrderOfSiblings(sheetXml, "worksheet") ?? [], "worksheet") } } },
  };
  await writeXlsxFile(
    [header.map((value) => ({ value, fontWeight: "bold" as const })), ...rows.map((r) => r.map((value) => ({ value: value ?? undefined })))],
    // Cột rộng theo nội dung dài nhất (tối đa 60 ký tự); +3 chỗ cho nút lọc
    { columns: header.map((h, i) => ({ width: Math.min(60, Math.max(14, h.length + 6, ...rows.map((r) => String(r[i] ?? "").length + 2))) })), stickyRowsCount: 1 },
    { features: [autoFilter] },
  ).toFile(fileName);
}
