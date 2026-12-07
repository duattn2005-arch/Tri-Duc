"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronRight, Download, File as FileIcon, FileArchive, FileImage, FileSpreadsheet, FileText, FileVideo, Folder, FolderPlus,
  FolderUp, LayoutGrid, List, Loader2, PackageOpen, Pencil, Search, Trash2, Upload, X,
} from "lucide-react";
import { toast } from "@/components/Toaster";
import { createClient } from "@/lib/supabase/client";
import { makeZip, readZip, type ZipEntry } from "@/lib/zip";

type Item = { name: string; folder: boolean; size: number; at?: string };
const KEEP = ".keep"; // Storage không có thư mục rỗng: tạo thư mục = tải 1 file giữ chỗ
const MAX = 50 * 1024 * 1024;
// Khóa Storage không nhận dấu tiếng Việt: bỏ dấu, giữ khoảng trắng
export const safeName = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\w .()-]+/g, "_").trim();
const safePath = (p: string) => p.split("/").map(safeName).filter(Boolean).join("/");
const ext = (n: string) => n.split(".").pop()?.toLowerCase() ?? "";
const IMG = ["jpg", "jpeg", "png", "gif", "webp", "bmp", "svg", "heic"];
const kindOf = (n: string) => {
  const e = ext(n);
  if (IMG.includes(e)) return "img";
  if (e === "pdf") return "pdf";
  if (["mp4", "webm", "mov", "m4v"].includes(e)) return "video";
  if (["mp3", "wav", "m4a", "ogg"].includes(e)) return "audio";
  if (["txt", "csv", "json", "md", "log", "xml"].includes(e)) return "text";
  if (["zip"].includes(e)) return "zip";
  if (["xls", "xlsx"].includes(e)) return "sheet";
  return "other";
};
const sizeText = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
function Icon({ name, folder, className = "w-5 h-5" }: { name: string; folder?: boolean; className?: string }) {
  if (folder) return <Folder className={`${className} text-amber-500`} />;
  const k = kindOf(name);
  const I = k === "img" ? FileImage : k === "pdf" || k === "text" ? FileText : k === "video" ? FileVideo : k === "zip" ? FileArchive : k === "sheet" ? FileSpreadsheet : FileIcon;
  const c = k === "pdf" ? "text-rose-600" : k === "img" ? "text-sky-600" : k === "zip" ? "text-violet-600" : k === "sheet" ? "text-emerald-600" : "text-muted";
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

export function FileBrowser({ bucket: bucketId, root, rootLabel, canWrite = true }: { bucket: string; root: string; rootLabel: string; canWrite?: boolean }) {
  const bucket = useCallback(() => createClient().storage.from(bucketId), [bucketId]);
  const [path, setPath] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>();
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [view, setView] = useState<"grid" | "list">("list");
  const [q, setQ] = useState("");
  const [preview, setPreview] = useState<{ name: string; url: string }>();
  const [drag, setDrag] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const dirInput = useRef<HTMLInputElement>(null);
  const base = [root, ...path].join("/");

  useEffect(() => { const v = localStorage.getItem("file-view"); if (v === "grid" || v === "list") setView(v); }, []);
  const pickView = (v: "grid" | "list") => { setView(v); localStorage.setItem("file-view", v); };

  const reload = useCallback(async () => {
    setItems(undefined);
    const { data, error } = await bucket().list(base, { limit: 1000, sortBy: { column: "name", order: "asc" } });
    if (error) toast("Không tải được danh sách file", true);
    const list = (data ?? []).filter((f) => f.name !== KEEP)
      .map((f) => ({ name: f.name, folder: !f.id, size: Number(f.metadata?.size ?? 0), at: f.created_at ?? undefined }))
      .sort((a, b) => Number(b.folder) - Number(a.folder));
    setItems(list);
    const imgs = list.filter((f) => !f.folder && kindOf(f.name) === "img").map((f) => `${base}/${f.name}`);
    if (imgs.length) {
      const { data: urls } = await bucket().createSignedUrls(imgs, 3600);
      setThumbs(Object.fromEntries((urls ?? []).filter((u) => u.signedUrl).map((u) => [u.path!.split("/").pop()!, u.signedUrl as string])));
    } else setThumbs({});
  }, [base, bucket]);
  useEffect(() => { reload(); }, [reload]);

  const shown = useMemo(() => {
    const t = safeName(q).toLowerCase();
    return (items ?? []).filter((f) => !t || f.name.toLowerCase().includes(t));
  }, [items, q]);

  const uploadAll = async (ups: Up[]) => {
    if (!ups.length) return;
    let ok = 0, n = 0;
    for (const u of ups) {
      setBusy(`Đang tải lên ${++n}/${ups.length}…`);
      if (u.file.size > MAX) { toast(`${u.file.name}: quá 50 MB`, true); continue; }
      const key = `${base}/${safePath(u.path) || "file"}`;
      const { error } = await bucket().upload(key, u.file, { contentType: u.file.type || undefined, upsert: true });
      if (error) toast(`${u.file.name}: không tải lên được`, true); else ok++;
    }
    setBusy("");
    if (ok) toast(`Đã tải lên ${ok} file`);
    reload();
  };

  const signed = async (name: string, download = false) => {
    const { data } = await bucket().createSignedUrl(`${base}/${name}`, 600, download ? { download: name } : undefined);
    return data?.signedUrl;
  };
  const open = async (f: Item) => {
    if (f.folder) { setPath([...path, f.name]); setQ(""); return; }
    const url = await signed(f.name);
    if (!url) return toast("Không mở được file", true);
    if (["img", "pdf", "video", "audio", "text"].includes(kindOf(f.name))) setPreview({ name: f.name, url });
    else window.open(await signed(f.name, true), "_blank", "noopener");
  };

  // Liệt kê toàn bộ file trong 1 thư mục (đệ quy)
  const listTree = async (dir: string, rel = ""): Promise<{ key: string; rel: string }[]> => {
    const { data, error } = await bucket().list(dir, { limit: 1000 });
    if (error) throw error;
    const out: { key: string; rel: string }[] = [];
    for (const f of data ?? []) {
      if (!f.id) out.push(...(await listTree(`${dir}/${f.name}`, `${rel}${f.name}/`)));
      else if (f.name !== KEEP) out.push({ key: `${dir}/${f.name}`, rel: rel + f.name });
    }
    return out;
  };
  const removeTree = async (dir: string) => {
    const { data } = await bucket().list(dir, { limit: 1000 });
    for (const d of (data ?? []).filter((f) => !f.id)) await removeTree(`${dir}/${d.name}`);
    const files = (data ?? []).filter((f) => f.id).map((f) => `${dir}/${f.name}`);
    if (files.length) { const { error } = await bucket().remove(files); if (error) throw error; }
  };

  const zipFolder = async (f: Item) => {
    setBusy("Đang nén thư mục…");
    try {
      const files = await listTree(`${base}/${f.name}`);
      if (!files.length) return toast("Thư mục trống", true);
      const entries: ZipEntry[] = [];
      for (const x of files) {
        const { data, error } = await bucket().download(x.key);
        if (error || !data) throw error ?? new Error("download");
        entries.push({ name: `${f.name}/${x.rel}`, data: new Uint8Array(await data.arrayBuffer()) });
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(makeZip(entries));
      a.download = `${f.name}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch { toast("Không nén được thư mục", true); } finally { setBusy(""); }
  };

  const unzip = async (f: Item) => {
    setBusy("Đang giải nén…");
    try {
      const { data, error } = await bucket().download(`${base}/${f.name}`);
      if (error || !data) throw new Error("Không tải được file zip");
      const entries = await readZip(await data.arrayBuffer());
      const dir = f.name.replace(/\.zip$/i, "");
      await uploadAll(entries.map((e) => ({ file: new File([e.data as BlobPart], e.name.split("/").pop()!), path: `${dir}/${e.name}` })));
    } catch (e) { toast(e instanceof Error ? e.message : "Không giải nén được", true); } finally { setBusy(""); }
  };

  const rename = async (f: Item) => {
    const to = safeName(window.prompt("Tên mới", f.name) ?? "");
    if (!to || to === f.name) return;
    const { error } = await bucket().move(`${base}/${f.name}`, `${base}/${to}`);
    if (error) toast("Không đổi tên được (tên đã có?)", true); else reload();
  };
  const remove = async (f: Item) => {
    if (!window.confirm(f.folder ? `Xóa thư mục "${f.name}" và toàn bộ file bên trong?` : `Xóa file "${f.name}"?`)) return;
    setBusy("Đang xóa…");
    try { if (f.folder) await removeTree(`${base}/${f.name}`); else { const { error } = await bucket().remove([`${base}/${f.name}`]); if (error) throw error; } }
    catch { toast("Không xóa được", true); } finally { setBusy(""); reload(); }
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

  const actions = (f: Item) => (
    <>
      {f.folder ? <button type="button" className={act} title="Tải thư mục (.zip)" onClick={() => zipFolder(f)}><Download className="w-4 h-4" /></button>
        : <button type="button" className={act} title="Tải về" onClick={async () => { const u = await signed(f.name, true); if (u) window.open(u, "_blank", "noopener"); }}><Download className="w-4 h-4" /></button>}
      {canWrite && !f.folder && kindOf(f.name) === "zip" && <button type="button" className={act} title="Giải nén vào thư mục cùng tên" onClick={() => unzip(f)}><PackageOpen className="w-4 h-4" /></button>}
      {canWrite && !f.folder && <button type="button" className={act} title="Đổi tên" onClick={() => rename(f)}><Pencil className="w-4 h-4" /></button>}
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
              const { error } = await bucket().upload(`${base}/${name}/${KEEP}`, new Blob([""]), { upsert: true });
              if (error) toast("Không tạo được thư mục", true); else reload();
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
                {thumbs[f.name] ? <img src={thumbs[f.name]} alt="" className="w-8 h-8 rounded object-cover shrink-0" /> : <Icon name={f.name} folder={f.folder} className="w-6 h-6 shrink-0" />}
                <button type="button" className="text-left text-fg hover:text-primary hover:underline break-all flex-1" onClick={() => open(f)}>{f.name}</button>
                {!f.folder && <span className="text-xs text-muted whitespace-nowrap hidden sm:inline">{sizeText(f.size)}{f.at ? ` · ${new Date(f.at).toLocaleDateString("vi-VN")}` : ""}</span>}
                <span className="flex shrink-0">{actions(f)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ul className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            {shown.map((f) => (
              <li key={f.name} className="group border border-line rounded-xl overflow-hidden bg-surface">
                <button type="button" onClick={() => open(f)} className="w-full aspect-[4/3] flex items-center justify-center bg-soft/60 overflow-hidden" title={f.name}>
                  {thumbs[f.name] ? <img src={thumbs[f.name]} alt={f.name} className="w-full h-full object-cover" loading="lazy" /> : <Icon name={f.name} folder={f.folder} className="w-12 h-12" />}
                </button>
                <div className="px-2 pt-1.5 text-xs font-medium text-fg break-all line-clamp-2" title={f.name}>{f.name}</div>
                <div className="flex items-center justify-between px-1 pb-1">
                  <span className="text-[11px] text-muted pl-1">{f.folder ? "Thư mục" : sizeText(f.size)}</span>
                  <span className="flex">{actions(f)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!!items?.length && <p className="text-xs text-muted">{items.filter((f) => f.folder).length} thư mục · {items.filter((f) => !f.folder).length} file · {sizeText(total)} trong thư mục này. Mỗi file tối đa 50 MB; file .zip bấm <PackageOpen className="w-3.5 h-3.5 inline" /> để giải nén.</p>}

      {preview && createPortal(
        <div className="fixed inset-0 z-[110] bg-black/80 flex flex-col" role="dialog" aria-modal="true" aria-label={preview.name} onClick={(e) => e.target === e.currentTarget && setPreview(undefined)}>
          <div className="flex items-center gap-2 p-3 text-white">
            <span className="flex-1 font-semibold break-all">{preview.name}</span>
            <a href={preview.url} download={preview.name} target="_blank" rel="noopener" className="inline-flex items-center gap-1 px-3 h-9 rounded-lg bg-white/15 hover:bg-white/25 text-sm"><Download className="w-4 h-4" />Tải về</a>
            <button type="button" onClick={() => setPreview(undefined)} className="w-9 h-9 rounded-lg bg-white/15 hover:bg-white/25 flex items-center justify-center" aria-label="Đóng"><X className="w-5 h-5" /></button>
          </div>
          <div className="flex-1 min-h-0 flex items-center justify-center p-3 pt-0" onClick={(e) => e.target === e.currentTarget && setPreview(undefined)}>
            {kindOf(preview.name) === "img" ? <img src={preview.url} alt={preview.name} className="max-w-full max-h-full object-contain" />
              : kindOf(preview.name) === "video" ? <video src={preview.url} controls className="max-w-full max-h-full" />
              : kindOf(preview.name) === "audio" ? <audio src={preview.url} controls />
              : <iframe src={preview.url} title={preview.name} className="w-full h-full bg-white rounded" />}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
