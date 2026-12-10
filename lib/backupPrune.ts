// Chọn bản sao lưu cần xóa: giữ `recent` bản mới nhất + bản đầu tiên của mỗi ngày trong `days` ngày gần nhất.
// Tên dạng sao-luu-YYYY-MM-DD_HHmm.json.gz (giờ VN) nên sắp xếp theo tên = theo thời gian. Kiểm tra: node scripts/test-sao-luu.mjs
export function toDelete(names: string[], today: string, recent = 60, days = 60) {
  const sorted = [...names].sort().reverse();
  const minDay = new Date(Date.parse(today) - days * 864e5).toISOString().slice(0, 10);
  const keep = new Set(sorted.slice(0, recent));
  const seen = new Set<string>();
  for (const n of [...sorted].reverse()) {
    const day = n.slice(8, 18);
    if (day >= minDay && !seen.has(day)) { seen.add(day); keep.add(n); }
  }
  return sorted.filter((n) => !keep.has(n));
}
