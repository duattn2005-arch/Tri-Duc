"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, FileText, Folder, FolderPlus, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "@/components/Toaster";
import { createClient } from "@/lib/supabase/client";

type Dept = { key: string; label: string; canWrite: boolean };
type Item = { name: string; folder: boolean; size: number; at?: string };
const KEEP = ".keep"; // Storage không có thư mục rỗng: tạo thư mục = tải 1 file giữ chỗ
// Khóa Storage không nhận dấu tiếng Việt: bỏ dấu, giữ khoảng trắng
const safe = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").replace(/[^\w .()-]+/g, "_").trim();
const bucket = () => createClient().storage.from("ho-so");

// Xóa cả cây thư mục (list chỉ trả 1 cấp nên đệ quy)
async function removeTree(path: string): Promise<boolean> {
  const { data, error } = await bucket().list(path, { limit: 1000 });
  if (error) return false;
  for (const d of (data ?? []).filter((f) => !f.id)) if (!(await removeTree(`${path}/${d.name}`))) return false;
  const files = (data ?? []).filter((f) => f.id).map((f) => `${path}/${f.name}`);
  return !files.length || !(await bucket().remove(files)).error;
}

export function DocBrowser({ depts }: { depts: Dept[] }) {
  const [dept, setDept] = useState(depts[0]);
  const [path, setPath] = useState<string[]>([]);
  const [items, setItems] = useState<Item[]>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const base = [`tai-lieu-${dept.key}`, ...path].join("/");

  const reload = useCallback(async () => {
    setItems(undefined);
    const { data, error } = await bucket().list(base, { limit: 1000, sortBy: { column: "name", order: "asc" } });
    if (error) toast("Không tải được danh sách tài liệu", true);
    setItems((data ?? []).filter((f) => f.name !== KEEP)
      .map((f) => ({ name: f.name, folder: !f.id, size: Number(f.metadata?.size ?? 0), at: f.created_at ?? undefined }))
      .sort((a, b) => Number(b.folder) - Number(a.folder)));
  }, [base]);
  useEffect(() => { reload(); }, [reload]);

  const upload = async (files: File[]) => {
    setBusy(true);
    for (const f of files) {
      if (f.size > 50 * 1024 * 1024) { toast(`${f.name}: quá 50 MB`, true); continue; }
      const { error } = await bucket().upload(`${base}/${safe(f.name) || "file"}`, f, { contentType: f.type || undefined, upsert: true });
      if (error) toast(`${f.name}: không tải lên được`, true);
    }
    setBusy(false);
    reload();
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {depts.map((d) => (
          <button key={d.key} type="button" onClick={() => { setDept(d); setPath([]); }}
            className={d.key === dept.key ? "btn-primary" : "btn-outline"}>{d.label}</button>
        ))}
      </div>

      <div className="card p-3 lg:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Đường dẫn thư mục">
            {[dept.label, ...path].map((p, i) => (
              <span key={i} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="w-4 h-4 text-muted" />}
                <button type="button" className={i === path.length ? "font-semibold text-fg" : "text-primary hover:underline"} onClick={() => setPath(path.slice(0, i))}>{p}</button>
              </span>
            ))}
          </nav>
          {dept.canWrite && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-outline" onClick={async () => {
                const name = safe(window.prompt("Tên thư mục mới") ?? "");
                if (!name) return;
                const { error } = await bucket().upload(`${base}/${name}/${KEEP}`, new Blob([""]), { upsert: true });
                if (error) toast("Không tạo được thư mục", true); else reload();
              }}><FolderPlus className="w-4 h-4" />Thư mục mới</button>
              <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current?.click()}>
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Tải file lên
              </button>
              <input ref={input} type="file" multiple hidden onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) upload(f); }} />
            </div>
          )}
        </div>

        <div onDragOver={(e) => { if (dept.canWrite) e.preventDefault(); }}
          onDrop={(e) => { if (!dept.canWrite) return; e.preventDefault(); const f = [...e.dataTransfer.files]; if (f.length) upload(f); }}>
          {!items ? <p className="text-sm text-muted p-3">Đang tải…</p> : !items.length ? (
            <p className="text-sm text-muted p-6 text-center border border-dashed border-line rounded-xl">Thư mục trống{dept.canWrite ? " – kéo thả file vào đây hoặc bấm Tải file lên" : ""}</p>
          ) : (
            <ul className="divide-y divide-line">
              {items.map((f) => (
                <li key={f.name} className="flex items-center gap-2 px-2 py-2 text-sm">
                  {f.folder ? <Folder className="w-5 h-5 text-amber-500 shrink-0" /> : <FileText className="w-5 h-5 text-muted shrink-0" />}
                  <button type="button" className="text-left text-fg hover:text-primary hover:underline break-all flex-1" onClick={async () => {
                    if (f.folder) return setPath([...path, f.name]);
                    const { data } = await bucket().createSignedUrl(`${base}/${f.name}`, 600);
                    if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener"); else toast("Không mở được file", true);
                  }}>{f.name}</button>
                  {!f.folder && <span className="text-xs text-muted whitespace-nowrap">{Math.max(1, Math.round(f.size / 1024))} KB{f.at ? ` · ${new Date(f.at).toLocaleDateString("vi-VN")}` : ""}</span>}
                  {dept.canWrite && (
                    <button type="button" aria-label={f.folder ? "Xóa thư mục" : "Xóa file"} className="btn-outline px-2 text-danger" onClick={async () => {
                      if (!window.confirm(f.folder ? `Xóa thư mục "${f.name}" và toàn bộ file bên trong?` : `Xóa file "${f.name}"?`)) return;
                      const ok = f.folder ? await removeTree(`${base}/${f.name}`) : !(await bucket().remove([`${base}/${f.name}`])).error;
                      if (!ok) toast("Không xóa được", true);
                      reload();
                    }}><Trash2 className="w-4 h-4" /></button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
