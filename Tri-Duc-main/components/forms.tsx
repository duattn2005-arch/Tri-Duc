"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Sheet } from "./Sheet";
import { toast } from "./Toaster";

export type ActionResult = { error?: string } | void;

const CloseCtx = createContext<() => void>(() => {});

export function Modal({ trigger, title, children, triggerClassName = "btn-primary", label, defaultOpen = false }: { trigger: React.ReactNode; title: string; children: React.ReactNode; triggerClassName?: string; label?: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <>
      <button type="button" className={triggerClassName} onClick={() => setOpen(true)} aria-label={label}>{trigger}</button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <CloseCtx.Provider value={() => setOpen(false)}>{children}</CloseCtx.Provider>
      </Sheet>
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
          const res = await action(fd).catch(() => ({ error: offlineError }));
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
      {error && <p className="animate-fade text-sm text-danger bg-danger-soft border border-danger/30 rounded-xl px-3 py-2" role="alert">{error}</p>}
      <button type="submit" disabled={pending} className="btn-primary w-full sm:w-auto">
        {pending && <Loader2 className="w-4 h-4 animate-spin" />}{pending ? "Đang lưu..." : submit}
      </button>
    </form>
  );
}

// Nút gọi action một lần, có hỏi xác nhận
// Gọi server action thất bại do mạng (không phải lỗi nghiệp vụ trả về)
const offlineError = "Không gửi được: kiểm tra kết nối mạng rồi thử lại.";

export function ActionButton({ action, children, confirm: ask, className = "btn-outline", done = "Đã cập nhật", "aria-label": ariaLabel }: { action: () => Promise<ActionResult>; children: React.ReactNode; confirm?: string; className?: string; done?: string; "aria-label"?: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      disabled={pending}
      className={`${className} ${pending ? "opacity-60" : ""}`}
      onClick={() => {
        if (ask && !window.confirm(ask)) return;
        start(async () => {
          const res = await action().catch(() => ({ error: offlineError }));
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
