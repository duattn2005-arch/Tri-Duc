"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronRight, Download, Eye, File as FileIcon, FileArchive, FileImage, FileSpreadsheet, FileText, FileVideo, Folder, FolderPlus,
  FolderUp, LayoutGrid, List, Loader2, PackageOpen, Pencil, Printer, Search, Trash2, Upload,
} from "lucide-react";
import { canPreview, canPrint, FilePreview, previewKind, printFile } from "@/components/FilePreview";
import { toast } from "@/components/Toaster";
import { deleteFile, downloadBlob, fileUrl, listFiles, mkdirFile, moveFile, treeFiles, uploadFile, type FileEntry } from "@/lib/files";
import { makeZip, readZip, type ZipEntry } from "@/lib/zip";

// Tên file/thư mục: giữ chữ tiếng Việt, bỏ ký tự cấm trong tên file
export const safeName = (s: string) => s.normalize("NFC").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/^\.+/, "").trim().slice(0, 180);
const safePath = (p: string) => p.split("/").map(safeName).filter(Boolean).join("/");
const sizeText = (b: number) => (b >= 1073741824 ? `${(b / 1073741824).toFixed(2)} GB` : b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
function Icon({ name, folder, className = "w-5 h-5" }: { name: string; folder?: boolean; className?: string }) {
  if (folder) return <Folder className={`${className} text-amber-500`} />;
  const k = previewKind(name), e = name.split(".").pop()?.toLowerCase() ?? "";
  const I = k === "img" ? FileImage : k === "video" ? FileVideo : k === "zip" ? FileArchive : k === "sheet" || e === "xls" || e === "csv" ? FileSpreadsheet : k === "pdf" || k === "text" || k === "office" ? FileText : FileIcon;
  const c = k === "pdf" ? "text-rose-600" : k === "img" ? "text-sky-600" : k === "zip" ? "text-violet-600" : I === FileSpreadsheet ? "text-emerald-600" : k === "office" ? "text-blue-600" : "text-muted";
  return <I className={`${className} ${c}`} />;
}

// Kéo thả cả thư mục: đọc cây thư mục từ DataTransfer (webkitGetAsEntry)
type Up = { file: File; path: string };
async function readEntry(entry: FileSystemEntry, prefix: string, out: Up[]) {
  if (entry.isFile) {
    const file = await new Promise<File>((res, rej) => (entry as FileSystemFileEntry).file(res, rej));
    out.push({ file, path: prefix + entry.name });
  } else if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    for (;;) {
      const batch = await new Promise<FileSystemEntry[]>((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) break;
      for (const e of batch) await readEntry(e, `${prefix}${entry.name}/`, out);
    }
  }
}

// Trình quản lý file kiểu máy tính trên kho file hosting. root: "ca-nhan/<uid>" hoặc "ho-so/tai-lieu-<phân hệ>"
export function FileBrowser({ root, rootLabel, canWrite = true }: { root: string; rootLabel: string; canWrite?: boolean }) {
  const [path, setPath] = useState<string[]>([]);
  const [items, setItems] = useState<FileEntry[]>();
  const [busy, setBusy] = useState("");
  const [view, setView] = useState<"grid" | "list">("list");
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<string>();
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);
  const base = [root, ...path].join("/");
  const at = (name: string) => `${base}/${name}`;

  useEffect(() => { const v = localStorage.getItem("file-view"); if (v === "grid" || v === "list") setView(v); }, []);
  const pickView = (v: "grid" | "list") => { setView(v); localStorage.setItem("file-view", v); };

  const reload = useCallback(async () => {
    setItems(undefined);
    try { setItems(await listFiles(base)); } catch (e) { toast(e instanceof Error ? e.message : "Không tải được danh sách file", true); setItems([]); }
  }, [base]);
  useEffect(() => { reload(); }, [reload]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (items ?? []).filter((f) => !t || f.name.toLowerCase().includes(t));
  }, [items, q]);

  const uploadAll = async (ups: Up[]) => {
    if (!ups.length) return;
    let ok = 0, n = 0;
    for (const u of ups) {
      n++;
      try {
        await uploadFile(`${base}/${safePath(u.path) || "file"}`, u.file, (d, t) => setBusy(`Đang tải lên ${n}/${ups.length}: ${u.file.name} (${Math.round((d / t) * 100)}%)`));
        ok++;
      } catch (e) { toast(`${u.file.name}: ${e instanceof Error ? e.message : "không tải lên được"}`, true); }
    }
    setBusy("");
    if (ok) toast(`Đã tải lên ${ok} file`);
    reload();
  };

  const open = (f: FileEntry) => {
    if (f.folder) { setPath([...path, f.name]); setQ(""); return; }
    if (canPreview(f.name)) setPreview(f.name);
    else location.href = fileUrl(at(f.name), true);
  };

  const zipFolder = async (f: FileEntry) => {
    setBusy("Đang nén thư mục…");
    try {
      const files = await treeFiles(at(f.name));
      if (!files.length) return toast("Thư mục trống", true);
      const entries: ZipEntry[] = [];
      for (const [i, x] of files.entries()) {
        setBusy(`Đang nén ${i + 1}/${files.length}…`);
        entries.push({ name: `${f.name}/${x.rel}`, data: new Uint8Array(await (await downloadBlob(`${at(f.name)}/${x.rel}`)).arrayBuffer()) });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(makeZip(entries));
      a.download = `${f.name}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { toast(e instanceof Error ? e.message : "Không nén được thư mục", true); } finally { setBusy(""); }
  };

  const unzip = async (f: FileEntry) => {
    setBusy("Đang giải nén…");
    try {
      const entries = await readZip(await (await downloadBlob(at(f.name))).arrayBuffer());
      const dir = f.name.replace(/\.zip$/i, "");
      await uploadAll(entries.map((e) => ({ file: new File([e.data as BlobPart], e.name.split("/").pop()!), path: `${dir}/${e.name}` })));
    } catch (e) { toast(e instanceof Error ? e.message : "Không giải nén được", true); } finally { setBusy(""); }
  };

  const rename = async (f: FileEntry) => {
    const to = safeName(window.prompt("Tên mới", f.name) ?? "");
    if (!to || to === f.name) return;
    try { await moveFile(at(f.name), at(to)); reload(); } catch (e) { toast(e instanceof Error ? e.message : "Không đổi tên được", true); }
  };
  const remove = async (f: FileEntry) => {
    if (!window.confirm(f.folder ? `Xóa thư mục "${f.name}" và toàn bộ file bên trong?` : `Xóa file "${f.name}"?`)) return;
    try { await deleteFile(at(f.name)); } catch (e) { toast(e instanceof Error ? e.message : "Không xóa được", true); }
    reload();
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault(); setDrag(false);
    if (!canWrite) return;
    const entries = [...e.dataTransfer.items].map((i) => i.webkitGetAsEntry?.()).filter(Boolean) as FileSystemEntry[];
    if (entries.length) { const out: Up[] = []; for (const en of entries) await readEntry(en, "", out); uploadAll(out); }
    else uploadAll([...e.dataTransfer.files].map((file) => ({ file, path: file.name })));
  };

  const total = (items ?? []).reduce((s, f) => s + f.size, 0);
  const act = "inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:bg-soft hover:text-primary";

  const actions = (f: FileEntry) => (
    <>
      {!f.folder && canPreview(f.name) && <button type="button" className={act} title="Xem trước" aria-label={`Xem trước ${f.name}`} onClick={() => setPreview(f.name)}><Eye className="w-4 h-4" /></button>}
      {!f.folder && canPrint(f.name) && <button type="button" className={act} title="In" aria-label={`In ${f.name}`} onClick={() => printFile(fileUrl(at(f.name)), f.name)}><Printer className="w-4 h-4" /></button>}
      {f.folder ? <button type="button" className={act} title="Tải thư mục (.zip)" onClick={() => zipFolder(f)}><Download className="w-4 h-4" /></button>
        : <a className={act} title="Tải về" href={fileUrl(at(f.name), true)} download={f.name}><Download className="w-4 h-4" /></a>}
      {canWrite && !f.folder && previewKind(f.name) === "zip" && <button type="button" className={act} title="Giải nén vào thư mục cùng tên" onClick={() => unzip(f)}><PackageOpen className="w-4 h-4" /></button>}
      {canWrite && <button type="button" className={act} title="Đổi tên" onClick={() => rename(f)}><Pencil className="w-4 h-4" /></button>}
      {canWrite && <button type="button" className={`${act} hover:text-danger`} title="Xóa" onClick={() => remove(f)}><Trash2 className="w-4 h-4" /></button>}
    </>
  );

  return (
    <div className="card p-3 lg:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Đường dẫn thư mục">
          {[rootLabel, ...path].map((p, i) => (
            <span key={i} className="flex items-center gap-1">
              {i > 0 && <ChevronRight className="w-4 h-4 text-muted" />}
              <button type="button" className={i === path.length ? "font-semibold text-fg" : "text-primary hover:underline"} onClick={() => { setPath(path.slice(0, i)); setQ(""); }}>{p}</button>
            </span>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative">
            <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-8 w-44" placeholder="Tìm trong thư mục" aria-label="Tìm file" />
          </label>
          <div className="flex rounded-lg border border-line overflow-hidden">
            <button type="button" className={`px-2 h-9 ${view === "list" ? "bg-primary text-white" : "text-muted"}`} onClick={() => pickView("list")} title="Danh sách" aria-label="Xem danh sách"><List className="w-4 h-4" /></button>
            <button type="button" className={`px-2 h-9 ${view === "grid" ? "bg-primary text-white" : "text-muted"}`} onClick={() => pickView("grid")} title="Ô lớn (xem ảnh)" aria-label="Xem ô lớn"><LayoutGrid className="w-4 h-4" /></button>
          </div>
          {canWrite && <>
            <button type="button" className="btn-outline" onClick={async () => {
              const name = safeName(window.prompt("Tên thư mục mới") ?? "");
              if (!name) return;
              try { await mkdirFile(at(name)); reload(); } catch (e) { toast(e instanceof Error ? e.message : "Không tạo được thư mục", true); }
            }}><FolderPlus className="w-4 h-4" />Thư mục mới</button>
            <button type="button" className="btn-outline" disabled={!!busy} onClick={() => dirInput.current?.click()}><FolderUp className="w-4 h-4" />Tải thư mục</button>
            <button type="button" className="btn-primary" disabled={!!busy} onClick={() => fileInput.current?.click()}><Upload className="w-4 h-4" />Tải file lên</button>
            <input ref={fileInput} type="file" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; uploadAll(f.map((file) => ({ file, path: file.name }))); }} />
            <input ref={dirInput} type="file" multiple hidden {...{ webkitdirectory: "", directory: "" }}
              onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; uploadAll(f.map((file) => ({ file, path: file.webkitRelativePath || file.name }))); }} />
          </>}
        </div>
      </div>

      {busy && <p className="flex items-center gap-2 text-sm text-primary"><Loader2 className="w-4 h-4 animate-spin" />{busy}</p>}

      <div onDragOver={(e) => { if (canWrite) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
        className={`rounded-xl transition ${drag ? "ring-2 ring-primary bg-primary-soft" : ""}`}>
        {!items ? <p className="text-sm text-muted p-3">Đang tải…</p> : !shown.length ? (
          <p className="text-sm text-muted p-8 text-center border border-dashed border-line rounded-xl">
            {q ? "Không có file phù hợp" : `Thư mục trống${canWrite ? " – kéo thả file hoặc cả thư mục vào đây" : ""}`}
          </p>
        ) : view === "list" ? (
          <ul className="divide-y divide-line">
            {shown.map((f) => (
              <li key={f.name} className="flex items-center gap-2 px-2 py-1.5 text-sm hover:bg-soft/60 rounded-lg">
                {previewKind(f.name) === "img" && !f.folder
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={fileUrl(at(f.name))} alt="" loading="lazy" className="w-8 h-8 rounded object-cover shrink-0" />
                  : <Icon name={f.name} folder={f.folder} className="w-6 h-6 shrink-0" />}
                <button type="button" className="text-left text-fg hover:text-primary hover:underline break-all flex-1" onClick={() => open(f)}>{f.name}</button>
                {!f.folder && <span className="text-xs text-muted whitespace-nowrap hidden sm:inline">{sizeText(f.size)}{f.at ? ` · ${new Date(f.at).toLocaleDateString("vi-VN")}` : ""}</span>}
                <span className="flex shrink-0">{actions(f)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {shown.map((f) => (
              <li key={f.name} className="border border-line rounded-xl overflow-hidden bg-surface">
                <button type="button" onClick={() => open(f)} className="w-full aspect-[4/3] flex items-center justify-center bg-soft/60 overflow-hidden" title={f.name}>
                  {previewKind(f.name) === "img" && !f.folder
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={fileUrl(at(f.name))} alt={f.name} className="w-full h-full object-cover" loading="lazy" />
                    : <Icon name={f.name} folder={f.folder} className="w-12 h-12" />}
                </button>
                <div className="px-2 pt-1.5 text-xs font-medium text-fg break-all line-clamp-2" title={f.name}>{f.name}</div>
                <div className="flex flex-wrap items-center justify-between px-1 pb-1">
                  <span className="text-[11px] text-muted pl-1">{f.folder ? "Thư mục" : sizeText(f.size)}</span>
                  <span className="flex flex-wrap">{actions(f)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!!items?.length && <p className="text-xs text-muted">{items.filter((f) => f.folder).length} thư mục · {items.filter((f) => !f.folder).length} file · {sizeText(total)} trong thư mục này. File .zip bấm <PackageOpen className="w-3.5 h-3.5 inline" /> để giải nén.</p>}

      {preview && <FilePreview url={fileUrl(at(preview))} downloadUrl={fileUrl(at(preview), true)} name={preview} onClose={() => setPreview(undefined)} />}
    </div>
  );
}
