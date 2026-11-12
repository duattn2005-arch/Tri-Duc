"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileDown, Loader2, Upload } from "lucide-react";
import { toast } from "@/components/Toaster";
import { downloadTemplate, readExcelRows } from "@/components/records/ExcelImport";
import { importDebt } from "./actions";

const header = ["Mã KH", "Tên khách hàng", "Địa chỉ", "MST", "Đại diện", "Dư đầu kỳ", "Phát sinh", "Thanh toán"];

// Nhập sổ công nợ từ Excel: trùng Mã KH thì cập nhật (khi chọn gộp); phát sinh/thanh toán ghi vào ngày chọn
export function DebtImport({ today }: { today: string }) {
  const [file, setFile] = useState<File>();
  const [merge, setMerge] = useState(true);
  const [date, setDate] = useState(today);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Cột cần có: <b className="text-fg">{header.join(", ")}</b> (bỏ dấu cũng được). Phát sinh → hóa đơn phải thu, Thanh toán → phiếu thu vào ngày chọn bên dưới.</p>
      <button type="button" className="btn-outline" onClick={() => downloadTemplate(header, "Mau-cong-no.xlsx")}><FileDown className="w-4 h-4" />Tải file Excel mẫu</button>
      <label className="block"><span className="label">File Excel (.xlsx)</span><input type="file" accept=".xlsx" className="input" onChange={(e) => setFile(e.target.files?.[0])} /></label>
      <label className="block"><span className="label">Ngày ghi nhận phát sinh / thanh toán</span><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={merge} onChange={(e) => setMerge(e.target.checked)} className="h-5 w-5" />Gộp vào dữ liệu hiện có (trùng Mã KH thì cập nhật)</label>
      <button type="button" className="btn-primary" disabled={!file || pending} onClick={() => start(async () => {
        try {
          const res = await importDebt(await readExcelRows(file!), merge, date);
          if (res.error) toast(res.error, true);
          else { toast(`Đã nhập ${res.count} khách hàng`); router.refresh(); }
        } catch { toast("Không đọc được file. Dùng file .xlsx theo mẫu.", true); }
      })}>{pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Nhập dữ liệu</button>
    </div>
  );
}
