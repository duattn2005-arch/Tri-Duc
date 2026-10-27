"use client";

import { categories, type Category } from "@/lib/catalog";

// Chọn mẫu bảo dưỡng theo loại máy: tự điền tên, chu kỳ, nội dung công việc vào form (vẫn sửa được)
export function PlanTemplate() {
  return (
    <label className="block">
      <span className="label">Mẫu bảo dưỡng theo loại máy</span>
      <select defaultValue="" className="input" onChange={(e) => {
        const t = categories[e.target.value as Category];
        const f = e.target.form;
        if (!t || !f) return;
        const set = (name: string, v: string) => { const el = f.elements.namedItem(name) as HTMLInputElement | null; if (el) el.value = v; };
        const title = f.elements.namedItem("title") as HTMLInputElement | null;
        if (title && !title.value.trim()) title.value = `Bảo dưỡng định kỳ ${t.label.toLowerCase()}`;
        set("interval_months", String(t.interval));
        set("note", t.checklist.map((x) => `- ${x}`).join("\n"));
      }}>
        <option value="">— Tự nhập —</option>
        {(Object.keys(categories) as Category[]).map((k) => <option key={k} value={k}>{categories[k].label} · {categories[k].interval} tháng/lần</option>)}
      </select>
    </label>
  );
}
