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
    <div className="fixed z-[70] inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom))] md:bottom-6 flex flex-col items-center gap-2 px-4 pointer-events-none" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            layout
            role={t.error ? "alert" : "status"}
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.18 } }}
            className={`pointer-events-auto flex items-center gap-2 max-w-sm rounded-2xl px-4 py-3 text-sm font-medium shadow-[0_12px_32px_-8px_rgba(15,23,42,0.4)] ${
              t.error ? "bg-[#e53935] text-white" : "bg-[#0f172a] text-white"
            }`}
          >
            {t.error ? <XCircle className="w-5 h-5 shrink-0" /> : <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />}
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
