"use client";

import { createContext, useContext, useEffect, useState, useTransition } from "react";
import { Loader2, X } from "lucide-react";
import { toast } from "./Toaster";

export type ActionResult = { error?: string } | void;

const CloseCtx = createContext<() => void>(() => {});

export function Modal({ trigger, title, children, triggerClassName = "btn-primary" }: { trigger: React.ReactNode; title: string; children: React.ReactNode; triggerClassName?: string }) {
  const [open, setOpen] = useState(false);
  // Esc để đóng
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => setOpen(true)}>{trigger}</button>
      {open && (
        <div
          className="animate-fade fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog" aria-modal="true" aria-label={title}
          onClick={(e) => e.target === e.currentTarget && setOpen(false)}
        >
          <div className="animate-sheet bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="sm:hidden flex justify-center pt-2"><span className="w-10 h-1 rounded-full bg-[#cbd5e1]" /></div>
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#e2e8f0] sticky top-0 bg-white/95 backdrop-blur z-10">
              <h2 className="font-semibold">{title}</h2>
              <button type="button" onClick={() => setOpen(false)} className="p-1.5 rounded-lg text-[#64748b] hover:bg-[#f1f5f9]" aria-label="Đóng"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5">
              <CloseCtx.Provider value={() => setOpen(false)}>{children}</CloseCtx.Provider>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Form gọi server action, hiện lỗi, tự đóng modal khi thành công
export function ActionForm({ action, children, submit = "Lưu", className = "space-y-3", resetOnSuccess = false, done = "Đã lưu" }: { action: (fd: FormData) => Promise<ActionResult>; children: React.ReactNode; submit?: string; className?: string; resetOnSuccess?: boolean; done?: string }) {
  const close = useContext(CloseCtx);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <form
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        start(async () => {
          const res = await action(fd);
          setError(res?.error);
          if (!res?.error) {
            if (resetOnSuccess) form.reset();
            close();
            toast(done);
          }
        });
      }}
    >
      {children}
      {error && <p className="animate-fade text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2" role="alert">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending && <Loader2 className="w-4 h-4 animate-spin" />}{pending ? "Đang lưu..." : submit}
      </button>
    </form>
  );
}

// Nút gọi action một lần, có hỏi xác nhận
export function ActionButton({ action, children, confirm: ask, className = "btn-outline", done = "Đã cập nhật" }: { action: () => Promise<ActionResult>; children: React.ReactNode; confirm?: string; className?: string; done?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className={`${className} ${pending ? "opacity-60" : ""}`}
      onClick={() => {
        if (ask && !window.confirm(ask)) return;
        start(async () => {
          const res = await action();
          toast(res?.error ?? done, !!res?.error);
        });
      }}
    >
      {pending ? <Loader2 className="w-4 h-4 animate-spin" /> : children}
    </button>
  );
}

export const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="label">{label}</span>
    {children}
  </label>
);
