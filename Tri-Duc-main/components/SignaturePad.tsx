"use client";

import { useEffect, useRef, useState } from "react";
import { PenLine } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { saveSignature, type SignKind } from "@/app/(app)/phieu/actions";

// kind = customer thì hỏi tên người ký; KTV/công ty lấy tên từ tài khoản đang đăng nhập
function Pad({ ticketId, kind = "customer", signerName }: { ticketId: string; kind?: SignKind; signerName?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [dirty, setDirty] = useState(false);
  const [name, setName] = useState(signerName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const c = canvas.current!;
    // Vẽ theo độ phân giải thật của màn hình để nét không mờ
    const ratio = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#191c1e";
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  function clear() {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setDirty(false);
  }

  async function save() {
    setError(undefined);
    if (!dirty) return setError("Khách chưa ký");
    if (!name.trim()) return setError("Nhập tên người ký");
    setBusy(true);
    const blob = await new Promise<Blob | null>((res) => canvas.current!.toBlob(res, "image/png"));
    const path = `${ticketId}/chu-ky-${kind}-${Date.now()}.png`;
    const { error: upErr } = await createClient().storage.from("ticket-files").upload(path, blob!, { contentType: "image/png" });
    const res = upErr ? { error: "Không tải được chữ ký lên, kiểm tra mạng rồi thử lại" } : await saveSignature(ticketId, kind, path, name);
    if (res?.error) setError(res.error);
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <canvas
        ref={canvas}
        className="w-full h-44 rounded-lg border border-dashed border-subtle bg-white touch-none cursor-crosshair"
        aria-label="Khung ký tên của khách hàng"
        onPointerDown={(e) => {
          drawing.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          const ctx = canvas.current!.getContext("2d")!;
          ctx.beginPath();
          ctx.moveTo(...pos(e));
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const ctx = canvas.current!.getContext("2d")!;
          ctx.lineTo(...pos(e));
          ctx.stroke();
          setDirty(true);
        }}
        onPointerUp={() => (drawing.current = false)}
      />
      {kind === "customer"
        ? <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="Họ tên người ký (đại diện khách hàng)" />
        : <p className="text-sm text-muted">Người ký: <b>{signerName}</b></p>}
      {error && <p className="text-xs text-danger" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={clear} className="btn-outline">Ký lại</button>
        <button type="button" onClick={save} disabled={busy} className="btn-primary">{busy ? "Đang lưu..." : "Lưu chữ ký"}</button>
      </div>
    </div>
  );
}

// Thu gọn: chỉ mở khung ký khi bấm, đỡ chiếm màn hình điện thoại
export function SignaturePad(props: { ticketId: string; kind?: SignKind; signerName?: string }) {
  const [open, setOpen] = useState(false);
  return open ? <Pad {...props} /> : (
    <button type="button" onClick={() => setOpen(true)} className="btn-outline"><PenLine className="w-4 h-4" />Ký tên</button>
  );
}
