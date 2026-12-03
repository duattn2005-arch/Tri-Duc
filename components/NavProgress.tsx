"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Thanh tiến trình mảnh ở mép trên: hiện NGAY khi bấm link chuyển trang (trong lúc máy chủ lấy dữ liệu), tắt khi trang mới hiện
export function NavProgress() {
  const pathname = usePathname();
  const params = useSearchParams();
  const [state, setState] = useState<"idle" | "run" | "done">("idle");

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target || a.hasAttribute("download") || a.origin !== location.origin) return;
      if (a.pathname + a.search === location.pathname + location.search) return;
      setState("run");
    };
    // Pha capture: chạy trước <Link> của Next (Link gọi preventDefault rồi tự chuyển trang)
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // Trang mới đã hiện -> chạy nốt rồi ẩn
  useEffect(() => {
    setState((s) => (s === "run" ? "done" : s));
    const t = setTimeout(() => setState((s) => (s === "done" ? "idle" : s)), 250);
    return () => clearTimeout(t);
  }, [pathname, params]);

  // An toàn: không kẹt thanh nếu chuyển trang bị hủy
  useEffect(() => {
    if (state !== "run") return;
    const t = setTimeout(() => setState("idle"), 15000);
    return () => clearTimeout(t);
  }, [state]);

  if (state === "idle") return null;
  return (
    <div aria-hidden data-nav-progress className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div className="h-full bg-primary shadow-[0_0_6px_var(--color-primary)]"
        style={state === "run" ? { width: "85%", transition: "width 2.5s cubic-bezier(0.1, 0.7, 0.2, 1)" } : { width: "100%", transition: "width 0.15s" }}
        ref={(el) => { if (el && state === "run" && !el.dataset.go) { el.style.width = "8%"; void el.offsetWidth; el.style.width = "85%"; el.dataset.go = "1"; } }} />
    </div>
  );
}
