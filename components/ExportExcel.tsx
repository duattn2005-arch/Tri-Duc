"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { writeTable } from "@/lib/excel";
import { confirmSpelling } from "@/components/SpellCheck";

// Xuất bảng đang lọc ra file .xlsx (đi cùng nút Xem trước / In ở các trang danh sách)
export function ExportExcel({ header, rows, fileName, label = "Xuất Excel" }: { header: string[]; rows: (string | number)[][]; fileName: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      title="Xuất dữ liệu đang lọc ra file Excel"
      className="btn-outline"
      onClick={async () => {
        if (!(await confirmSpelling([...header, ...rows.flat()], "xuất Excel"))) return;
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
      <Download className="w-4 h-4" />{busy ? "Đang xuất..." : label}
    </button>
  );
}
