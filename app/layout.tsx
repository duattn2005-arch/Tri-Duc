import type { Metadata, Viewport } from "next";
import { brand } from "@/config/brand";
import { RegisterSW } from "@/components/RegisterSW";
import { Providers } from "@/components/Providers";
import "./globals.css";

// Màn hình chờ khi mở app từ màn hình chính iPhone (ảnh tạo sẵn trong public/splash theo từng đời máy)
const splash = ([[375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [440, 956, 3]] as const).map(([w, h, d]) => ({
  url: `/splash/${w * d}x${h * d}.png`,
  media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${d}) and (orientation: portrait)`,
}));

export const metadata: Metadata = {
  title: `${brand.appName} | ${brand.companyName}`,
  description: brand.appDescription,
  appleWebApp: { capable: true, title: brand.appName, statusBarStyle: "default", startupImage: splash },
};

// Thanh trạng thái trắng liền với header trắng (giống app thật)
export const viewport: Viewport = { themeColor: "#ffffff", viewportFit: "cover" };

// Áp chế độ sáng/tối trước khi vẽ trang để không nháy màu (localStorage "theme": light | dark | system) + chế độ Gọn mặc định ("density" = airy là Thoáng)
const themeScript = `try{var t=localStorage.getItem("theme")||"light";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";if(localStorage.getItem("density")!=="airy")document.documentElement.dataset.density="compact"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased min-h-screen">
        <div className="app-bg" aria-hidden><i /><i /><i /></div>
        <Providers>{children}</Providers>
        <RegisterSW />
      </body>
    </html>
  );
}
