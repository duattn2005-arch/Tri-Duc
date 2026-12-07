"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Loader2, Printer, X } from "lucide-react";
import { toast } from "@/components/Toaster";
import { printHtml } from "@/lib/docExport";

// Xem trước + In file: ảnh, PDF, video/âm thanh, chữ (txt/csv/xml...), Excel .xlsx (dựng bảng). Word/PowerPoint/.xls: tải về để mở.
export type PreviewKind = "img" | "pdf" | "video" | "audio" | "text" | "sheet" | "office" | "zip" | "other";
export function previewKind(name: string): PreviewKind {
  const e = name.split(".").pop()?.toLowerCase() ?? "";
  if (["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg"].includes(e)) return "img";
  if (e === "pdf") return "pdf";
  if (["mp4", "webm", "mov", "m4v"].includes(e)) return "video";
  if (["mp3", "wav", "m4a", "ogg"].includes(e)) return "audio";
  if (["txt", "csv", "json", "md", "log", "xml"].includes(e)) return "text";
  if (e === "xlsx") return "sheet";
  if (["doc", "docx", "xls", "ppt", "pptx", "odt", "ods", "rtf"].includes(e)) return "office";
  if (e === "zip") return "zip";
  return "other";
}
export const canPreview = (name: string) => !["office", "zip", "other"].includes(previewKind(name));
export const canPrint = (name: string) => ["img", "pdf", "text", "sheet"].includes(previewKind(name));

type Sheet = { sheet: string; data: unknown[][] };
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const cell = (v: unknown) => (v instanceof Date ? v.toLocaleDateString("vi-VN") : typeof v === "number" ? v.toLocaleString("vi-VN", { maximumFractionDigits: 4 }) : v == null ? "" : String(v));

async function readSheets(url: string): Promise<Sheet[]> {
  const blob = await fetch(url).then((r) => { if (!r.ok) throw new Error("Không tải được file"); return r.blob(); });
  const { default: readXlsxFile } = await import("read-excel-file/browser");
  return (await readXlsxFile(blob)) as Sheet[];
}
const sheetHtml = (s: Sheet) => `<h3>${esc(s.sheet)}</h3><table>${s.data.map((r) => `<tr>${r.map((c) => `<td>${esc(cell(c))}</td>`).join("")}</tr>`).join("")}</table>`;
const page = (title: string, body: string, css = "") => `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  @page{margin:10mm} body{font-family:Arial,sans-serif;font-size:10pt;margin:0} h3{margin:8pt 0 4pt;font-size:11pt}
  table{border-collapse:collapse;width:100%;margin-bottom:10pt} td{border:.5pt solid #999;padding:2pt 4pt;vertical-align:top} tr{break-inside:avoid}
  pre{white-space:pre-wrap;font-family:Consolas,monospace;font-size:9.5pt} img{max-width:100%;max-height:270mm;display:block;margin:auto}${css}</style></head><body>${body}</body></html>`;

// In file: PDF in qua iframe ẩn (trình xem PDF của trình duyệt); ảnh/chữ/Excel dựng trang in
export async function printFile(url: string, name: string) {
  const k = previewKind(name);
  try {
    if (k === "pdf") {
      const f = document.createElement("iframe");
      f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
      f.src = url;
      f.onload = () => setTimeout(() => { try { f.contentWindow!.focus(); f.contentWindow!.print(); } catch { window.open(url, "_blank", "noopener"); } setTimeout(() => f.remove(), 60000); }, 300);
      document.body.appendChild(f);
    } else if (k === "img") {
      const src = new URL(url, location.href).href;
      await new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = () => no(new Error("Không tải được ảnh")); i.src = src; }); // tải sẵn để trang in có ảnh
      printHtml(page(name, `<img src="${esc(src)}">`));
    }
    else if (k === "text") printHtml(page(name, `<pre>${esc(await fetch(url).then((r) => r.text()))}</pre>`));
    else if (k === "sheet") printHtml(page(name, (await readSheets(url)).map(sheetHtml).join("")));
    else toast("Loại file này không in trực tiếp được: tải về rồi mở bằng Word/Excel để in", true);
  } catch (e) { toast(e instanceof Error ? e.message : "Không in được file", true); }
}

// Hộp xem trước toàn màn hình
export function FilePreview({ url, name, downloadUrl, onClose }: { url: string; name: string; downloadUrl?: string; onClose: () => void }) {
  const k = previewKind(name);
  const [sheets, setSheets] = useState<Sheet[]>();
  const [tab, setTab] = useState(0);
  const [text, setText] = useState<string>();
  const [err, setErr] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    if (k === "sheet") readSheets(url).then(setSheets, (e) => setErr(e instanceof Error ? e.message : "Không đọc được file Excel"));
    if (k === "text") fetch(url).then((r) => r.text()).then(setText, () => setErr("Không đọc được file"));
  }, [k, url]);

  const btn = "inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-sm";
  return createPortal(
    <div className="fixed inset-0 z-[110] bg-black/80 flex flex-col" role="dialog" aria-modal="true" aria-label={`Xem trước ${name}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="flex flex-wrap items-center gap-2 p-3 text-white">
        <span className="flex-1 font-semibold break-all">{name}</span>
        {canPrint(name) && <button type="button" className={btn} onClick={() => printFile(url, name)}><Printer className="w-4 h-4" />In</button>}
        <a href={downloadUrl ?? url} download={name} className={btn}><Download className="w-4 h-4" />Tải về</a>
        <button type="button" onClick={onClose} className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center" aria-label="Đóng"><X className="w-5 h-5" /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center p-3 pt-0" onClick={(e) => e.target === e.currentTarget && onClose()}>
        {err ? <p className="text-white">{err}</p>
          : k === "img" ? <img src={url} alt={name} className="max-w-full max-h-full object-contain" />
          : k === "video" ? <video src={url} controls className="max-w-full max-h-full" />
          : k === "audio" ? <audio src={url} controls />
          : k === "pdf" ? <iframe src={url} title={name} className="w-full h-full bg-white rounded" />
          : k === "text" ? (text == null ? <Loader2 className="w-8 h-8 animate-spin text-white" /> : <pre className="w-full h-full overflow-auto bg-white rounded p-4 text-sm whitespace-pre-wrap">{text}</pre>)
          : k === "sheet" ? (!sheets ? <Loader2 className="w-8 h-8 animate-spin text-white" /> : (
            <div className="w-full h-full bg-white rounded flex flex-col overflow-hidden">
              {sheets.length > 1 && <div className="flex gap-1 p-2 border-b border-line overflow-x-auto">{sheets.map((s, i) => <button key={s.sheet} type="button" onClick={() => setTab(i)} className={`px-3 h-8 rounded text-sm whitespace-nowrap ${i === tab ? "bg-primary text-white" : "hover:bg-soft"}`}>{s.sheet}</button>)}</div>}
              <div className="flex-1 overflow-auto">
                <table className="text-sm border-collapse">
                  <tbody>{(sheets[tab]?.data ?? []).slice(0, 2000).map((r, i) => <tr key={i}><td className="border border-line px-2 py-1 text-muted text-right bg-soft">{i + 1}</td>{r.map((c, j) => <td key={j} className="border border-line px-2 py-1 whitespace-nowrap">{cell(c)}</td>)}</tr>)}</tbody>
                </table>
                {(sheets[tab]?.data.length ?? 0) > 2000 && <p className="p-2 text-sm text-muted">Chỉ hiện 2.000 dòng đầu.</p>}
              </div>
            </div>
          ))
          : <div className="bg-white rounded-xl p-6 text-center max-w-sm"><p className="mb-3">Chưa xem trước được loại file này trên trình duyệt. Tải về rồi mở bằng Word / Excel / PowerPoint.</p><a href={downloadUrl ?? url} download={name} className="btn-primary"><Download className="w-4 h-4" />Tải về</a></div>}
      </div>
    </div>,
    document.body,
  );
}
