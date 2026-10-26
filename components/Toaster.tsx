"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";

type Toast = { id: number; text: string; error?: boolean };

// Gọi từ bất kỳ component client nào: toast("Đã lưu") / toast("Lỗi...", true)
export function toast(text: string, error = false) {
  window.dispatchEvent(new CustomEvent<Toast>("app-toast", { detail: { id: Date.now() + Math.random(), text, error } }));
}

export function Toaster() {
  const [items, setItems] = useState<Toast[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<Toast>).detail;
      setItems((list) => [...list.slice(-2), t]);
      if (!t.error) navigator.vibrate?.(15);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== t.id)), t.error ? 5000 : 2600);
    };
    window.addEventListener("app-toast", on);
    return () => window.removeEventListener("app-toast", on);
  }, []);

  return (
    <div className="fixed z-[60] inset-x-0 bottom-24 lg:bottom-6 flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          role={t.error ? "alert" : "status"}
          className={`animate-toast pointer-events-auto flex items-center gap-2 max-w-sm rounded-2xl px-4 py-2.5 text-sm font-medium shadow-[0_12px_32px_-8px_rgba(15,23,42,0.35)] backdrop-blur-md ${
            t.error ? "bg-rose-600/95 text-white" : "bg-[#0f172a]/90 text-white"
          }`}
        >
          {t.error ? <XCircle className="w-4.5 h-4.5 shrink-0" /> : <CheckCircle2 className="w-4.5 h-4.5 shrink-0 text-emerald-400" />}
          {t.text}
        </div>
      ))}
    </div>
  );
}
