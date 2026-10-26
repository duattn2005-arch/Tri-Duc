"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CheckCircle2, LogIn, LogOut, MapPin, RefreshCw, ScanLine, XCircle } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { lookupDevice, scan, type ScanResult } from "./actions";

const IN_APP = /Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\//i;

type DeviceInfo =Awaited<ReturnType<typeof lookupDevice>>;

// QR chứa link .../quet?t=<token>; chấp nhận cả token thô
const extractToken = (raw: string) => {
  try { return new URL(raw).searchParams.get("t") ?? ""; } catch { return raw.trim(); }
};

const getPosition = () =>
  new Promise<GeolocationPosition | null>((resolve) => {
    if (!navigator.geolocation) return resolve(null);
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });

export function Scanner({ initialToken }: { initialToken?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [token, setToken] = useState(initialToken ?? "");
  const [device, setDevice] = useState<DeviceInfo | undefined>();
  const [camError, setCamError] = useState<string>();
  const [busy, setBusy] = useState<"check_in" | "check_out">();
  const [result, setResult] = useState<ScanResult>();

  const [attempt, setAttempt] = useState(0);
  // Trình duyệt nhúng trong Zalo/Facebook thường chặn camera; xác định sau khi tải để server và máy khách hiển thị giống nhau
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(IN_APP.test(navigator.userAgent)), []);

  // Dự phòng: chụp ảnh tem bằng máy ảnh của điện thoại rồi đọc mã từ ảnh (chạy được cả trong Zalo/Facebook)
  async function readPhoto(file: File | undefined) {
    if (!file) return;
    const bmp = await createImageBitmap(file).catch(() => null);
    if (!bmp) return setCamError("Không đọc được ảnh, hãy chụp lại.");
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const code = jsQR(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: "attemptBoth" });
    const t = code && extractToken(code.data);
    if (t) setToken(t);
    else setCamError("Không thấy mã QR trong ảnh. Chụp gần hơn, rõ nét, đủ sáng và để mã nằm giữa ảnh.");
  }

  // Bật camera khi chưa có mã
  useEffect(() => {
    if (token) return;
    setCamError(undefined);
    let stream: MediaStream | undefined;
    let raf = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = video.current!;
        v.srcObject = s;
        v.play().catch(() => {});
        const tick = () => {
          if (stopped) return;
          if (v.readyState === v.HAVE_ENOUGH_DATA) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0);
            const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
            const t = code && extractToken(code.data);
            if (t) { navigator.vibrate?.(80); setToken(t); return; }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      })
      .catch((e: DOMException) => setCamError(
        e?.name === "NotAllowedError" || e?.name === "SecurityError"
          ? "Camera đang bị chặn. Bấm biểu tượng ổ khóa/“Aa” cạnh thanh địa chỉ → Quyền (Cài đặt trang web) → Camera → Cho phép, rồi bấm Thử lại."
          : e?.name === "NotFoundError" || e?.name === "OverconstrainedError"
            ? "Không tìm thấy camera trên thiết bị này."
            : e?.name === "NotReadableError"
              ? "Camera đang được app khác dùng (Zalo, máy ảnh...). Tắt app đó rồi bấm Thử lại."
              : `Không mở được camera (${e?.name ?? "lỗi không rõ"}).`,
      ));
    if (!navigator.mediaDevices?.getUserMedia)
      setCamError(IN_APP.test(navigator.userAgent)
        ? "Zalo/Facebook không cho mở camera trực tiếp. Bấm ⋯ (góc trên) → “Mở bằng trình duyệt” (Chrome/Safari), hoặc dùng nút Chụp ảnh mã QR bên dưới."
        : "Trình duyệt này không hỗ trợ camera. Hãy mở bằng Chrome hoặc Safari, hoặc dùng nút Chụp ảnh mã QR bên dưới.");
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [token, attempt]);

  useEffect(() => {
    if (token) lookupDevice(token).then(setDevice);
  }, [token]);

  const act = useCallback(async (action: "check_in" | "check_out") => {
    setBusy(action);
    const pos = await getPosition();
    const c = pos?.coords;
    // Không có GPS vẫn gửi để database ghi log từ chối
    setResult(await scan(token, action, c?.latitude ?? null, c?.longitude ?? null, c?.accuracy ?? null));
    setBusy(undefined);
  }, [token]);

  const reset = () => {
    setToken(""); setDevice(undefined); setResult(undefined);
    window.history.replaceState(null, "", "/quet");
  };

  if (!token)
    return (
      <div className="card p-4 max-w-md mx-auto">
        <div className="relative aspect-square rounded-xl overflow-hidden bg-black">
          <video ref={video} playsInline muted className="w-full h-full object-cover" />
          <div className="absolute inset-8 border-2 border-white/80 rounded-2xl pointer-events-none" />
        </div>
        <p className="text-sm text-center text-[#505f76] mt-3 flex items-center justify-center gap-1.5"><ScanLine className="w-4 h-4" />Đưa mã QR trên tem thiết bị vào khung</p>
        {inApp && !camError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-3">
            Bạn đang mở trong Zalo/Facebook, camera có thể không chạy. Nên bấm ⋯ → “Mở bằng trình duyệt”.
          </p>
        )}
        {camError && (
          <div className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2 mt-3" role="alert">
            {camError}
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-outline w-full mt-2"><RefreshCw className="w-4 h-4" />Thử lại</button>
          </div>
        )}
        <label className="btn-outline w-full mt-3 cursor-pointer">
          <Camera className="w-4 h-4" />Chụp ảnh mã QR
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { readPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
    );

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="card p-5">
        {device === undefined ? <p className="text-sm text-[#64748b]">Đang tra cứu thiết bị...</p>
          : device ? (
            <>
              <span className="font-mono text-xs bg-[#ddfbff] text-[#00626a] px-1.5 py-0.5 rounded">{device.code}</span>
              <p className="font-semibold text-lg mt-1">{device.name}</p>
              <p className="text-sm text-[#505f76]">{device.customers?.name}{device.location && ` · ${device.location}`}</p>
            </>
          ) : <p className="text-sm font-semibold text-rose-700">Mã QR không thuộc thiết bị nào</p>}
      </div>

      {result ? (
        <div className={`animate-sheet card p-5 text-center border-2 ${result.allowed ? "border-emerald-300 bg-emerald-50" : "border-rose-300 bg-rose-50"}`} role="status">
          {result.allowed ? <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" /> : <XCircle className="w-12 h-12 mx-auto text-rose-600" />}
          <p className={`text-lg font-bold mt-2 ${result.allowed ? "text-emerald-800" : "text-rose-800"}`}>{result.allowed ? "Thành công" : "Bị từ chối"}</p>
          {result.reason && <p className="text-sm text-rose-800 mt-1">{result.reason}</p>}
          <p className="text-xs text-[#505f76] mt-2">{fmtDateTime(result.at)} · đã ghi nhật ký</p>
          <button type="button" onClick={reset} className="btn-primary mt-4">Quét mã khác</button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={!!busy} onClick={() => act("check_in")} className="btn-primary py-4 text-base"><LogIn className="w-5 h-5" />{busy === "check_in" ? "Đang gửi..." : "Check-in"}</button>
            <button type="button" disabled={!!busy} onClick={() => act("check_out")} className="btn-outline py-4 text-base"><LogOut className="w-5 h-5" />{busy === "check_out" ? "Đang gửi..." : "Check-out"}</button>
          </div>
          <p className="text-xs text-center text-[#64748b] flex items-center justify-center gap-1"><MapPin className="w-3.5 h-3.5" />Ghi giờ + GPS; chỉ quét được khi đang ở tại nơi khách hàng</p>
          <button type="button" onClick={reset} className="text-sm text-[#505f76] underline w-full">Quét mã khác</button>
        </>
      )}
    </div>
  );
}
