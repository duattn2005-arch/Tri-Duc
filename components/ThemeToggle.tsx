"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Mode = "light" | "dark" | "system";

export function applyTheme(mode: Mode) {
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

// Chọn giao diện Sáng / Tối / Theo máy, nhớ trong máy
export function ThemeToggle() {
  const [mode, setMode] = useState<Mode>("system");
  useEffect(() => {
    try { setMode((localStorage.getItem("theme") as Mode) || "system"); } catch {}
  }, []);
  // Theo máy: đổi theo khi hệ điều hành đổi sáng/tối
  useEffect(() => {
    if (mode !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [mode]);

  const set = (m: Mode) => {
    setMode(m);
    try { localStorage.setItem("theme", m); } catch {}
    applyTheme(m);
  };
  const opts: [Mode, string, typeof Sun][] = [["light", "Sáng", Sun], ["dark", "Tối", Moon], ["system", "Theo máy", Monitor]];
  return (
    <div className="grid grid-cols-3 gap-1 p-1 bg-soft rounded-xl" role="radiogroup" aria-label="Giao diện">
      {opts.map(([m, label, Icon]) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={mode === m}
          onClick={() => set(m)}
          className={`flex items-center justify-center gap-1.5 min-h-10 rounded-lg text-xs font-semibold transition ${mode === m ? "bg-surface text-primary shadow-sm" : "text-muted"}`}
        >
          <Icon className="w-4 h-4" />{label}
        </button>
      ))}
    </div>
  );
}

// Nút tròn trên header: bấm để đổi nhanh Sáng ↔ Tối (lựa chọn chi tiết ở menu tài khoản)
export function ThemeButton({ className = "" }: { className?: string }) {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => setDark(document.documentElement.dataset.theme === "dark");
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  const toggle = () => {
    const m: Mode = dark ? "light" : "dark";
    try { localStorage.setItem("theme", m); } catch {}
    applyTheme(m);
  };
  const Icon = dark ? Sun : Moon;
  return (
    <button type="button" onClick={toggle} aria-label={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"} title={dark ? "Giao diện sáng" : "Giao diện tối"}
      className={`inline-flex items-center justify-center rounded-2xl text-muted hover:text-primary transition active:scale-90 ${className}`}>
      <Icon key={String(dark)} className={`w-5 h-5 animate-fade ${dark ? "text-amber-300" : ""}`} />
    </button>
  );
}
