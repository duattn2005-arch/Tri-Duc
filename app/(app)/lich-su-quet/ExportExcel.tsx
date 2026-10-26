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
      className="btn-outline"
      onClick={async () => {
        setBusy(true);
        const { default: writeXlsxFile } = await import("write-excel-file/browser");
        await writeXlsxFile(
          [header.map((value) => ({ value, fontWeight: "bold" as const })), ...rows.map((r) => r.map((value) => ({ value })))],
          { columns: header.map((h) => ({ width: Math.max(14, h.length + 4) })) },
        ).toFile(fileName);
        setBusy(false);
      }}
    >
      <Download className="w-4 h-4" />{busy ? "Đang xuất..." : "Xuất Excel"}
    </button>
  );
}
