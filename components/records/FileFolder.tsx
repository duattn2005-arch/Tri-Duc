"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Eye, FileText, Loader2, Printer, Trash2, Upload } from "lucide-react";
import { canPreview, canPrint, FilePreview, printFile } from "@/components/FilePreview";
import { toast } from "@/components/Toaster";
import { deleteFile, fileUrl, listFiles, uploadFile, type FileEntry } from "@/lib/files";

// Thư mục hồ sơ của 1 dòng (kho file hosting ho-so/<bảng>/<id>/): tải lên nhiều file, xem trước, in, tải về, xóa
export function FileFolder({ folder, canWrite }: { folder: string; canWrite: boolean }) {
  const [items, setItems] = useState<FileEntry[]>();
  const [busy, setBusy] = useState("");
  const [preview, setPreview] = useState<string>();
  const input = useRef<HTMLInputElement>(null);
  const dir = `ho-so/${folder}`;
  const reload = useCallback(async () => {
    try { setItems((await listFiles(dir)).filter((f) => !f.folder).sort((a, b) => String(b.at).localeCompare(String(a.at)))); }
    catch { toast("Không tải được danh sách hồ sơ", true); setItems([]); }
  }, [dir]);
  useEffect(() => { reload(); }, [reload]);
  const show = (n: string) => n.replace(/^\d{13}-/, "");
  const act = "inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:bg-soft hover:text-primary";

  return (
    <div className="space-y-3">
      {canWrite && (
        <>
          <button type="button" className="btn-primary" disabled={!!busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}{busy || "Up hồ sơ (ảnh, PDF, Excel…)"}
          </button>
          <input ref={input} type="file" multiple hidden onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            for (const [i, f] of files.entries()) {
              const name = f.name.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_");
              try { await uploadFile(`${dir}/${Date.now()}-${name}`, f, (d, t) => setBusy(`Đang tải ${i + 1}/${files.length} (${Math.round((d / t) * 100)}%)`)); }
              catch (err) { toast(`${f.name}: ${err instanceof Error ? err.message : "không tải lên được"}`, true); }
            }
            setBusy("");
            reload();
          }} />
        </>
      )}
      {!items ? <p className="text-sm text-muted">Đang tải…</p> : !items.length ? <p className="text-sm text-muted">Chưa có hồ sơ</p> : (
        <ul className="divide-y divide-line card">
          {items.map((f) => (
            <li key={f.name} className="flex items-center gap-2 px-3 py-2 text-sm">
              <FileText className="w-4 h-4 text-muted shrink-0" />
              <button type="button" className="text-left text-primary hover:underline break-all flex-1"
                onClick={() => (canPreview(f.name) ? setPreview(f.name) : (location.href = fileUrl(`${dir}/${f.name}`, true)))}>{show(f.name)}</button>
              <span className="text-xs text-muted whitespace-nowrap">{Math.max(1, Math.round(f.size / 1024))} KB</span>
              {canPreview(f.name) && <button type="button" className={act} title="Xem trước" onClick={() => setPreview(f.name)}><Eye className="w-4 h-4" /></button>}
              {canPrint(f.name) && <button type="button" className={act} title="In" onClick={() => printFile(fileUrl(`${dir}/${f.name}`), f.name)}><Printer className="w-4 h-4" /></button>}
              <a className={act} title="Tải về" href={fileUrl(`${dir}/${f.name}`, true)} download={show(f.name)}><Download className="w-4 h-4" /></a>
              {canWrite && (
                <button type="button" aria-label="Xóa file" className={`${act} hover:text-danger`} onClick={async () => {
                  if (!window.confirm("Xóa file này?")) return;
                  try { await deleteFile(`${dir}/${f.name}`); reload(); } catch { toast("Không xóa được", true); }
                }}><Trash2 className="w-4 h-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      {preview && <FilePreview url={fileUrl(`${dir}/${preview}`)} downloadUrl={fileUrl(`${dir}/${preview}`, true)} name={show(preview)} onClose={() => setPreview(undefined)} />}
    </div>
  );
}
