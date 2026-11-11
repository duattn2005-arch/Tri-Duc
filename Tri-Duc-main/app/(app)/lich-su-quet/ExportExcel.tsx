"use client";

import { useState } from "react";
import { Download } from "lucide-react";

// Xuất đúng các dòng đang lọc ra file .xlsx
export function ExportExcel({ header, rows, fileName }: { header: string[]; rows: string[][]; fileName: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy || !rows.length}
      title={rows.length ? "Xuất các lượt quét đang hiển thị ra file Excel" : "Không có dữ liệu để xuất"}
      className="btn-outline"
      onClick={async () => {
        setBusy(true);
        try {
          const { default: writeXlsxFile } = await import("write-excel-file/browser");
          await writeXlsxFile(
            [header.map((value) => ({ value, fontWeight: "bold" as const })), ...rows.map((r) => r.map((value) => ({ value })))],
            // Cột rộng theo nội dung dài nhất (tối đa 60 ký tự)
            { columns: header.map((h, i) => ({ width: Math.min(60, Math.max(14, h.length + 4, ...rows.map((r) => (r[i]?.length ?? 0) + 2))) })) },
          ).toFile(fileName);
        } catch {
          alert("Không xuất được file Excel. Thử lại sau.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download className="w-4 h-4" />{busy ? "Đang xuất..." : "Xuất Excel"}
    </button>
  );
}
