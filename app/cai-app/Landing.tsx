"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { ArrowDown, Check, Copy, Download, MoreHorizontal, Share, SquarePlus } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { brand } from "@/config/brand";

type Kind = "android" | "ios-safari" | "ios-other" | "desktop" | "installed";

// Nhận biết máy: iPhone chỉ "Thêm vào MH chính" được trong Safari (Zalo/Chrome/Facebook thì phải mở lại bằng Safari)
function detect(): Kind {
  const ua = navigator.userAgent;
  const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone;
  if (standalone || /TriDucApp|; wv\)/.test(ua)) return "installed";
  if (/Android/i.test(ua)) return "android";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (!ios) return "desktop";
  return /CriOS|FxiOS|EdgiOS|OPiOS|coc_coc|Zalo|FBAN|FBAV|Instagram|Line\/|Messenger|GSA\//i.test(ua) ? "ios-other" : "ios-safari";
}

const Step = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-3 items-start">
    <span className="w-8 h-8 rounded-full bg-primary text-white font-bold flex items-center justify-center shrink-0">{n}</span>
    <div className="pt-1 leading-snug">{children}</div>
  </li>
);

export function Landing() {
  const [kind, setKind] = useState<Kind>();
  const [qr, setQr] = useState<string>();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    const k = detect();
    setKind(k);
    if (k === "desktop") QRCode.toDataURL(location.href, { margin: 1, width: 400 }).then(setQr);
  }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); } catch { /* trình duyệt chặn: người dùng tự sao chép trên thanh địa chỉ */ }
  };

  const android = (
    <section className="card p-5">
      <h2 className="text-lg font-bold mb-3">📱 Android</h2>
      <a href={brand.androidApkUrl} className="btn-primary w-full min-h-12 text-base"><Download className="w-5 h-5" />Tải app Trí Đức</a>
      <ol className="mt-4 space-y-3 text-sm">
        <Step n={1}>Bấm <b>Tải app</b> → trên Google Drive bấm nút <b>Tải xuống</b> (nếu báo không quét được virus, bấm <b>Vẫn tải xuống</b>).</Step>
        <Step n={2}>Mở file <b>TriDuc.apk</b> vừa tải → nếu máy hỏi, cho phép <b>Cài ứng dụng không rõ nguồn</b>.</Step>
        <Step n={3}>Bấm <b>Cài đặt</b> → mở app <b>Trí Đức</b> và đăng nhập.</Step>
      </ol>
    </section>
  );
  const iosSafari = (
    <section className="card p-5">
      <h2 className="text-lg font-bold mb-3">🍎 iPhone – 3 bước, khoảng 10 giây</h2>
      <ol className="space-y-4 text-sm">
        <Step n={1}>Bấm nút <b>Chia sẻ</b> <Share className="inline w-5 h-5 text-primary align-text-bottom" /> ở thanh dưới cùng của Safari (mũi tên đang chỉ).</Step>
        <Step n={2}>Kéo xuống, chọn <b>Thêm vào MH chính</b> <SquarePlus className="inline w-5 h-5 text-primary align-text-bottom" />.</Step>
        <Step n={3}>Bấm <b>Thêm</b> → mở biểu tượng <b>Trí Đức</b> trên màn hình chính và đăng nhập.</Step>
      </ol>
      <p className="mt-4 text-xs text-muted">Lần đầu quét QR / lấy vị trí, iPhone sẽ hỏi quyền: bấm <b>Cho phép</b>.</p>
    </section>
  );

  return (
    <main className="min-h-dvh bg-bg px-4 py-8">
      <div className="max-w-md mx-auto space-y-4">
        <div className="text-center">
          <div className="flex justify-center"><BrandLogo height={52} /></div>
          <h1 className="text-2xl font-bold mt-4">Cài app Trí Đức</h1>
          <p className="text-sm text-muted mt-1">Ứng dụng nội bộ {brand.companyName}</p>
        </div>

        {!kind && <div className="card h-40 skeleton" />}
        {kind === "installed" && (
          <section className="card p-5 text-center">
            <p className="font-semibold flex items-center justify-center gap-2"><Check className="w-5 h-5 text-emerald-600" />Bạn đang dùng app Trí Đức</p>
            <Link href="/" className="btn-primary w-full mt-4">Vào hệ thống</Link>
          </section>
        )}
        {kind === "android" && android}
        {kind === "ios-safari" && iosSafari}
        {kind === "ios-other" && (
          <section className="card p-5">
            <h2 className="text-lg font-bold mb-3">🍎 iPhone – mở bằng Safari trước</h2>
            <p className="text-sm text-muted mb-3">Trình duyệt này (Zalo, Chrome, Facebook…) không cài app được trên iPhone.</p>
            <ol className="space-y-3 text-sm">
              <Step n={1}>Trong Zalo: bấm <MoreHorizontal className="inline w-5 h-5 align-text-bottom" /> ở góc trên bên phải → <b>Mở bằng trình duyệt</b>. Hoặc sao chép link rồi dán vào <b>Safari</b>.</Step>
              <Step n={2}>Trong Safari, trang này sẽ hiện tiếp hướng dẫn 3 bước.</Step>
            </ol>
            <button type="button" onClick={copy} className="btn-outline w-full mt-4">{copied ? <><Check className="w-4 h-4" />Đã sao chép link</> : <><Copy className="w-4 h-4" />Sao chép link</>}</button>
          </section>
        )}
        {kind === "desktop" && (
          <>
            <section className="card p-5 text-center">
              <p className="font-semibold">Quét mã này bằng camera điện thoại</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {qr ? <img src={qr} alt="Mã QR trang cài app" width={200} height={200} className="mx-auto mt-3" /> : <div className="w-[200px] h-[200px] mx-auto mt-3 skeleton rounded" />}
              <p className="text-xs text-muted mt-2">Điện thoại sẽ tự hiện đúng hướng dẫn cho Android hoặc iPhone.</p>
            </section>
            {android}
            {iosSafari}
          </>
        )}
        <p className="text-center text-sm"><Link href="/dang-nhap" className="text-primary font-semibold">Dùng trên trình duyệt (không cài)</Link></p>
      </div>

      {/* iPhone Safari: mũi tên nhảy chỉ xuống nút Chia sẻ ở giữa thanh dưới */}
      {kind === "ios-safari" && (
        <div className="fixed bottom-2 inset-x-0 flex justify-center pointer-events-none" aria-hidden>
          <span className="animate-bounce bg-primary text-white rounded-full p-2 shadow-lg"><ArrowDown className="w-6 h-6" /></span>
        </div>
      )}
    </main>
  );
}
