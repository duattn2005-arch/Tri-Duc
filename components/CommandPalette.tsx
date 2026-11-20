"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { CornerDownLeft, Loader2, Search, Sparkles } from "lucide-react";
import type { NavItem } from "@/config/nav";

// Bỏ dấu để gõ "phieu" vẫn ra "Phiếu"
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

// Bảng lệnh Ctrl K: tìm phiếu theo mã/tiêu đề, đi tới trang; mở bằng phím tắt hoặc sự kiện "open-command"
export function CommandPalette({ items }: { items: NavItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const [ai, setAi] = useState<"" | "busy" | string>("");
  const [reply, setReply] = useState<{ answer: string; href: string | null } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-command", onOpen);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("open-command", onOpen); };
  }, []);
  useEffect(() => { if (open) { setQ(""); setI(0); setAi(""); setReply(null); setTimeout(() => input.current?.focus(), 10); } }, [open]);

  const term = q.trim();
  const pages = items.filter((n) => !term || fold(n.label).includes(fold(term)));
  const actions: { label: string; hint: string; href: string; icon: NavItem["icon"] }[] = [
    // Trang khớp tên đứng trước; gõ mã phiếu thì không trang nào khớp nên "Tìm phiếu" lên đầu
    ...pages.map((n) => ({ label: n.label, hint: n.group, href: n.href, icon: n.icon })),
    ...(term ? [{ label: `Tìm phiếu “${term}”`, hint: "Theo mã hoặc tiêu đề", href: `/phieu?q=${encodeURIComponent(term)}`, icon: Search }] : []),
  ];
  // Câu dài (≥ 2 từ) hoặc không trang nào khớp: đưa "Hỏi AI" lên đầu
  if (term) actions.splice(term.includes(" ") || !pages.length ? 0 : actions.length, 0, { label: `Hỏi AI: “${term}”`, hint: ai === "busy" ? "AI đang tra dữ liệu…" : ai || "Hỏi số liệu (doanh thu, tồn kho…) hoặc tìm trang", href: "#ai", icon: ai === "busy" ? Loader2 : Sparkles });
  const askAi = async () => {
    if (ai === "busy") return;
    setAi("busy");
    const res = await fetch("/api/ai/hoi", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q: term, pages: items.map((n) => ({ label: n.label, href: n.href })) }) }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (res?.ok && data?.answer) { setAi(""); setReply(data); }
    else setAi(data?.error || "Không gọi được AI (kiểm tra mạng)");
  };
  const go = (href: string) => { if (href === "#ai") return void askAi(); setOpen(false); router.push(href); };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[12vh] bg-[#0b1220]/40 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)} role="dialog" aria-modal="true" aria-label="Tìm kiếm nhanh">
          <motion.div className="w-full max-w-lg rounded-[20px] bg-surface border border-line shadow-[0_32px_64px_-24px_rgba(8,40,60,0.55)] overflow-hidden"
            initial={{ opacity: 0, y: -12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.98 }} transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}>
            <div className="flex items-center gap-3 px-4 border-b border-line">
              <Search className="w-5 h-5 text-primary shrink-0" />
              <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); setAi(""); setReply(null); }} placeholder="Gõ mã phiếu, tên trang hoặc hỏi AI…" aria-label="Từ khóa"
                className="flex-1 h-14 bg-transparent text-base focus:outline-none placeholder:text-subtle"
                onKeyDown={(e) => {
                  if (e.key === "Escape") setOpen(false);
                  else if (e.key === "ArrowDown") { e.preventDefault(); setI((i + 1) % Math.max(1, actions.length)); }
                  else if (e.key === "ArrowUp") { e.preventDefault(); setI((i - 1 + actions.length) % Math.max(1, actions.length)); }
                  else if (e.key === "Enter" && !reply && actions[i]) go(actions[i].href);
                }} />
              <kbd className="text-xs text-muted bg-soft border border-line rounded-md px-1.5 py-0.5 font-sans">Esc</kbd>
            </div>
            {reply && (
              <div className="m-2 p-4 rounded-xl bg-primary-soft/60 border border-line max-h-[50vh] overflow-y-auto" aria-live="polite">
                <div className="flex items-center gap-2 text-xs font-semibold text-primary mb-2"><Sparkles className="w-4 h-4" />Trả lời của AI</div>
                <p className="text-sm whitespace-pre-wrap text-fg">{reply.answer.replace(/\*\*/g, "")}</p>
                <div className="flex gap-2 mt-3">
                  {reply.href && <button type="button" className="btn-primary" onClick={() => go(reply.href!)}>Mở trang chi tiết</button>}
                  <button type="button" className="btn-outline" onClick={() => { setReply(null); input.current?.focus(); }}>Hỏi tiếp</button>
                </div>
              </div>
            )}
            <ul className={`max-h-[50vh] overflow-y-auto p-2 ${reply ? "hidden" : ""}`} role="listbox">
              {actions.map((a, k) => (
                <li key={a.href} role="option" aria-selected={k === i}>
                  <button type="button" onMouseEnter={() => setI(k)} onClick={() => go(a.href)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition ${k === i ? "bg-primary-soft text-primary-strong" : "text-fg"}`}>
                    <span className="icon-tile w-9 h-9 text-primary"><a.icon className={`w-[18px] h-[18px] ${a.href === "#ai" && ai === "busy" ? "animate-spin" : ""}`} /></span>
                    <span className="flex-1 min-w-0"><span className="block text-sm font-semibold">{a.label}</span><span className="block text-xs text-muted">{a.hint}</span></span>
                    {k === i && <CornerDownLeft className="w-4 h-4 text-primary" />}
                  </button>
                </li>
              ))}
              {!actions.length && <li className="px-3 py-6 text-center text-sm text-muted">Không tìm thấy trang phù hợp</li>}
            </ul>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
