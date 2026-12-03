// Service worker: có mạng thì luôn lấy trang mới; mất mạng thì trả bản đã lưu của trang (chỉ xem)
const CACHE = "triduc-v5"; // tài nguyên tĩnh
const PAGES = "triduc-pages-v4"; // HTML các trang đã xem, dùng khi mất mạng
const OFFLINE = "/offline.html";
// Trang chính lưu sẵn (/dang-nhap để đăng nhập ngoại tuyến)
const WARM = ["/", "/phieu", "/bao-tri", "/thiet-bi", "/lich-su-quet", "/thong-bao", "/quet", "/dong-bo", "/dang-nhap"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE, "/logo.png", "/icon-192.png", "/icon-512.png"])));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  // Dọn bộ nhớ cũ (không tự lưu trang ở đây: KTV được nhờ lưu từ trang, xem components/Offline.tsx)
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== PAGES).map((k) => caches.delete(k))))));
  self.clients.claim();
});

// Lưu JS/CSS/font mà trang cần, để trang đã lưu vẫn chạy khi mất mạng
async function cacheAssets(html) {
  const urls = [...new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || [])];
  const c = await caches.open(CACHE);
  await Promise.all(urls.map(async (u) => {
    if (await c.match(u)) return;
    try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch {}
  }));
}

// Chỉ lưu trang thật của người đã đăng nhập (bỏ qua chuyển hướng sang đăng nhập/lỗi)
async function savePage(key, res) {
  // Trang đăng nhập được lưu (khóa "/dang-nhap") để đăng nhập ngoại tuyến
  if (!res.ok || res.redirected || res.type === "opaqueredirect") return;
  if (new URL(res.url).pathname.startsWith("/dang-nhap")) key = "/dang-nhap";
  const html = await res.text();
  await (await caches.open(PAGES)).put(key, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  await cacheAssets(html);
}

const last = new Map(); // tránh tải lại cùng trang liên tục
// Lưu sẵn từng trang MỘT, cách nhau 3 giây: máy chủ hosting chỉ 1 luồng, tải dồn nhiều trang cùng lúc làm người dùng bấm phải chờ
let chain = Promise.resolve();
const warm = (urls) => (chain = chain.then(async () => {
  for (const u of urls) {
    if (Date.now() - (last.get(u) || 0) < 1800000) continue; // mỗi trang tối đa 30 phút/lần
    last.set(u, Date.now());
    try { await savePage(u, await fetch(u, { credentials: "same-origin" })); } catch {}
    await new Promise((r) => setTimeout(r, 3000));
  }
}));

self.addEventListener("message", (e) => {
  const d = e.data || {};
  if (d.type === "cache-page" && typeof d.url === "string" && d.url.startsWith("/") && !d.url.startsWith("//")) e.waitUntil(warm([d.url]));
  if (d.type === "warm") e.waitUntil(warm(WARM));
  if (d.type === "clear") { last.clear(); e.waitUntil(caches.delete(PAGES)); }
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    const key = url.pathname + url.search;
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        // Chỉ xóa khi nhận message {type:"clear"} (đăng xuất chủ động)
        last.set(key, Date.now());
        e.waitUntil(savePage(key, res.clone()));
        return res;
      } catch {
        const c = await caches.open(PAGES);
        return (await c.match(key)) || (await c.match(url.pathname)) || (await caches.match(OFFLINE));
      }
    })());
    return;
  }
  // Trang lưu từ bản cũ còn trỏ ảnh qua /_next/image: trả file gốc đã lưu sẵn (logo, biểu tượng)
  if (url.pathname === "/_next/image") {
    const src = url.searchParams.get("url") || "";
    if (src.startsWith("/") && !src.startsWith("//"))
      e.respondWith(caches.match(src).then((hit) => hit || fetch(req).catch(() => fetch(src))));
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || /\.(png|webp|svg|ico|woff2?)$/.test(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })),
    );
  }
});

// Thông báo đẩy: hiện thông báo hệ thống; bấm vào mở đúng trang (dùng cửa sổ app đang mở nếu có)
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch {}
  e.waitUntil(self.registration.showNotification(d.title || "Trí Đức", {
    body: d.body || "", icon: "/icon-192.png", badge: "/icon-192.png", data: { link: d.link || "/thong-bao" }, tag: d.link, renotify: true,
  }));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const link = (e.notification.data && e.notification.data.link) || "/thong-bao";
  const url = new URL(link.startsWith("/") ? link : "/thong-bao", self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
    const win = list.find((c) => c.url.startsWith(self.location.origin));
    return win ? win.focus().then((w) => w.navigate(url)) : self.clients.openWindow(url);
  }));
});
