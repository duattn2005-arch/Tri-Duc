"use client";

import { useEffect, useState } from "react";
import Link from "@/components/Link";
import { Download, Loader2, Share, SquarePlus, X } from "lucide-react";

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

// Nút "Cài ứng dụng": Android/máy tính dùng hộp cài của trình duyệt; iPhone và trình duyệt khác thì hiện hướng dẫn
// banner: thẻ nhỏ trong sidebar, tắt được (nhớ trong máy)
export function InstallApp({ className = "", banner = false }: { className?: string; banner?: boolean }) {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(true); // ẩn cho tới khi biết chắc chưa cài
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);
  // Android: sau khi đồng ý, Chrome đóng gói app qua máy chủ Google (10 giây – 2 phút) rồi mới phát "appinstalled"
  const [installing, setInstalling] = useState(false);
  const [hidden, setHidden] = useState(banner);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);
    setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent));
    if (banner) try { setHidden(localStorage.getItem("install-dismissed") === "1"); } catch { setHidden(false); }
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as InstallPrompt); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [banner]);

  if (installed || hidden) return null;

  if (installing)
    return (
      <div className={`rounded-lg border border-primary-line bg-primary-soft/50 px-3 py-2.5 text-xs text-primary-strong ${className}`} role="status">
        <p className="font-semibold flex items-center gap-1.5"><Loader2 className="w-3.5 h-3.5 animate-spin" />Đang cài ứng dụng…</p>
        <p className="mt-1 text-muted">Thường mất 10 giây đến 2 phút. Điện thoại sẽ báo khi xong và biểu tượng Trí Đức KTV hiện trên màn hình chính. Không cần bấm lại.</p>
      </div>
    );

  const install = async () => {
    if (!prompt) return setHelp(true);
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === "accepted") setInstalling(true);
    setPrompt(null);
  };

  return (
    <>
      {banner ? (
        <div className={`relative flex items-center gap-2.5 rounded-2xl border border-primary-line/60 bg-primary-soft/60 p-2.5 pr-8 ${className}`}>
          <span className="icon-tile w-8 h-8 text-primary"><Download className="w-4 h-4" /></span>
          <button type="button" onClick={install} className="text-left text-xs leading-snug">
            <span className="block font-semibold text-primary-strong">Cài ứng dụng</span>
            <span className="block text-muted">Mở nhanh, dùng cả khi mất mạng</span>
          </button>
          <button type="button" onClick={() => { setHidden(true); try { localStorage.setItem("install-dismissed", "1"); } catch {} }} className="absolute right-1.5 top-1.5 p-1 rounded-lg text-subtle hover:text-fg hover:bg-soft" aria-label="Ẩn gợi ý cài ứng dụng"><X className="w-3.5 h-3.5" /></button>
        </div>
      ) : (
        <button type="button" className={`btn-outline w-full border-primary text-primary ${className}`} onClick={install}>
          <Download className="w-4 h-4" />Cài ứng dụng lên máy
        </button>
      )}

      {help && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/30 p-0 sm:p-4" role="dialog" aria-modal="true" aria-label="Hướng dẫn cài ứng dụng">
          <div className="bg-surface w-full sm:max-w-sm rounded-t-2xl sm:rounded-xl shadow-xl p-5 text-sm text-left">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-semibold text-base">Cài ứng dụng lên máy</h2>
              <button type="button" onClick={() => setHelp(false)} className="p-1.5 rounded-lg text-muted hover:bg-soft" aria-label="Đóng"><X className="w-4 h-4" /></button>
            </div>
            {ios ? (
              <ol className="space-y-2.5 list-decimal pl-5">
                <li>Mở trang này bằng <b>Safari</b> (không mở trong Zalo/Facebook).</li>
                <li>Bấm nút <b>Chia sẻ</b> <Share className="inline w-4 h-4 text-primary" /> ở thanh dưới cùng.</li>
                <li>Kéo xuống, chọn <b>Thêm vào MH chính</b> <SquarePlus className="inline w-4 h-4 text-primary" />.</li>
                <li>Bấm <b>Thêm</b>. Biểu tượng Trí Đức KTV sẽ nằm trên màn hình chính.</li>
              </ol>
            ) : (
              <ol className="space-y-2.5 list-decimal pl-5">
                <li>Mở trang này bằng <b>Chrome</b> hoặc <b>Edge</b> (không mở trong Zalo/Facebook).</li>
                <li><b>Điện thoại:</b> bấm <b>⋮</b> góc trên → <b>Cài đặt ứng dụng</b> (hoặc <b>Thêm vào màn hình chính</b>).</li>
                <li><b>Máy tính:</b> bấm biểu tượng <b>cài đặt</b> ⊕ ở cuối thanh địa chỉ, hoặc <b>⋮ → Truyền, lưu và chia sẻ → Cài đặt trang dưới dạng ứng dụng</b>.</li>
                <li>Bấm <b>Cài đặt</b>. App mở trong cửa sổ riêng, có biểu tượng trên màn hình.</li>
              </ol>
            )}
            <div className="flex gap-2 mt-4">
              <Link href="/cai-dat-app" onClick={() => setHelp(false)} className="btn-outline flex-1 text-center text-xs py-2">
                Xem hướng dẫn chi tiết
              </Link>
              <button type="button" onClick={() => setHelp(false)} className="btn-primary flex-1 text-xs py-2">
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
