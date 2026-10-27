"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { motion } from "motion/react";
import { getVisibleNav, getVisibleSecondaryNav, bottomNav, navItems } from "@/config/nav";
import { brand } from "@/config/brand";
import { BrandLogo } from "./BrandLogo";
import { UserAvatar } from "./ui";
import { InstallApp } from "./InstallApp";
import { Toaster } from "./Toaster";
import { Offline } from "./Offline";
import { Sheet } from "./Sheet";
import { ThemeToggle } from "./ThemeToggle";
import { Realtime } from "./Realtime";
import { SyncStatus } from "./SyncStatus";
import { OfflineBoot } from "./OfflineBoot";
import type { Role } from "@/lib/types";

// So theo đoạn đường dẫn: "/lich" không được khớp "/lich-su-quet"
const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

const Badge = ({ n, dot = false }: { n: number; dot?: boolean }) =>
  n <= 0 ? null : dot
    ? <span className="absolute top-1 right-1/2 translate-x-4 w-2.5 h-2.5 rounded-full bg-danger ring-2 ring-surface" />
    : <span className="ml-auto min-w-5 h-5 px-1 rounded-full bg-danger text-white text-xs font-bold flex items-center justify-center">{n > 99 ? "99+" : n}</span>;

type User = { id: string; name: string; role: string; rawRole?: Role; avatar?: string | null };

const Avatar = ({ name, avatar, size = 36 }: { name: string; avatar?: string | null; size?: number }) => <UserAvatar name={name} path={avatar} size={size} className="bg-primary text-white" />;

// Bố cục: điện thoại = header 56px + thanh dưới; tablet (md) = rail biểu tượng; máy tính (lg) = sidebar đầy đủ
export function AppShell({ children, user, account, unread = 0 }: { children: React.ReactNode; user: User; account: React.ReactNode; unread?: number }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const visibleNav = getVisibleNav(user.rawRole);
  const visibleSecondary = getVisibleSecondaryNav(user.rawRole);

  // Nút avatar trên header trang (Tổng quan, máy tính) mở cùng menu tài khoản
  useEffect(() => {
    const open = () => setMenu(true);
    window.addEventListener("open-account-menu", open);
    return () => window.removeEventListener("open-account-menu", open);
  }, []);

  return (
    <div className="min-h-dvh md:flex">
      {/* Rail (tablet) / sidebar (máy tính) */}
      <aside className="hidden md:flex md:flex-col md:w-[84px] lg:w-64 shrink-0 glass border-r border-line h-dvh sticky top-0 print:hidden">
        <Link href="/" className="flex justify-center items-center h-16 lg:h-20 border-b border-line px-3" aria-label="Trang chủ" title={brand.companyName}>
          <Image src="/icon-192.png" alt={brand.shortName} width={36} height={36} className="lg:hidden rounded-lg" />
          <span className="hidden lg:block"><BrandLogo height={52} /></span>
        </Link>
        <nav className="flex-1 overflow-y-auto px-2 lg:px-3 py-3 space-y-1" aria-label="Điều hướng chính">
          {visibleNav.map(({ href, label, short, icon: Icon }) => {
            const on = isActive(path, href);
            return (
              <Link
                key={href}
                href={href}
                title={label}
                className={`relative flex flex-col lg:flex-row items-center gap-1 lg:gap-3 px-1 lg:px-3 py-2 lg:py-2.5 rounded-xl text-xs lg:text-sm font-medium transition active:scale-95 ${on ? "text-primary-strong font-semibold" : "text-muted hover:bg-soft hover:text-fg"}`}
              >
                {on && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-primary-soft border border-primary-line/70" />}
                <Icon className={`relative w-5 h-5 ${on ? "text-primary" : ""}`} />
                <span className="relative lg:hidden text-center leading-tight">{short}</span>
                <span className="relative hidden lg:inline">{label}</span>
                {href === "/thong-bao" && <span className="relative hidden lg:contents"><Badge n={unread} /></span>}
                {href === "/thong-bao" && <span className="lg:hidden"><Badge n={unread} dot /></span>}
              </Link>
            );
          })}
        </nav>
        <div className="hidden lg:block px-3 pb-2 space-y-2"><SyncStatus /><InstallApp /></div>
        <button type="button" onClick={() => setMenu(true)} className="flex items-center justify-center lg:justify-start gap-2.5 border-t border-line p-3 hover:bg-soft transition text-left" aria-label="Tài khoản">
          <Avatar name={user.name} avatar={user.avatar} />
          <span className="hidden lg:block min-w-0">
            <span className="block text-sm font-semibold leading-snug">{user.name}</span>
            <span className="block text-xs text-muted">{user.role}</span>
          </span>
        </button>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-dvh">
        {/* Header điện thoại 56px: logo trái, avatar phải */}
        <header className="md:hidden sticky top-0 z-30 h-14 pt-[env(safe-area-inset-top)] box-content bg-surface/85 backdrop-blur-xl border-b border-line flex items-center justify-between px-4 print:hidden">
          <Link href="/" aria-label="Trang chủ" title={brand.companyName}><BrandLogo height={30} /></Link>
          <div className="flex items-center gap-2">
            <SyncStatus />
            <button type="button" onClick={() => setMenu(true)} className="active:scale-90 transition rounded-full" aria-label="Tài khoản và menu">
              <Avatar name={user.name} avatar={user.avatar} size={34} />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 md:px-6 lg:px-8 pt-4 md:pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] has-[.fab]:pb-[calc(160px+env(safe-area-inset-bottom))] md:pb-8 md:has-[.fab]:pb-24 lg:has-[.fab]:pb-8">{children}</main>
        <footer className="hidden lg:block px-8 pb-6 text-xs text-subtle print:hidden">© {new Date().getFullYear()} {brand.companyName}</footer>
      </div>

      {/* Thanh điều hướng dưới (điện thoại), Quét QR ở giữa */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-line grid grid-cols-5 h-[calc(64px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] print:hidden" aria-label="Điều hướng nhanh">
        {bottomNav.map((href) => {
          const item = navItems.find((n) => n.href === href)!;
          const Icon = item.icon;
          const on = isActive(path, href);
          if (href === "/quet")
            return (
              <Link key={href} href={href} className="flex flex-col items-center -mt-5" aria-label={item.label}>
                <motion.span whileTap={{ scale: 0.88 }} className="animate-qr-ring w-14 h-14 rounded-2xl bg-primary text-white flex items-center justify-center ring-4 ring-bg">
                  <Icon className="w-6 h-6" />
                </motion.span>
                <span className="text-xs leading-tight text-center font-semibold text-primary mt-0.5">{item.short}</span>
              </Link>
            );
          return (
            <Link key={href} href={href} className={`relative flex flex-col items-center justify-center gap-0.5 px-0.5 text-xs leading-tight text-center font-medium ${on ? "text-primary font-semibold" : "text-muted"}`}>
              <motion.span whileTap={{ scale: 0.85 }} className="relative px-4 py-1 rounded-full">
                {on && <motion.span layoutId="bottom-active" className="absolute inset-0 rounded-full bg-primary-soft" />}
                <Icon className="relative w-5 h-5" />
              </motion.span>
              {item.short}
              {href === "/thong-bao" && <Badge n={unread} dot />}
            </Link>
          );
        })}
      </nav>

      {/* Menu avatar: mục phụ + giao diện + tài khoản */}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Tài khoản">
        <div className="flex items-center gap-3 mb-4">
          <Avatar name={user.name} avatar={user.avatar} size={44} />
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{user.name}</p>
            <p className="text-xs text-muted">{user.role}</p>
          </div>
        </div>
        <nav className="grid grid-cols-2 gap-2 md:hidden" aria-label="Mục khác">
          {visibleSecondary.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setMenu(false)} className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm font-medium active:scale-95 transition ${isActive(path, href) ? "border-primary bg-primary-soft text-primary-strong" : "border-line text-fg"}`}>
              <Icon className="w-5 h-5 text-primary shrink-0" />{label}
            </Link>
          ))}
        </nav>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide mt-5 mb-2">Giao diện</p>
        <ThemeToggle />
        <div className="mt-4 space-y-2">
          <div className="lg:hidden"><InstallApp /></div>
          {account}
        </div>
      </Sheet>
      <Toaster />
      <Realtime userId={user.id} />
      <OfflineBoot />
      <Suspense><Offline /></Suspense>
    </div>
  );
}
