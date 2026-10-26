"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { MoreHorizontal } from "lucide-react";

// Gom nút sửa/xóa... vào "⋯". Các nút con luôn được giữ trong cây React (chỉ ẩn/hiện)
// để hộp thoại do chúng mở (Modal dùng portal) không bị đóng theo khi menu đóng.
export function MoreMenu({ children, label = "Thao tác" }: { children: React.ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false); // portal chỉ dựng phía trình duyệt, tránh lệch khi hydrate
  useEffect(() => setMounted(true), []);
  return (
    <>
      <button
        type="button"
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className="w-9 h-9 -mr-1 -mt-1 rounded-full flex items-center justify-center text-muted hover:bg-soft active:scale-90 transition shrink-0"
        aria-label={label}
        aria-haspopup="dialog"
      >
        <MoreHorizontal className="w-5 h-5" />
      </button>
      {mounted && createPortal(
        <div className={open ? "fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" : "contents"}>
          {open && <motion.div className="absolute inset-0 bg-slate-950/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={() => setOpen(false)} />}
          <motion.div
            role="dialog"
            aria-label={label}
            className="relative w-full sm:max-w-sm bg-surface text-fg rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            initial={false}
            style={{ display: "none" }}
            animate={open ? { y: 0, opacity: 1, display: "block" } : { y: 40, opacity: 0, transitionEnd: { display: "none" } }}
            onClickCapture={() => setTimeout(() => setOpen(false), 0)}
          >
            <div className="sm:hidden flex justify-center -mt-1.5 mb-3"><span className="w-10 h-1.5 rounded-full bg-line-strong" /></div>
            <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">{label}</p>
            <div className="menu-items flex flex-col gap-2">{children}</div>
          </motion.div>
        </div>,
        document.body,
      )}
    </>
  );
}
