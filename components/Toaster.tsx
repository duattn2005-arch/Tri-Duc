"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
      navigator.vibrate?.(t.error ? [30, 40, 30] : 15);
      setTimeout(() => setItems((list) => list.filter((x) => x.id !== t.id)), t.error ? 5000 : 2600);
    };
    window.addEventListener("app-toast", on);
    return () => window.removeEventListener("app-toast", on);
  }, []);

  return (
    <div className="fixed z-[70] inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom))] lg:bottom-6 flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            role={t.error ? "alert" : "status"}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.18 } }}
            className={`pointer-events-auto flex items-center gap-3 max-w-sm rounded-2xl pl-2 pr-4 py-2 text-sm font-medium text-white border border-white/10 backdrop-blur-xl shadow-[0_16px_36px_-10px_rgba(8,40,60,0.55)] ${
              t.error ? "bg-[#b91c1c]/95" : "bg-[#0b1626]/92"
            }`}
          >
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${t.error ? "bg-white/15" : "bg-grad"}`}>{t.error ? <XCircle className="w-[18px] h-[18px]" /> : <CheckCircle2 className="w-[18px] h-[18px]" />}</span>
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
