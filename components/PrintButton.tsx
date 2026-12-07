"use client";

import { useState } from "react";
import { FileDown, FileText, Loader2, Printer } from "lucide-react";
import { toast } from "@/components/Toaster";
import { elementsToPdf, elementsToWordHtml, htmlToWord, plainName } from "@/lib/docExport";
import { confirmSpelling, textsOf } from "@/components/SpellCheck";

// Thanh nút trên trang in A4: In · Tải PDF · Tải Word.
// target: các tờ giấy cần xuất (mặc định mọi <article class="sheet">); fileName: tên file (tự bỏ dấu).
export function PrintButton({ label = "In", fileName, target = "article.sheet", word = true, landscape = false }: {
  label?: string; fileName?: string; target?: string; word?: boolean; landscape?: boolean;
}) {
  const [busy, setBusy] = useState<"" | "pdf" | "word">("");
  const name = () => plainName(fileName ?? document.title);

  const run = (kind: "pdf" | "word") => async () => {
    const els = [...document.querySelectorAll<HTMLElement>(target)];
    if (!els.length) return toast("Không có nội dung để xuất", true);
    if (!(await confirmSpelling(textsOf(els), kind === "pdf" ? "tải PDF" : "tải Word"))) return;
    setBusy(kind);
    try {
      if (kind === "pdf") await elementsToPdf(els, name(), landscape);
      else await htmlToWord(elementsToWordHtml(els), name(), { title: document.title, landscape });
    } catch {
      toast(kind === "pdf" ? "Không tạo được PDF. Bấm In rồi chọn “Lưu dưới dạng PDF”." : "Không tạo được file Word", true);
    } finally {
      setBusy("");
    }
  };

  const print = async () => {
    const els = [...document.querySelectorAll<HTMLElement>(target)];
    if (await confirmSpelling(textsOf(els), "in")) window.print();
  };

  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={print} className="btn-primary"><Printer className="w-4 h-4" />{label}</button>
      <button type="button" onClick={run("pdf")} disabled={!!busy} className="btn-outline" title="Tải file PDF khổ A4">
        {busy === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}Tải PDF
      </button>
      {word && (
        <button type="button" onClick={run("word")} disabled={!!busy} className="btn-outline" title="Tải file Word (.doc) để chỉnh sửa">
          {busy === "word" ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}Tải Word
        </button>
      )}
    </div>
  );
}
