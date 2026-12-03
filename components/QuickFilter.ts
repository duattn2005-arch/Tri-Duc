import { matcher } from "@/lib/search";

// Lọc tức thì các dòng/thẻ đang hiện (class "qf-row" trong DataTable) theo chữ đang gõ, không chờ máy chủ.
// Ẩn bằng thuộc tính hidden (không đụng style.display của bộ lọc cột). Dòng mới vẽ lại (kết quả từ máy chủ) được lọc lại.
let current = "";
let observer: MutationObserver | null = null;

function run() {
  const ok = matcher(current);
  document.querySelectorAll<HTMLElement>(".qf-row").forEach((el) => {
    const show = ok(el.textContent ?? "");
    if (el.hidden === show) el.hidden = !show;
  });
}

export function quickFilter(q: string) {
  current = q;
  run();
  if (q.trim() && !observer) {
    observer = new MutationObserver(() => run());
    observer.observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true, characterData: true });
  } else if (!q.trim() && observer) {
    observer.disconnect();
    observer = null;
  }
}
