"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronDown, ChevronLeft, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import type { Levels } from "@/lib/records";
import { getVisibleNav, getVisibleSecondaryNav, getBottomNav, navItems, navGroups, navGroupMeta, navTone } from "@/config/nav";
import { brand } from "@/config/brand";
import { BrandLogo } from "./BrandLogo";
import { UserAvatar } from "./ui";
import { InstallApp } from "./InstallApp";
import { Toaster } from "./Toaster";
import { Offline } from "./Offline";
import { Sheet } from "./Sheet";
import { DensityButton, ThemeButton, ThemeToggle } from "./ThemeToggle";
import { Realtime } from "./Realtime";
import { SyncStatus, useSyncState } from "./SyncStatus";
import { OfflineBoot } from "./OfflineBoot";
import { CommandPalette } from "./CommandPalette";
import { initNativeAppBridge } from "@/lib/native/app";
import { registerNativePush } from "@/lib/native/push";
import type { Role } from "@/lib/types";

// So theo đoạn đường dẫn: "/lich" không được khớp "/lich-su-quet"
const matches = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));
// Chỉ mục khớp dài nhất được sáng: ở /kho/phieu thì "Phiếu kho" sáng, "Bảng điều khiển kho" (/kho) không
const isActive = (path: string, href: string) => matches(path, href) && !navItems.some((n) => n.href.length > href.length && matches(path, n.href));

const count = (n: number) => (n > 99 ? "99+" : n);

type User = { id: string; name: string; role: string; rawRole?: Role; avatar?: string | null; levels?: Levels };

// Ảnh đại diện viền gradient + chấm trạng thái đồng bộ (xoay khi đang đồng bộ)
function UserBadge({ user, size = 36 }: { user: User; size?: number }) {
  const { online, bad, syncing, waiting } = useSyncState();
  const [dot, label] = bad ? ["bg-danger", `${bad} thao tác cần xử lý`] : !online ? ["bg-slate-400", "Ngoại tuyến"] : syncing ? ["", "Đang đồng bộ"] : waiting ? ["bg-amber-500", `${waiting} chờ đồng bộ`] : ["bg-emerald-500", "Đã đồng bộ"];
  return (
    <span className="relative inline-flex shrink-0 rounded-full p-[2px] bg-primary-line" title={label}>
      <span className="rounded-full ring-2 ring-surface"><UserAvatar name={user.name} path={user.avatar} size={size} className="bg-primary text-white" /></span>
      {syncing
        ? <span className="absolute -right-0.5 -bottom-0.5 w-3.5 h-3.5 rounded-full border-2 border-primary border-t-transparent bg-surface animate-spin" aria-label={label} />
        : <span className={`absolute -right-0.5 -bottom-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-surface ${dot}`} aria-label={label} />}
    </span>
  );
}

// Bố cục: điện thoại = header 56px + thanh dưới; tablet (md) = rail biểu tượng; máy tính (lg) = sidebar đầy đủ, thu gọn được
export function AppShell({ children, user, account, unread = 0, openTickets = 0 }: { children: React.ReactNode; user: User; account: React.ReactNode; unread?: number; openTickets?: number }) {
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { waiting, bad } = useSyncState();
  const visibleNav = getVisibleNav(user.rawRole, user.levels);
  const visibleSecondary = getVisibleSecondaryNav(user.rawRole, user.levels);
  const badges: Record<string, number> = { "/phieu": openTickets, "/thong-bao": unread, "/dong-bo": waiting + bad };
  // Nhóm đang mở: nhóm chứa trang hiện tại; người dùng bấm mở/đóng thì giữ lựa chọn đến khi sang trang khác
  const activeGroup = visibleNav.find((n) => isActive(path, n.href))?.group ?? null;
  const [manual, setManual] = useState<{ path: string; g: string | null }>();
  const openGroup = manual?.path === path ? manual.g : undefined;
  const setOpenGroup = (g: string | null) => setManual({ path, g });

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("sidebar") === "thu-gon"); } catch {}
    initNativeAppBridge();
    registerNativePush();
  }, []);
  const toggleCollapsed = () => {
    setCollapsed(!collapsed);
    try { localStorage.setItem("sidebar", collapsed ? "mo" : "thu-gon"); } catch {}
  };

  // Nút avatar trên header trang (Tổng quan, máy tính) mở cùng menu tài khoản
  useEffect(() => {
    const open = () => setMenu(true);
    window.addEventListener("open-account-menu", open);
    return () => window.removeEventListener("open-account-menu", open);
  }, []);

  // Sidebar đầy đủ (chỉ máy tính, chưa thu gọn); còn lại là rail chỉ icon + tooltip
  const showWide = collapsed ? "hidden" : "hidden lg:block";
  const showRail = collapsed ? "" : "lg:hidden";

  return (
    <div className="min-h-dvh md:flex">
      <aside className={`hidden md:flex md:flex-col md:w-[84px] ${collapsed ? "lg:w-[84px]" : "lg:w-64"} shrink-0 bg-surface border-r border-line h-dvh sticky top-0 z-30 print:hidden transition-[width] duration-300`}>
        <Link href="/" className={`flex justify-center items-center h-16 border-b border-line px-3 ${collapsed ? "" : "lg:h-[72px]"}`} aria-label="Trang chủ" title={brand.companyName}>
          <Image src="/icon-192.png" alt={brand.shortName} width={36} height={36} className={`rounded-lg ${showRail}`} />
          <span className={showWide}><BrandLogo height={48} /></span>
        </Link>
        <nav className={`flex-1 overflow-y-auto no-scrollbar px-3 py-2 ${collapsed ? "" : "lg:px-3"}`} aria-label="Điều hướng chính">
          {navGroups.map((g) => {
            const all = visibleNav.filter((n) => n.group === g);
            const items = all.filter((n) => !n.sub);
            if (!items.length) return null;
            const { icon: GIcon, tone } = navGroupMeta[g];
            const groupOn = all.some((n) => isActive(path, n.href));
            const open = (openGroup === undefined ? activeGroup : openGroup) === g;
            const groupBadge = items.reduce((s, n) => s + (badges[n.href] ?? 0), 0);
            return (
              <div key={g} className="mt-1 first:mt-0">
                {/* Máy tính: nhóm mở/đóng, mục con có chấm + đường kẻ dọc */}
                <div className={showWide}>
                  <button type="button" onClick={() => setOpenGroup(open ? null : g)} aria-expanded={open}
                    className={`group flex w-full items-center gap-3 h-11 px-2 rounded-xl text-[15px] font-semibold transition ${groupOn ? "bg-primary-soft text-primary-strong" : "text-fg hover:bg-soft"}`}>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition group-hover:scale-105 ${tone}`}><GIcon className="w-[18px] h-[18px]" /></span>
                    <span className="flex-1 text-left">{g}</span>
                    {!open && groupBadge > 0 && <span className="min-w-5 h-5 px-1.5 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center tabular-nums">{count(groupBadge)}</span>}
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-300 ${open ? "rotate-180 text-primary" : "text-subtle"}`} />
                  </button>
                  {open && (
                    <ul className="ml-[1.65rem] mt-0.5 mb-1 space-y-0.5 border-l-2 border-line pl-3 animate-page-in">
                      {items.map(({ href, label }) => {
                        const on = isActive(path, href);
                        const n = badges[href] ?? 0;
                        return (
                          <li key={href}>
                            <Link href={href} aria-current={on ? "page" : undefined}
                              className={`group/c -ml-[0.95rem] flex w-[calc(100%+0.95rem)] items-center gap-2.5 rounded-lg border-l-2 px-3 py-2 text-[14px] font-semibold transition ${on ? "border-primary bg-primary-soft text-primary-strong" : "border-transparent text-muted hover:bg-soft hover:text-fg"}`}>
                              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-primary" : "bg-line-strong group-hover/c:bg-primary"}`} />
                              <span className="flex-1">{label}</span>
                              {n > 0 && <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center tabular-nums ${href === "/phieu" ? "bg-primary-soft text-primary-strong" : "bg-accent text-white"}`}>{count(n)}</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
                <span className={`block mx-3 my-2 h-px bg-line first:hidden ${showRail}`} aria-hidden />
                <ul className={`space-y-0.5 ${showRail}`}>
                  {items.map(({ href, label, icon: Icon }) => {
                    const on = isActive(path, href);
                    const n = badges[href] ?? 0;
                    return (
                      <li key={href}>
                        <Link
                          href={href}
                          aria-label={label}
                          aria-current={on ? "page" : undefined}
                          className={`group relative flex items-center justify-center ${collapsed ? "" : "lg:justify-start"} gap-3 h-11 px-2 rounded-xl text-[15px] font-semibold transition active:scale-[0.97] ${on ? "text-white" : "text-fg hover:bg-soft"}`}
                        >
                          {on && <motion.span layoutId="nav-active" transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 shadow-md shadow-sky-600/25" />}
                          <span className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition ${on ? "bg-white/20 text-white ring-1 ring-white/30" : `${navTone[href] ?? "bg-soft text-muted"} group-hover:scale-105`}`}><Icon className="w-[18px] h-[18px]" /></span>
                          <span className={`relative flex-1 ${showWide}`}>{label}</span>
                          {n > 0 && <span className={`relative min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold items-center justify-center tabular-nums ${href === "/phieu" ? "bg-primary-soft text-primary-strong" : "bg-accent text-white"} ${collapsed ? "hidden" : "hidden lg:flex"}`}>{count(n)}</span>}
                          {n > 0 && <span className={`absolute top-1.5 right-1/2 translate-x-4 w-2 h-2 rounded-full ring-2 ring-surface ${href === "/phieu" ? "bg-primary" : "bg-accent"} ${showRail}`} />}
                          {/* Tooltip khi ở dạng rail */}
                          <span className={`pointer-events-none absolute left-full ml-3 z-50 whitespace-nowrap rounded-lg bg-[#0f172a] text-white text-xs font-semibold px-2.5 py-1.5 shadow-lg opacity-0 -translate-x-1 transition group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 ${showRail}`}>{label}{n > 0 && ` (${count(n)})`}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>
        {/* Banner cài app chỉ khi màn hình đủ cao, để menu không phải cuộn */}
        <div className={`px-3 pb-2 space-y-2 hidden ${collapsed ? "" : "[@media(min-width:1024px)_and_(min-height:980px)]:block"}`}><InstallApp banner /></div>
        <div className={`border-t border-line p-2.5 flex flex-col items-center gap-2 ${collapsed ? "" : "lg:flex-row lg:gap-1"}`}>
          <button type="button" onClick={() => setMenu(true)} className={`flex items-center gap-2.5 rounded-2xl p-1.5 hover:bg-soft transition text-left min-w-0 ${collapsed ? "" : "lg:flex-1"}`} aria-label="Tài khoản">
            <UserBadge user={user} size={34} />
            <span className={`min-w-0 ${showWide}`}>
              <span className="block text-sm font-semibold leading-snug">{user.name}</span>
              <span className="block text-xs text-muted">{user.role}</span>
            </span>
          </button>
          <ThemeButton className="w-9 h-9 hover:bg-soft" />
          <DensityButton className="hidden lg:inline-flex w-9 h-9 hover:bg-soft" />
          <button type="button" onClick={toggleCollapsed} className="hidden lg:inline-flex w-9 h-9 items-center justify-center rounded-2xl text-muted hover:text-primary hover:bg-soft transition" aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"} title={collapsed ? "Mở rộng" : "Thu gọn"}>
            {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
          </button>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-dvh">
        {/* Header điện thoại 56px: logo trái, đồng bộ + theme + avatar phải */}
        <header className="md:hidden sticky top-0 z-30 h-14 pt-[env(safe-area-inset-top)] box-content bg-surface border-b border-line flex items-center justify-between px-4 print:hidden">
          {/* Trang con: nút quay lại (app cài ra màn hình chính iPhone không vuốt quay lại được) */}
          {visibleNav.some((n) => n.href === path) ? <Link href="/" aria-label="Trang chủ" title={brand.companyName}><BrandLogo height={30} /></Link> : (
            <div className="flex items-center gap-1 -ml-2">
              <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push(`/${path.split("/")[1]}`))} className="w-10 h-10 rounded-xl flex items-center justify-center text-fg active:bg-soft" aria-label="Quay lại"><ChevronLeft className="w-6 h-6" /></button>
              <Link href="/" aria-label="Trang chủ" title={brand.companyName}><BrandLogo height={26} /></Link>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <SyncStatus />
            <ThemeButton className="w-9 h-9" />
            <button type="button" onClick={() => setMenu(true)} className="active:scale-90 transition rounded-full" aria-label="Tài khoản và menu">
              <UserBadge user={user} size={30} />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 md:px-6 lg:px-8 pt-4 md:pt-6 pb-[calc(96px+env(safe-area-inset-bottom))] has-[.fab]:pb-[calc(160px+env(safe-area-inset-bottom))] md:pb-8 md:has-[.fab]:pb-24 lg:has-[.fab]:pb-8">{children}</main>
        <footer className="hidden lg:block px-8 pb-6 text-xs text-subtle print:hidden">© {new Date().getFullYear()} {brand.companyName}</footer>
      </div>

      {/* Thanh điều hướng dưới (điện thoại), Quét QR nổi to ở giữa */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line grid h-[calc(64px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] print:hidden" aria-label="Điều hướng nhanh" style={{ gridTemplateColumns: `repeat(${getBottomNav(user.rawRole).length}, minmax(0, 1fr))` }}>
        {getBottomNav(user.rawRole).map((href) => {
          const item = navItems.find((n) => n.href === href)!;
          const Icon = item.icon;
          const on = isActive(path, href);
          const n = badges[href] ?? 0;
          if (href === "/quet")
            return (
              <Link key={href} href={href} className="flex flex-col items-center -mt-6" aria-label={item.label}>
                <motion.span whileTap={{ scale: 0.88 }} className="animate-qr-ring w-[60px] h-[60px] rounded-[20px] bg-grad text-white flex items-center justify-center ring-4 ring-bg shadow-[var(--glow)]">
                  <Icon className="w-7 h-7" />
                </motion.span>
                <span className={`text-xs leading-tight text-center font-semibold mt-1 ${on ? "text-primary" : "text-fg"}`}>{item.short}</span>
              </Link>
            );
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={`relative flex flex-col items-center justify-center gap-0.5 px-0.5 text-xs leading-tight text-center font-medium ${on ? "text-primary font-semibold" : "text-muted"}`}>
              <motion.span whileTap={{ scale: 0.85 }} className="relative px-4 py-1 rounded-full">
                {on && <motion.span layoutId="bottom-active" transition={{ type: "spring", stiffness: 420, damping: 36 }} className="absolute inset-0 rounded-full bg-primary-soft" />}
                <Icon className="relative w-5 h-5" />
                {n > 0 && <span className={`absolute -top-1 right-1 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-surface tabular-nums ${href === "/phieu" ? "bg-primary text-white" : "bg-accent text-white"}`}>{count(n)}</span>}
              </motion.span>
              {item.short}
            </Link>
          );
        })}
      </nav>

      {/* Menu avatar: mục phụ + giao diện + tài khoản */}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Tài khoản">
        <div className="flex items-center gap-3 mb-4">
          <UserBadge user={user} size={44} />
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{user.name}</p>
            <p className="text-xs text-muted">{user.role}</p>
          </div>
        </div>
        <nav className="grid grid-cols-2 gap-2 md:hidden" aria-label="Mục khác">
          {visibleSecondary.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={() => setMenu(false)} className={`relative flex items-center gap-2.5 p-3 rounded-xl border text-sm font-medium active:scale-95 transition ${isActive(path, href) ? "border-primary bg-primary-soft text-primary-strong" : "border-line text-fg"}`}>
              <span className={`flex w-8 h-8 shrink-0 items-center justify-center rounded-lg ${navTone[href] ?? "bg-soft text-muted"}`}><Icon className="w-[18px] h-[18px]" /></span>{label}
              {(badges[href] ?? 0) > 0 && <span className="ml-auto min-w-5 h-5 px-1.5 rounded-full bg-accent text-white text-[11px] font-bold flex items-center justify-center">{count(badges[href])}</span>}
            </Link>
          ))}
        </nav>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide mt-5 mb-2">Giao diện</p>
        <ThemeToggle />
        <div className="mt-4 space-y-2">
          <InstallApp />
          {account}
        </div>
      </Sheet>
      <Toaster />
      <CommandPalette items={visibleNav} />
      <Realtime userId={user.id} />
      <OfflineBoot />
      <Suspense><Offline /></Suspense>
    </div>
  );
}
