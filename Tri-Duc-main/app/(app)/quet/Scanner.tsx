"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { Camera, CheckCircle2, LogIn, LogOut, MapPin, RefreshCw, ScanLine, XCircle } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { isNative } from "@/lib/native";
import { scanBarcodeNative } from "@/lib/native/qr";
import { lookupDevice, scan, type DeviceLookup, type ScanResult } from "./actions";
import { localDevice, scanOffline } from "./offlineScan";

const IN_APP = /Zalo|FBAN|FBAV|FB_IAB|Instagram|Line\//i;

type DeviceInfo = DeviceLookup | null;

// QR chứa link .../quet?t=<token>; chấp nhận cả token thô, mã thiết bị (TB-0001), hoặc URL bất kỳ
export const extractToken = (raw: string) => {
  const s = raw.trim();
  const m = s.match(/[?&]t=([a-f0-9]+)/i);
  if (m) return m[1];
  try {
    const u = new URL(s.startsWith("http") ? s : `https://${s}`);
    const param = u.searchParams.get("t");
    if (param) return param;
  } catch {}
  return s;
};

// Trả về vị trí, hoặc câu hướng dẫn tiếng Việt khi không lấy được
const getPosition = () =>
  new Promise<{ pos?: GeolocationPosition; hint?: string }>((resolve) => {
    if (!navigator.geolocation) return resolve({ hint: "Trình duyệt này không hỗ trợ định vị. Hãy mở bằng Chrome hoặc Safari." });
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ pos }),
      (e) => resolve({
        hint: e.code === e.PERMISSION_DENIED
          ? "Trang web chưa được phép dùng vị trí. Bấm biểu tượng ổ khóa/“Aa” cạnh thanh địa chỉ → Quyền (Cài đặt trang web) → Vị trí → Cho phép, bật Vị trí (GPS) trên điện thoại rồi quét lại."
          : "Chưa lấy được vị trí. Bật Vị trí (GPS) trên điện thoại, ra chỗ thoáng rồi quét lại.",
      }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  });

export function Scanner({ initialToken, ticketId }: { initialToken?: string; ticketId?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [token, setToken] = useState(initialToken ?? "");
  const [device, setDevice] = useState<DeviceInfo | undefined>();
  const [camError, setCamError] = useState<string>();
  const [busy, setBusy] = useState<"check_in" | "check_out">();
  const [result, setResult] = useState<ScanResult>();
  const [gpsHint, setGpsHint] = useState<string>();
  const sending = useRef(false);
  const [pending, setPending] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [manualError, setManualError] = useState<string>();
  const [checkingManual, setCheckingManual] = useState(false);

  const [attempt, setAttempt] = useState(0);
  // Trình duyệt nhúng trong Zalo/Facebook thường chặn camera; xác định sau khi tải để server và máy khách hiển thị giống nhau
  const [inApp, setInApp] = useState(false);
  useEffect(() => setInApp(IN_APP.test(navigator.userAgent)), []);

  // Native camera scanning
  const handleNativeScan = async () => {
    try {
      const res = await scanBarcodeNative();
      if (res?.content) {
        setToken(extractToken(res.content));
      }
    } catch (err: any) {
      setCamError(err?.message || "Lỗi quét mã camera native");
    }
  };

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
              : "Không mở được camera. Bấm Thử lại, hoặc dùng nút Chụp ảnh mã QR bên dưới.",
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
    if (!token) return;
    let live = true; // bỏ kết quả cũ nếu đã quét mã khác
    const local = () => localDevice(token).then((d) => live && setDevice(d), () => live && setDevice(null));
    if (!navigator.onLine) local();
    else lookupDevice(token).then((d) => live && setDevice(d), local);
    return () => { live = false; };
  }, [token]);

  const act = useCallback(async (action: "check_in" | "check_out") => {
    if (sending.current) return; // chặn bấm 2 lần trước khi nút kịp khóa
    sending.current = true;
    setBusy(action);
    try {
      const { pos, hint } = await getPosition();
      const c = pos?.coords;
      setGpsHint(hint);
      // Không có GPS vẫn gửi để database ghi log từ chối
      const args = [token, action, c?.latitude ?? null, c?.longitude ?? null, c?.accuracy ?? null, ticketId] as const;
      if (!navigator.onLine) { setPending(true); setResult(await scanOffline(...args)); }
      else {
        try { setPending(false); setResult(await scan(...args)); }
        catch { setPending(true); setResult(await scanOffline(...args)); } // lỗi mạng giữa chừng: ghi trên máy
      }
    } catch {
      setResult({ allowed: false, reason: "Không ghi nhận được lượt quét, thử lại.", device: null, device_code: null, at: new Date().toISOString() });
    } finally {
      sending.current = false;
      setBusy(undefined);
    }
  }, [token, ticketId]);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = manualCode.trim();
    if (!raw) return;
    setManualError(undefined);
    setCheckingManual(true);
    try {
      const extracted = extractToken(raw);
      const dev = await lookupDevice(extracted);
      if (dev && dev.qr_token) {
        setToken(dev.qr_token);
        setDevice(dev);
      } else if (dev) {
        setToken(extracted);
        setDevice(dev);
      } else {
        setManualError("Không tìm thấy thiết bị với mã này. Hãy kiểm tra lại mã máy (VD: TB-0001) hoặc mã QR.");
      }
    } catch {
      setManualError("Lỗi kết nối khi tra cứu thiết bị. Vui lòng thử lại.");
    } finally {
      setCheckingManual(false);
    }
  };

  const reset = () => {
    setToken(""); setDevice(undefined); setResult(undefined); setGpsHint(undefined);
    setManualCode(""); setManualError(undefined);
    window.history.replaceState(null, "", "/quet");
  };

  if (!token)
    return (
      <div className="card p-4 max-w-md mx-auto space-y-4">
        {isNative() && (
          <button
            type="button"
            onClick={handleNativeScan}
            className="btn-primary w-full py-3 flex items-center justify-center gap-2"
          >
            <ScanLine className="w-5 h-5" />
            <span>Quét bằng Camera ứng dụng (Nhanh)</span>
          </button>
        )}

        <div className="relative aspect-square rounded-xl overflow-hidden bg-black">
          <video ref={video} playsInline muted className="w-full h-full object-cover" />
          <div className="absolute inset-8 border-2 border-white/80 rounded-2xl pointer-events-none" />
        </div>
        <p className="text-sm text-center text-muted flex items-center justify-center gap-1.5"><ScanLine className="w-4 h-4" />Đưa mã QR trên tem thiết bị vào khung</p>
        {inApp && !camError && (
          <p className="text-[13px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Bạn đang mở trong Zalo/Facebook, camera có thể không chạy. Nên bấm ⋯ → “Mở bằng trình duyệt”.
          </p>
        )}
        {camError && (
          <div className="text-sm text-danger bg-danger-soft border border-danger/30 rounded-lg px-3 py-2" role="alert">
            {camError}
            <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-outline w-full mt-2"><RefreshCw className="w-4 h-4" />Thử lại</button>
          </div>
        )}
        {/* Bình thường chỉ cần lia camera; chụp ảnh chỉ là đường lui khi camera trực tiếp không mở được */}
        {camError && (
          <label className="btn-outline w-full cursor-pointer flex items-center justify-center gap-2">
            <Camera className="w-4 h-4" />Chụp ảnh mã QR
            <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { readPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        )}

        <div className="pt-3 border-t border-line">
          <p className="text-xs font-semibold text-muted mb-2 uppercase tracking-wide">Nhập mã thủ công (dự phòng)</p>
          <form onSubmit={handleManualSubmit} className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="VD: TB-0001 hoặc mã QR"
                aria-label="Mã thiết bị hoặc mã QR"
                className="input flex-1"
                disabled={checkingManual}
              />
              <button
                type="submit"
                disabled={checkingManual || !manualCode.trim()}
                className="btn-primary px-3 shrink-0"
              >
                {checkingManual ? "Kiểm tra..." : "Xác nhận"}
              </button>
            </div>
            {manualError && (
              <p className="text-xs text-danger font-medium">{manualError}</p>
            )}
          </form>
        </div>
      </div>
    );

  return (
    <div className="max-w-md mx-auto space-y-4">
      <div className="card p-5">
        {device === undefined ? <p className="text-sm text-muted">Đang tra cứu thiết bị...</p>
          : device ? (
            <>
              <span className="font-mono text-[13px] bg-primary-soft text-primary-strong px-1.5 py-0.5 rounded wrap-anywhere">{device.code}</span>
              <p className="font-semibold text-lg mt-1 wrap-break-word">{device.name}</p>
              <p className="text-sm text-muted wrap-break-word">{device.customers?.name ?? "Chưa gán khách hàng"}{device.location && ` · ${device.location}`}</p>
            </>
          ) : <p className="text-sm font-semibold text-danger">Mã QR không thuộc thiết bị nào. Kiểm tra lại tem hoặc báo quản lý in tem mới.</p>}
      </div>

      {result ? (
        <div className={`animate-sheet card p-5 text-center border-2 ${result.allowed ? "border-emerald-300 bg-emerald-50" : "border-danger/30 bg-danger-soft"}`} role="status">
          {result.allowed ? <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-600" /> : <XCircle className="w-12 h-12 mx-auto text-danger" />}
          <p className={`text-lg font-bold mt-2 ${result.allowed ? "text-emerald-800" : "text-danger"}`}>{result.allowed ? "Thành công" : "Bị từ chối"}</p>
          {result.reason && <p className="text-sm text-danger mt-1 wrap-break-word">{result.reason}</p>}
          {!result.allowed && gpsHint && <p className="text-[13px] text-muted mt-1">{gpsHint}</p>}
          <p className="text-[13px] text-muted mt-2">{fmtDateTime(result.at)} · {pending ? "Đã ghi nhận trên máy, chờ đồng bộ" : "đã ghi nhật ký"}</p>
          <button type="button" onClick={reset} className="btn-primary mt-4">Quét mã khác</button>
        </div>
      ) : device === null ? (
        <button type="button" onClick={reset} className="btn-primary w-full">Quét mã khác</button>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={!!busy} onClick={() => act("check_in")} className="btn-primary py-4 text-base"><LogIn className="w-5 h-5" />{busy === "check_in" ? "Đang gửi..." : "Check-in"}</button>
            <button type="button" disabled={!!busy} onClick={() => act("check_out")} className="btn-outline py-4 text-base"><LogOut className="w-5 h-5" />{busy === "check_out" ? "Đang gửi..." : "Check-out"}</button>
          </div>
          <p className="text-[13px] text-center text-muted flex items-center justify-center gap-1"><MapPin className="w-3.5 h-3.5 shrink-0" />Ghi giờ + GPS; chỉ quét được khi đang ở tại nơi khách hàng</p>
          <button type="button" onClick={reset} className="min-h-11 text-sm text-muted underline w-full">Quét mã khác</button>
        </>
      )}
    </div>
  );
}
