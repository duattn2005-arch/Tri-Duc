"use client";

import { createRoot } from "react-dom/client";
import { SpellCheck as SpellIcon } from "lucide-react";
import { checkSpelling, ignoreWords, type SpellIssue } from "@/lib/spellcheck";

const MAX = 40;

function Dialog({ issues, what, done }: { issues: SpellIssue[]; what: string; done: (go: boolean) => void }) {
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Kiểm tra chính tả" onClick={(e) => e.target === e.currentTarget && done(false)}>
      <div className="card w-full max-w-xl flex flex-col max-h-[90dvh] overflow-hidden">
        <div className="flex items-center gap-2 p-4 border-b border-line">
          <SpellIcon className="w-5 h-5 text-amber-600" />
          <h2 className="font-bold text-fg">Có {issues.length} từ có thể sai chính tả</h2>
        </div>
        <ul className="overflow-y-auto divide-y divide-line text-sm">
          {issues.slice(0, MAX).map((i) => (
            <li key={i.word} className="px-4 py-2.5">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <b className="text-danger line-through decoration-1">{i.word}</b>
                {i.suggestion && <>→ <b className="text-emerald-700">{i.suggestion}</b></>}
                {i.count > 1 && <span className="text-subtle">({i.count} chỗ)</span>}
              </div>
              <div className="text-muted mt-0.5">{i.context}</div>
            </li>
          ))}
          {issues.length > MAX && <li className="px-4 py-2.5 text-subtle">… và {issues.length - MAX} từ khác</li>}
        </ul>
        <div className="flex flex-wrap justify-end gap-2 p-3 border-t border-line">
          <button type="button" className="btn-outline mr-auto" title="Các từ này là tên riêng / đúng: lần sau không báo nữa" onClick={() => { ignoreWords(issues.map((i) => i.word)); done(true); }}>Từ đúng, không báo nữa</button>
          <button type="button" className="btn-outline" onClick={() => done(false)} autoFocus>Quay lại sửa</button>
          <button type="button" className="btn-primary" onClick={() => done(true)}>Vẫn {what}</button>
        </div>
      </div>
    </div>
  );
}

// Kiểm chính tả trước khi xuất; không có lỗi thì cho đi luôn, có lỗi thì hỏi. Trả true = tiếp tục xuất
export function confirmSpelling(texts: (string | number | null | undefined)[], what = "xuất file"): Promise<boolean> {
  let issues: SpellIssue[] = [];
  try { issues = checkSpelling(texts); } catch { return Promise.resolve(true); }
  if (!issues.length) return Promise.resolve(true);
  return new Promise((resolve) => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (go: boolean) => { root.unmount(); host.remove(); removeEventListener("keydown", onKey, true); resolve(go); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); done(false); } };
    addEventListener("keydown", onKey, true);
    root.render(<Dialog issues={issues} what={what} done={done} />);
  });
}

// Chữ trong các phần tử trang (trang in /in/*)
export const textsOf = (els: HTMLElement[]) => els.map((e) => e.innerText);
