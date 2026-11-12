"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileDown, FileUp, Loader2 } from "lucide-react";
import { toast } from "@/components/Toaster";
import { importRecords } from "@/app/(app)/_records/actions";

// Đọc dòng tiêu đề + dữ liệu của sheet đầu thành mảng { "<tiêu đề>": giá trị }
export async function readExcelRows(file: File) {
  const { readSheet } = await import("read-excel-file/browser");
  const data = (await readSheet(file)) as unknown[][];
  const [head = [], ...body] = data;
  const keys = head.map((h) => String(h ?? "").trim());
  return body.filter((r) => r.some((c) => c !== null && String(c).trim() !== ""))
    .map((r) => Object.fromEntries(keys.map((k, i) => [k, r[i] instanceof Date ? (r[i] as Date).toISOString().slice(0, 10) : r[i] ?? null])));
}

export async function downloadTemplate(labels: string[], fileName: string) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  await writeXlsxFile([labels.map((value) => ({ value, fontWeight: "bold" as const }))], { columns: labels.map((l) => ({ width: Math.max(14, l.length + 4) })) }).toFile(fileName);
}

// Nút "Tải mẫu" + "Up Excel" cho 1 danh mục trong lib/records.ts; tham chiếu ghi bằng mã hoặc tên
export function ExcelImport({ resKey, labels, fileName }: { resKey: string; labels: string[]; fileName: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <>
      <button type="button" className="btn-outline" title="Tải file Excel mẫu (dòng tiêu đề)" onClick={() => downloadTemplate(labels, fileName).catch(() => toast("Không tạo được file mẫu", true))}>
        <FileDown className="w-4 h-4" />Tải mẫu
      </button>
      <button type="button" className="btn-outline" disabled={busy} title="Nhập dữ liệu từ file Excel (.xlsx) theo mẫu" onClick={() => input.current?.click()}>
        {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}Up Excel
      </button>
      <input ref={input} type="file" accept=".xlsx" hidden onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        setBusy(true);
        try {
          const res = await importRecords(resKey, await readExcelRows(file));
          if (res.error) toast(res.error, true);
          else { toast(`Đã nhập ${res.count} dòng`); router.refresh(); }
        } catch {
          toast("Không đọc được file. Dùng file .xlsx theo mẫu.", true);
        } finally {
          setBusy(false);
        }
      }} />
    </>
  );
}
