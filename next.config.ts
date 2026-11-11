import type { NextConfig } from "next";

// Ảnh chỉ là logo/biểu tượng trong public/: dùng thẳng file gốc để service worker lưu sẵn, mất mạng vẫn hiện
// NEXT_OUTPUT=standalone (GitHub Actions deploy lên hosting AZDIGI): gói server.js + node_modules tối thiểu
const nextConfig: NextConfig = { images: { unoptimized: true }, ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}) };

export default nextConfig;
