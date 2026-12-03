import type { NextConfig } from "next";

// Ảnh chỉ là logo/biểu tượng trong public/: dùng thẳng file gốc để service worker lưu sẵn, mất mạng vẫn hiện
// NEXT_OUTPUT=standalone (GitHub Actions deploy lên hosting AZDIGI): gói server.js + node_modules tối thiểu
// Hosting tính mỗi luồng là 1 process (hạn mức 100): 1 CPU, không worker thread (xem CLAUDE.md "Giới hạn processes trên hosting")
const nextConfig: NextConfig = { images: { unoptimized: true }, experimental: { cpus: 1, workerThreads: false }, ...(process.env.NEXT_OUTPUT === "standalone" ? { output: "standalone" as const } : {}) };

export default nextConfig;
