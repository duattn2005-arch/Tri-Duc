import type { Metadata, Viewport } from "next";
import { brand } from "@/config/brand";
import { RegisterSW } from "@/components/RegisterSW";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: `${brand.appName} | ${brand.companyName}`,
  description: brand.appDescription,
  appleWebApp: { capable: true, title: brand.appName, statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: brand.primaryColor, viewportFit: "cover" };

// Áp chế độ sáng/tối trước khi vẽ trang để không nháy màu (localStorage "theme": light | dark | system)
const themeScript = `try{var t=localStorage.getItem("theme")||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light"}catch(e){}`;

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
