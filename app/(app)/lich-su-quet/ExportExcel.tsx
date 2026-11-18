"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { writeTable } from "@/lib/excel";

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
          await writeTable(header, rows, fileName);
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
