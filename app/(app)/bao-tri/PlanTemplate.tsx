"use client";

import { categories, type Category } from "@/lib/catalog";

// Điền mẫu bảo dưỡng vào form kế hoạch; onlyEmpty: chỉ điền khi nội dung còn trống (chọn máy không ghi đè chỗ đã sửa)
export function fillTemplate(f: HTMLFormElement | null, key: Category, onlyEmpty = false) {
  const t = categories[key];
  if (!t || !f) return;
  const el = (name: string) => f.elements.namedItem(name) as HTMLInputElement | null;
  const note = el("note");
  if (onlyEmpty && note?.value.trim()) return;
  const title = el("title");
  if (title && !title.value.trim()) title.value = `Bảo dưỡng định kỳ ${t.label.toLowerCase()}`;
  const iv = el("interval_months");
  if (iv) iv.value = String(t.interval);
  if (note) note.value = t.checklist.map((x) => `- ${x}`).join("\n");
}

// Chọn mẫu bảo dưỡng theo loại máy: tự điền tên, chu kỳ, nội dung công việc vào form (vẫn sửa được)
export function PlanTemplate() {
  return (
    <label className="block">
      <span className="label">Mẫu bảo dưỡng theo loại máy</span>
      <select defaultValue="" className="input" onChange={(e) => fillTemplate(e.target.form, e.target.value as Category)}>
        <option value="">— Tự nhập —</option>
        {(Object.keys(categories) as Category[]).map((k) => <option key={k} value={k}>{categories[k].label} · {categories[k].interval} tháng/lần</option>)}
      </select>
    </label>
  );
}
