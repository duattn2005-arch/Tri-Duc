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
