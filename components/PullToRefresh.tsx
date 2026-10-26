"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { RefreshCw } from "lucide-react";

const TRIGGER = 72;

// Kéo xuống ở đầu trang để tải lại dữ liệu (cảm ứng)
export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [pending, start] = useTransition();
  const startY = useRef<number | null>(null);

  return (
    <div
      className="relative flex-1 flex flex-col"
      onTouchStart={(e) => { startY.current = window.scrollY <= 0 ? e.touches[0].clientY : null; }}
      onTouchMove={(e) => {
        if (startY.current == null) return;
        const dy = e.touches[0].clientY - startY.current;
        setPull(dy > 0 ? Math.min(110, dy * 0.5) : 0);
      }}
      onTouchEnd={() => {
        if (pull >= TRIGGER) {
          navigator.vibrate?.(10);
          start(() => router.refresh());
        }
        startY.current = null;
        setPull(0);
      }}
    >
      <motion.div
        className="md:hidden pointer-events-none absolute left-1/2 -translate-x-1/2 z-20 w-9 h-9 rounded-full bg-surface shadow-md border border-line flex items-center justify-center text-primary"
        animate={{ top: pending ? 10 : pull - 40, opacity: pending || pull > 8 ? 1 : 0, rotate: pending ? 360 : pull * 3 }}
        transition={pending ? { rotate: { repeat: Infinity, duration: 0.8, ease: "linear" } } : { duration: 0 }}
        aria-hidden
      >
        <RefreshCw className="w-4.5 h-4.5" />
      </motion.div>
      <motion.div className="flex-1 flex flex-col" animate={{ y: pending ? 36 : pull * 0.6 }} transition={{ duration: pull ? 0 : 0.25 }}>
        {children}
      </motion.div>
    </div>
  );
}
