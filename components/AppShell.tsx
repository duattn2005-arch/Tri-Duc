"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { navItems, bottomNav } from "@/config/nav";
import { brand } from "@/config/brand";
import { BrandLogo } from "./BrandLogo";
import { InstallApp } from "./InstallApp";
import { Toaster } from "./Toaster";

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

const Badge = ({ n }: { n: number }) =>
  n > 0 ? <span className="ml-auto min-w-5 h-5 px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">{n > 99 ? "99+" : n}</span> : null;

const SidebarBrand = () => (
  <Link href="/" className="flex justify-center px-4 py-3 border-b border-[#e2e8f0]" aria-label="Trang chủ">
    <BrandLogo height={56} />
  </Link>
);

export function AppShell({ children, userSlot, unread = 0 }: { children: React.ReactNode; userSlot?: React.ReactNode; unread?: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Điều hướng chính">
      {navItems.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={() => setOpen(false)}
          className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition duration-200 ${
            isActive(path, href)
              ? "bg-gradient-to-r from-[#ddfbff] to-[#ddfbff]/30 text-[#00626a] font-semibold before:absolute before:left-0 before:top-2 before:bottom-2 before:w-1 before:rounded-r-full before:bg-[#0e7c86]"
              : "text-[#505f76] hover:bg-[#f1f5f9] hover:text-[#191c1e] hover:translate-x-0.5"
          }`}
        >
          <Icon className={`w-4.5 h-4.5 transition-transform duration-200 group-hover:scale-110 ${isActive(path, href) ? "text-[#0e7c86]" : ""}`} />
          {label}
          {href === "/thong-bao" && <Badge n={unread} />}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Sidebar desktop */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white/80 backdrop-blur-xl border-r border-[#e2e8f0]/80 h-screen sticky top-0 print:hidden">
        <SidebarBrand />
        {nav}
        <div className="px-3 pb-2"><InstallApp /></div>
        {userSlot && <div className="border-t border-[#f1f5f9] p-3">{userSlot}</div>}
      </aside>

      {/* Header mobile */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/80 backdrop-blur-xl border-b border-[#e2e8f0]/70 px-4 py-2.5 flex items-center justify-between gap-2 print:hidden">
        <Link href="/" aria-label="Trang chủ"><BrandLogo height={32} /></Link>
        <button type="button" onClick={() => setOpen(true)} className="p-2 rounded-xl text-[#505f76] hover:bg-[#f1f5f9] active:scale-90 transition" aria-label="Mở menu">
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Drawer mobile */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="animate-fade absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <aside className="animate-drawer relative w-72 max-w-[85%] bg-white h-full flex flex-col shadow-2xl rounded-r-3xl">
            <div className="px-4 py-3 border-b border-[#e2e8f0] flex items-center justify-between gap-2">
              <BrandLogo height={32} />
              <button type="button" onClick={() => setOpen(false)} className="p-2 rounded-lg text-[#505f76]" aria-label="Đóng menu">
                <X className="w-5 h-5" />
              </button>
            </div>
            {nav}
            <div className="px-3 pb-2"><InstallApp /></div>
        {userSlot && <div className="border-t border-[#f1f5f9] p-3">{userSlot}</div>}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col min-h-screen lg:min-h-0">
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5">{children}</main>
        <Toaster />
        <footer className="px-4 sm:px-6 lg:px-8 pt-2 pb-28 lg:pb-6 text-[11px] text-[#94a3b8] print:hidden">
          © {new Date().getFullYear()} {brand.companyName}
        </footer>
      </div>

      {/* Bottom nav mobile, Quét QR ở giữa */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/85 backdrop-blur-xl border-t border-[#e2e8f0]/70 shadow-[0_-4px_20px_-8px_rgba(15,23,42,0.12)] grid grid-cols-5 pb-[env(safe-area-inset-bottom)] print:hidden" aria-label="Điều hướng nhanh">
        {bottomNav.map((href) => {
          const item = navItems.find((n) => n.href === href)!;
          const Icon = item.icon;
          if (href === "/quet")
            return (
              <Link key={href} href={href} className="flex flex-col items-center -mt-6 active:scale-90 transition-transform" aria-label={item.label}>
                <span className="animate-qr-ring w-14 h-14 rounded-full bg-gradient-to-br from-[#18a6b2] to-[#00626a] text-white flex items-center justify-center ring-4 ring-white">
                  <Icon className="w-6 h-6" />
                </span>
                <span className="text-[10px] font-semibold text-[#0e7c86] mt-0.5">{item.short}</span>
              </Link>
            );
          return (
            <Link key={href} href={href} className={`relative flex flex-col items-center justify-center py-2 text-[10px] font-medium transition active:scale-90 ${isActive(path, href) ? "text-[#0e7c86] font-semibold" : "text-[#64748b]"}`}>
              {href === "/thong-bao" && unread > 0 && <span className="absolute top-1.5 left-1/2 ml-1.5 w-2 h-2 rounded-full bg-rose-600" />}
              <span className={`mb-0.5 px-3.5 py-0.5 rounded-full transition-colors duration-300 ${isActive(path, href) ? "bg-[#ddfbff]" : ""}`}><Icon className="w-5 h-5" /></span>
              {item.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
