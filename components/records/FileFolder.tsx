"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "@/components/Toaster";
import { createClient } from "@/lib/supabase/client";

type Item = { name: string; size: number };

// Thư mục hồ sơ của 1 dòng (bucket ho-so/<bảng>/<id>/): tải lên nhiều file, mở bằng link ký 10 phút, xóa
export function FileFolder({ folder, canWrite }: { folder: string; canWrite: boolean }) {
  const [items, setItems] = useState<Item[]>();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const bucket = () => createClient().storage.from("ho-so");
  const reload = useCallback(async () => {
    const { data, error } = await bucket().list(folder, { sortBy: { column: "created_at", order: "desc" } });
    if (error) toast("Không tải được danh sách hồ sơ", true);
    setItems((data ?? []).filter((f) => f.id).map((f) => ({ name: f.name, size: Number(f.metadata?.size ?? 0) })));
  }, [folder]);
  useEffect(() => { reload(); }, [reload]);

  return (
    <div className="space-y-3">
      {canWrite && (
        <>
          <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}Up hồ sơ (ảnh, PDF, Excel…)
          </button>
          <input ref={input} type="file" multiple hidden onChange={async (e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (!files.length) return;
            setBusy(true);
            for (const f of files) {
              if (f.size > 20 * 1024 * 1024) { toast(`${f.name}: quá 20 MB`, true); continue; }
              // Tên file trong Storage chỉ nên có ký tự ASCII
              const safe = f.name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").replace(/[^\w.-]+/g, "_");
              const { error } = await bucket().upload(`${folder}/${Date.now()}-${safe}`, f, { contentType: f.type || undefined });
              if (error) toast(`${f.name}: không tải lên được`, true);
            }
            setBusy(false);
            reload();
          }} />
        </>
      )}
      {!items ? <p className="text-sm text-muted">Đang tải…</p> : !items.length ? <p className="text-sm text-muted">Chưa có hồ sơ</p> : (
        <ul className="divide-y divide-line card">
          {items.map((f) => (
            <li key={f.name} className="flex items-center gap-2 px-3 py-2 text-sm">
              <FileText className="w-4 h-4 text-muted shrink-0" />
              <button type="button" className="text-left text-primary hover:underline break-all flex-1" onClick={async () => {
                const { data } = await bucket().createSignedUrl(`${folder}/${f.name}`, 600);
                if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener"); else toast("Không mở được file", true);
              }}>{f.name.replace(/^\d+-/, "")}</button>
              <span className="text-xs text-muted whitespace-nowrap">{Math.max(1, Math.round(f.size / 1024))} KB</span>
              {canWrite && (
                <button type="button" aria-label="Xóa file" className="btn-outline px-2 text-danger" onClick={async () => {
                  if (!window.confirm("Xóa file này?")) return;
                  const { error } = await bucket().remove([`${folder}/${f.name}`]);
                  if (error) toast("Không xóa được", true); else reload();
                }}><Trash2 className="w-4 h-4" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
