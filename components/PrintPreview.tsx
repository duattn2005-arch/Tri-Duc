"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FileDown, FileSpreadsheet, FileText, Loader2, Printer, X } from "lucide-react";
import { toast } from "@/components/Toaster";
import { brand } from "@/config/brand";
import { elementsToPdf, mountHtml, plainName as plain, printHtml, saveBlob } from "@/lib/docExport";
import { writeTable } from "@/lib/excel";
import { confirmSpelling } from "@/components/SpellCheck";

type Cell = string | number;

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (v: Cell) => (typeof v === "number" ? v.toLocaleString("vi-VN", { maximumFractionDigits: 2 }) : v);

// Tờ A4: đầu trang công ty, tiêu đề, bảng có STT, chỗ ký.
// preview = thêm nền xám + tờ giấy + tự thu nhỏ vừa khung; pdf = tờ giấy trắng đúng khổ để chụp thành PDF
function sheetHtml({ title, subtitle, header, rows, landscape, preview, pdf, signers = ["Người lập", "Thủ kho"] }: { title: string; subtitle?: string; signers?: string[]; header: string[]; rows: Cell[][]; landscape: boolean; preview?: boolean; pdf?: boolean }) {
  const now = new Date();
  const company = [
    `<b>${esc(brand.companyName.toUpperCase())}</b>`,
    brand.address && `Địa chỉ: ${esc(brand.address)}`,
    brand.phone && `Điện thoại: ${esc(brand.phone)}`,
    brand.taxCode && `Mã số thuế: ${esc(brand.taxCode)}`,
  ].filter(Boolean).map((l) => `<div>${l}</div>`).join("");
  const numCol = header.map((_, i) => rows.length > 0 && rows.every((r) => typeof r[i] === "number" || r[i] === "" || r[i] == null));
  const w = landscape ? "297mm" : "210mm", h = landscape ? "210mm" : "297mm";
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 12mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Times New Roman", Times, serif; font-size: 12pt; color: #000; }
.co { font-size: 11pt; line-height: 1.4; }
h1 { text-align: center; text-transform: uppercase; font-size: 16pt; margin: 14pt 0 2pt; }
.sub { text-align: center; font-style: italic; margin-bottom: 10pt; }
table { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
th, td { border: 0.5pt solid #000; padding: 3pt 4pt; vertical-align: top; }
th { background: #eee; font-weight: bold; text-align: center; vertical-align: middle; }
td.n { text-align: right; white-space: nowrap; } td.c { text-align: center; }
tr, .end { page-break-inside: avoid; break-inside: avoid; }
.date { text-align: right; font-style: italic; margin-top: 14pt; padding-right: 10mm; }
.sign { display: flex; justify-content: space-around; text-align: center; margin-top: 6pt; page-break-inside: avoid; }
.sign div { width: 40%; } .sign i { font-size: 10.5pt; } .sign .gap { height: 22mm; }
${preview ? `@media screen { html { background: #e2e8f0; } body { padding: 12px; }
  .page { background: #fff; width: ${w}; min-height: ${h}; padding: 12mm; margin: 0 auto; box-shadow: 0 6px 24px rgba(15,23,42,.18); transform-origin: top center; } }` : ""}
${pdf ? `.page { background: #fff; width: ${w}; padding: 12mm; }` : ""}
</style></head><body><div class="page">
<div class="co">${company}</div>
<h1>${esc(title)}</h1>
<div class="sub">${subtitle ? `${esc(subtitle)} · ` : ""}Ngày lập: ${now.toLocaleDateString("vi-VN")}</div>
<table><thead><tr><th style="width:9mm">STT</th>${header.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead>
<tbody>${rows.length ? "" : `<tr><td class="c" colspan="${header.length + 1}"><i>Không có dữ liệu</i></td></tr>`}${rows.map((r, i) => `<tr><td class="c">${i + 1}</td>${header.map((_, j) => `<td${numCol[j] ? ' class="n"' : ""}>${esc(fmt(r[j] ?? ""))}</td>`).join("")}</tr>`).join("")}</tbody></table>
<div class="end"><div class="date">Ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}</div>
<div class="sign">${signers.map((s) => `<div><b>${esc(s)}</b><br><i>(Ký, ghi rõ họ tên)</i><div class="gap"></div></div>`).join("")}</div></div>
</div>${preview ? `<script>(function(){var p=document.querySelector('.page');function fit(){p.style.zoom=1;p.style.zoom=Math.min(1,(innerWidth-24)/p.offsetWidth);}addEventListener('resize',fit);fit();})();</script>` : ""}</body></html>`;
}

// Xem trước / In / Tải Word cho bảng đang lọc (cùng header + rows với nút Xuất Excel)
export function PrintPreview({ title, subtitle, header, rows, fileName, landscape, signers }: { title: string; subtitle?: string; signers?: string[]; header: string[]; rows: Cell[][]; fileName: string; landscape?: boolean }) {
  const [open, setOpen] = useState(false);
  const [land, setLand] = useState(landscape ?? header.length + 1 > 7);
  const props = { title, subtitle, header, rows, signers, landscape: land };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  const [busy, setBusy] = useState("");
  const name = plain(fileName.replace(/\.\w+$/, ""));
  const texts = () => [title, subtitle, ...header, ...rows.flat()];
  const job = (kind: string, fn: () => Promise<void>) => async () => {
    if (!(await confirmSpelling(texts(), `tải ${kind}`))) return;
    setBusy(kind);
    try { await fn(); } catch { toast(`Không tạo được file ${kind}`, true); } finally { setBusy(""); }
  };
  const print = async () => { if (await confirmSpelling(texts(), "in")) printHtml(sheetHtml(props)); };
  const word = job("Word", () => saveBlob(new Blob(["﻿" + sheetHtml(props)], { type: "application/msword" }), `${name}.doc`));
  const pdf = job("PDF", async () => {
    const f = await mountHtml(sheetHtml({ ...props, pdf: true }), land ? 297 : 210);
    try { await elementsToPdf([f.contentDocument!.querySelector<HTMLElement>(".page")!], name, land); } finally { f.remove(); }
  });
  const excel = job("Excel", () => writeTable(header, rows, `${name}.xlsx`));
  const icon = (kind: string, I: typeof Printer) => (busy === kind ? <Loader2 className="w-4 h-4 animate-spin" /> : <I className="w-4 h-4" strokeWidth={1.75} />);
  const pick = (on: boolean) => `px-3 min-h-11 lg:min-h-9 rounded-lg text-sm font-semibold ${on ? "bg-primary text-white" : "text-muted hover:text-fg"}`;

  return (
    <>
      <button type="button" className="btn-outline" onClick={() => setOpen(true)} title="Xem trước tờ A4 rồi in">
        <Printer className="w-4 h-4" strokeWidth={1.75} />Xem trước / In
      </button>
      {open && createPortal(
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-2 sm:p-4" onClick={(e) => e.target === e.currentTarget && setOpen(false)} role="dialog" aria-modal="true" aria-label={`Xem trước: ${title}`}>
          <div className="card w-full max-w-6xl flex flex-col max-h-full overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 sm:p-4 border-b border-line">
              <h2 className="font-bold text-fg">Xem trước: {title}</h2>
              <div className="flex items-center gap-2">
                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-soft border border-line">
                  <button type="button" className={pick(!land)} onClick={() => setLand(false)}>A4 Dọc</button>
                  <button type="button" className={pick(land)} onClick={() => setLand(true)}>A4 Ngang</button>
                </div>
                <button type="button" onClick={() => setOpen(false)} className="w-11 h-11 rounded-xl flex items-center justify-center text-muted hover:bg-soft" aria-label="Đóng"><X className="w-5 h-5" strokeWidth={1.75} /></button>
              </div>
            </div>
            <iframe title={`Xem trước ${title}`} srcDoc={sheetHtml({ ...props, preview: true })} className="w-full h-[70vh] bg-[#e2e8f0]" />
            <div className="grid grid-cols-2 sm:flex sm:justify-end gap-2 p-3 sm:p-4 border-t border-line">
              <button type="button" className="btn-primary" onClick={print}><Printer className="w-4 h-4" strokeWidth={1.75} />In</button>
              <button type="button" className="btn-outline" disabled={!!busy} onClick={pdf}>{icon("PDF", FileDown)}Tải PDF</button>
              <button type="button" className="btn-outline" disabled={!!busy} onClick={word}>{icon("Word", FileText)}Tải Word</button>
              <button type="button" className="btn-outline" disabled={!!busy} onClick={excel}>{icon("Excel", FileSpreadsheet)}Tải Excel</button>
              <button type="button" className="btn-outline col-span-2 sm:col-span-1" onClick={() => setOpen(false)}>Đóng</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
