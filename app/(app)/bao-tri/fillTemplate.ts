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
