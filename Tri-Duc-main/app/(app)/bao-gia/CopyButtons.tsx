"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Copy, GitBranchPlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "@/components/Toaster";
import { copyQuote, deleteQuote } from "./actions";

// Nhân bản / phiên bản mới / xóa nháp: xong thì chuyển trang
export function CopyButtons({ id, canVersion, canDelete }: { id: string; canVersion: boolean; canDelete: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const copy = (v: boolean) => start(async () => {
    const r = await copyQuote(id, v);
    if (r.error) return toast(r.error, true);
    toast(v ? "Đã tạo phiên bản mới" : "Đã nhân bản báo giá");
    router.push(`/bao-gia/${r.id}/sua`);
  });
  return (
    <>
      <button type="button" disabled={pending} onClick={() => copy(false)} className="btn-outline">{pending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}Nhân bản</button>
      {canVersion && <button type="button" disabled={pending} onClick={() => copy(true)} className="btn-outline"><GitBranchPlus className="w-4 h-4" />Phiên bản mới</button>}
      {canDelete && (
        <button type="button" disabled={pending} className="btn-outline hover:text-danger" onClick={() => {
          if (!window.confirm("Xóa báo giá nháp này?")) return;
          start(async () => {
            const r = await deleteQuote(id);
            if (r.error) return toast(r.error, true);
            toast("Đã xóa báo giá");
            router.push("/bao-gia");
          });
        }}><Trash2 className="w-4 h-4" />Xóa</button>
      )}
    </>
  );
}
