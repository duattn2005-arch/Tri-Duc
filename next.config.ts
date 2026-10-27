import type { NextConfig } from "next";

// Ảnh chỉ là logo/biểu tượng trong public/: dùng thẳng file gốc để service worker lưu sẵn, mất mạng vẫn hiện
const nextConfig: NextConfig = { images: { unoptimized: true } };

export default nextConfig;
