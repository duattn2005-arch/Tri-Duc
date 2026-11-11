"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

// Bảng trượt từ đáy (điện thoại) / hộp thoại giữa màn hình (máy tính). Kéo xuống, chạm nền hoặc Esc để đóng.
export function Sheet({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; wide?: boolean }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
          <motion.div className="absolute inset-0 bg-slate-950/45 backdrop-blur-[2px]" onClick={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.div
            className={`relative bg-surface text-fg w-full ${wide ? "sm:max-w-2xl" : "sm:max-w-lg"} rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92dvh] flex flex-col pb-[env(safe-area-inset-bottom)]`}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0, transition: { duration: 0.18 } }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            dragListener={false}
            onDragEnd={(_, i) => (i.offset.y > 90 || i.velocity.y > 500) && onClose()}
          >
            <SheetHandle />
            {title && (
              <div className="flex items-center justify-between gap-2 px-4 sm:px-5 pt-1 sm:pt-4 pb-3 border-b border-line">
                <h2 className="font-semibold text-base">{title}</h2>
                <button type="button" onClick={onClose} className="w-9 h-9 -mr-1 rounded-full flex items-center justify-center text-muted hover:bg-soft active:scale-90 transition" aria-label="Đóng">
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            )}
            <div className="overflow-y-auto overscroll-contain p-4 sm:p-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

// Thanh kéo nhỏ trên đầu bảng trượt (điện thoại)
function SheetHandle() {
  return <div className="sm:hidden flex justify-center pt-2.5 pb-1.5"><span className="w-10 h-1.5 rounded-full bg-line-strong" /></div>;
}
