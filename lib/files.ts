// Gọi kho file trên hosting (/api/files) từ trình duyệt. Đường dẫn: "ca-nhan/<uid>/..." hoặc "ho-so/<thư mục>/...".
export type FileEntry = { name: string; folder: boolean; size: number; at?: string };

const q = (p: string) => encodeURIComponent(p);
async function json<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error || `Lỗi ${res.status}`);
  return body as T;
}
const post = (body: object) => fetch("/api/files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(json<{ ok?: boolean }>);

export const fileUrl = (p: string, download = false) => `/api/files?p=${q(p)}${download ? "&dl=1" : ""}`;
export const listFiles = (p: string) => fetch(`/api/files?op=list&p=${q(p)}`, { cache: "no-store" }).then(json<FileEntry[]>);
export const treeFiles = (p: string) => fetch(`/api/files?op=tree&p=${q(p)}`, { cache: "no-store" }).then(json<{ rel: string; size: number }[]>);
export const mkdirFile = (p: string) => post({ op: "mkdir", p });
export const deleteFile = (p: string) => post({ op: "delete", p });
export const moveFile = (from: string, to: string) => post({ op: "move", from, to });
export async function downloadBlob(p: string) {
  const res = await fetch(fileUrl(p), { cache: "no-store" });
  if (!res.ok) throw new Error(`Không tải được ${p.split("/").pop()}`);
  return res.blob();
}

// Tải lên chia phần (proxy hosting có thể giới hạn kích thước 1 request): bắt đầu 8 MB, bị từ chối (413) thì giảm dần
let chunk = 8 * 1024 * 1024;
export async function uploadFile(p: string, file: Blob, onProgress?: (done: number, total: number) => void) {
  let offset = 0;
  if (file.size === 0) { await fetch(`/api/files?p=${q(p)}&offset=0&done=1`, { method: "PUT", body: new Blob([]) }).then(json); return; }
  while (offset < file.size) {
    const end = Math.min(file.size, offset + chunk);
    const res = await fetch(`/api/files?p=${q(p)}&offset=${offset}${end >= file.size ? "&done=1" : ""}`, { method: "PUT", body: file.slice(offset, end) });
    if (res.status === 413 && chunk > 256 * 1024) { chunk = Math.max(256 * 1024, Math.floor(chunk / 4)); continue; }
    await json(res);
    offset = end;
    onProgress?.(offset, file.size);
  }
}
