"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { motion } from "motion/react";
import { ChevronDown, ChevronLeft, ChevronUp, Menu, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import type { Levels } from "@/lib/records";
import { getVisibleNav, getBottomNav, navItems, navGroups, navGroupMeta, type NavGroup, type NavItem } from "@/config/nav";
import { brand } from "@/config/brand";
import { BrandLogo } from "./BrandLogo";
import { UserAvatar } from "./ui";
import { InstallApp } from "./InstallApp";
import { Toaster } from "./Toaster";
import { Offline } from "./Offline";
import { Sheet } from "./Sheet";
import { ThemeButton, ThemeToggle } from "./ThemeToggle";
import { Realtime } from "./Realtime";
import { useSyncState } from "./SyncStatus";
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
const money = (n: number) => `${Math.round(n).toLocaleString("vi-VN")} đ`;

type User = { id: string; name: string; role: string; rawRole?: Role; avatar?: string | null; levels?: Levels };
export type TopStats = { receivable: number; debtors: number };

// Trạng thái đồng bộ: [màu chấm, chữ]
function useSyncLabel() {
  const { online, bad, syncing, waiting } = useSyncState();
  if (bad) return ["bg-red", `🔴 Lỗi (${bad})`] as const;
  if (!online) return ["bg-slate-400", "⚪ Ngoại tuyến"] as const;
  if (syncing) return ["bg-amber-500", "🟡 Đang đồng bộ"] as const;
  if (waiting) return ["bg-amber-500", `🟡 ${waiting} chờ đồng bộ`] as const;
  return ["bg-green", "🟢 Đã đồng bộ"] as const;
}

type Groups = { g: NavGroup; items: NavItem[] }[];

// Danh sách nhóm mở/đóng + mục con (dùng chung cho sidebar máy tính và drawer điện thoại)
function GroupList({ groups, path, badges, onNavigate }: { groups: Groups; path: string; badges: Record<string, number>; onNavigate?: () => void }) {
  const activeGroup = groups.find(({ items }) => items.some((n) => isActive(path, n.href)))?.g ?? null;
  // Người dùng bấm mở/đóng thì giữ lựa chọn đến khi sang trang khác; chỉ 1 nhóm mở
  const [manual, setManual] = useState<{ path: string; g: string | null }>();
  const openGroup = manual?.path === path ? manual.g : activeGroup;
  return (
    <>
      {groups.map(({ g, items }) => {
        const { icon: GIcon, tone } = navGroupMeta[g];
        const open = openGroup === g;
        const groupBadge = items.reduce((s, n) => s + (badges[n.href] ?? 0), 0);
        return (
          <div key={g} className="mb-1.5">
            <button type="button" onClick={() => setManual({ path, g: open ? null : g })} aria-expanded={open}
              className={`flex w-full items-center gap-3.5 px-2.5 py-2 rounded-[14px] transition ${open || g === activeGroup ? "bg-side-on" : "hover:bg-soft"}`}>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] ${tone}`}><GIcon className="w-5 h-5" /></span>
              <span className="flex-1 text-left text-[17px] font-bold">{g}</span>
              {!open && groupBadge > 0 && <span className="min-w-6 h-6 px-1.5 rounded-xl bg-[#dbeafe] text-[#0f4c5c] text-[13px] font-bold flex items-center justify-center tabular-nums">{count(groupBadge)}</span>}
              {open ? <ChevronUp className="w-[18px] h-[18px] text-subtle" /> : <ChevronDown className="w-[18px] h-[18px] text-subtle" />}
            </button>
            {open && (
              <ul className="ml-8 mt-1 mb-2 border-l-2 border-[#cbd5e1] dark:border-line-strong space-y-0.5 animate-page-in">
                {items.map(({ href, label }) => {
                  const on = isActive(path, href);
                  const n = badges[href] ?? 0;
                  return (
                    <li key={href}>
                      <Link href={href} onClick={onNavigate} aria-current={on ? "page" : undefined}
                        className={`-ml-[2px] flex items-center gap-2.5 rounded-r-[10px] border-l-[3px] px-3.5 py-2.5 text-[17px] transition ${on ? "border-side-bar bg-side-on text-side-on-fg font-bold" : "border-transparent text-[#475569] dark:text-muted font-semibold hover:bg-[#f8fafc] dark:hover:bg-soft"}`}>
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-side-bar" : "bg-[#94a3b8]"}`} />
                        <span className="flex-1">{label}</span>
                        {n > 0 && <span className="min-w-6 h-6 px-1.5 rounded-xl bg-[#dbeafe] text-[#0f4c5c] text-[13px] font-bold flex items-center justify-center tabular-nums">{count(n)}</span>}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </>
  );
}

// Chân sidebar: avatar + chấm đồng bộ, tên, vai trò, nút giao diện tối, nút thu gọn
function SideFooter({ user, compact, onAccount, onCollapse, collapsed }: { user: User; compact?: boolean; onAccount: () => void; onCollapse?: () => void; collapsed?: boolean }) {
  const [dot, label] = useSyncLabel();
  return (
    <div className={`border-t border-line px-4 py-3 flex items-center gap-2 ${compact ? "flex-col px-2" : ""}`}>
      <button type="button" onClick={onAccount} className="flex flex-1 items-center gap-3 min-w-0 rounded-xl p-1 text-left hover:bg-soft transition" aria-label="Tài khoản" title={label}>
        <span className="relative shrink-0">
          <UserAvatar name={user.name} path={user.avatar} size={44} className="bg-teal text-white" />
          <span className={`absolute right-0 bottom-0 w-3 h-3 rounded-full border-2 border-side ${dot}`} aria-label={label} />
        </span>
        {!compact && <span className="min-w-0">
          <span className="block text-base font-bold leading-snug">{user.name}</span>
          <span className="block text-sm text-subtle">{user.role}</span>
        </span>}
      </button>
      <ThemeButton className="w-9 h-9 rounded-full hover:bg-soft" />
      {onCollapse && (
        <button type="button" onClick={onCollapse} className="inline-flex w-9 h-9 items-center justify-center rounded-full text-muted hover:text-primary hover:bg-soft transition" aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"} title={collapsed ? "Mở rộng" : "Thu gọn"}>
          {collapsed ? <PanelLeftOpen className="w-5 h-5" /> : <PanelLeftClose className="w-5 h-5" />}
        </button>
      )}
    </div>
  );
}

// Bố cục: máy tính (lg) = sidebar dọc 300px (thu gọn 76px) + topbar navy; dưới 1024px = topbar có ☰ mở drawer + thanh dưới có Quét QR
export function AppShell({ children, user, account, unread = 0, openTickets = 0, stats }: { children: React.ReactNode; user: User; account: React.ReactNode; unread?: number; openTickets?: number; stats?: TopStats | null }) {
  const path = usePathname();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [pop, setPop] = useState<{ path: string; g: NavGroup; top: number } | null>(null);
  const { waiting, bad } = useSyncState();
  const [, syncLabel] = useSyncLabel();
  const visibleNav = getVisibleNav(user.rawRole, user.levels);
  const badges: Record<string, number> = { "/phieu": openTickets, "/thong-bao": unread, "/dong-bo": waiting + bad };
  // Nhóm không còn mục nào (thiếu quyền) thì ẩn cả nhóm
  const groups: Groups = navGroups.map((g) => ({ g, items: visibleNav.filter((n) => n.group === g) })).filter((x) => x.items.length);
  const current = visibleNav.find((n) => isActive(path, n.href)) ?? navItems.find((n) => isActive(path, n.href));
  const popGroup = pop?.path === path ? pop.g : null;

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

  const statCls = "rounded-[10px] bg-white text-navy font-bold px-2.5 py-1 text-[13px] lg:px-3.5 lg:py-1.5 lg:text-sm";
  const statLbl = "block text-[11px] font-normal text-[#555]";

  return (
    <div className="min-h-dvh lg:flex">
      <aside className={`hidden lg:flex lg:flex-col ${collapsed ? "lg:w-[76px]" : "lg:w-[300px]"} shrink-0 bg-side border-r border-[#e2e8f0] dark:border-line h-dvh sticky top-0 z-30 print:hidden transition-[width] duration-300`}>
        <Link href="/" className="flex justify-center items-center py-5 border-b border-[#e2e8f0] dark:border-line" aria-label="Trang chủ" title={brand.companyName}>
          {collapsed ? <Image src="/icon-192.png" alt={brand.shortName} width={36} height={36} className="rounded-lg" /> : <BrandLogo height={32} />}
        </Link>
        <nav className={`flex-1 overflow-y-auto no-scrollbar py-3 ${collapsed ? "px-2" : "px-3.5"}`} aria-label="Điều hướng chính">
          {collapsed ? groups.map(({ g, items }) => {
            const { icon: GIcon, tone } = navGroupMeta[g];
            const on = items.some((n) => isActive(path, n.href));
            return (
              <div key={g} className="relative mb-1.5 flex justify-center">
                <button type="button" onClick={(e) => setPop(popGroup === g ? null : { path, g, top: e.currentTarget.getBoundingClientRect().top })} title={g} aria-label={g} aria-expanded={popGroup === g}
                  className={`flex h-12 w-12 items-center justify-center rounded-[14px] transition ${on || popGroup === g ? "bg-side-on" : "hover:bg-soft"}`}>
                  <span className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${tone}`}><GIcon className="w-5 h-5" /></span>
                </button>
                {popGroup === g && <>
                  <span className="fixed inset-0 z-40" onClick={() => setPop(null)} aria-hidden />
                  <div className="fixed left-[84px] z-50 w-64 max-h-[80vh] overflow-y-auto card p-2 animate-fade" style={{ top: Math.min(pop!.top, window.innerHeight - 320) }}>
                    <p className="px-2 pb-1.5 text-sm font-bold">{g}</p>
                    {items.map(({ href, label }) => {
                      const a = isActive(path, href);
                      const n = badges[href] ?? 0;
                      return (
                        <Link key={href} href={href} onClick={() => setPop(null)} aria-current={a ? "page" : undefined}
                          className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[15px] ${a ? "bg-side-on text-side-on-fg font-bold" : "text-muted font-semibold hover:bg-soft"}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${a ? "bg-side-bar" : "bg-[#94a3b8]"}`} />
                          <span className="flex-1">{label}</span>
                          {n > 0 && <span className="min-w-6 h-6 px-1.5 rounded-xl bg-[#dbeafe] text-[#0f4c5c] text-[13px] font-bold flex items-center justify-center">{count(n)}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </>}
              </div>
            );
          }) : <GroupList groups={groups} path={path} badges={badges} />}
        </nav>
        {/* Banner cài app chỉ khi màn hình đủ cao, để menu không phải cuộn */}
        <div className={`px-3 pb-2 hidden ${collapsed ? "" : "[@media(min-height:980px)]:block"}`}><InstallApp banner /></div>
        <SideFooter user={user} compact={collapsed} collapsed={collapsed} onAccount={() => setMenu(true)} onCollapse={toggleCollapsed} />
      </aside>

      <div className="flex-1 min-w-0 flex flex-col min-h-dvh">
        {/* Topbar navy: breadcrumb + tên trang, ô số liệu bên phải */}
        <header className="sticky top-0 z-20 bg-navy text-white pt-[env(safe-area-inset-top)] print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 lg:px-5 lg:py-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <button type="button" onClick={() => setDrawer(true)} className="lg:hidden w-10 h-10 -ml-1 rounded-lg flex items-center justify-center hover:bg-white/10" aria-label="Mở menu"><Menu className="w-6 h-6" /></button>
              {/* Trang con: nút quay lại (app cài ra màn hình chính iPhone không vuốt quay lại được) */}
              {current && current.href !== path && (
                <button type="button" onClick={() => (history.length > 1 ? router.back() : router.push(current.href))} className="lg:hidden w-9 h-10 rounded-lg flex items-center justify-center hover:bg-white/10" aria-label="Quay lại"><ChevronLeft className="w-6 h-6" /></button>
              )}
              <div className="min-w-0">
                {current && <p className="text-xs opacity-80">{current.group} › {current.label}</p>}
                <p className="text-base lg:text-xl font-bold leading-tight">{current?.label ?? brand.shortName}</p>
              </div>
            </div>
            {/* Điện thoại nhỏ: avatar thay ô "Đang dùng" cho đỡ chật */}
            <button type="button" onClick={() => setMenu(true)} aria-label="Tài khoản" title={syncLabel} className="sm:hidden ml-auto rounded-full ring-2 ring-white/40">
              <UserAvatar name={user.name} path={user.avatar} size={34} className="bg-teal text-white" />
            </button>
            <div className="flex flex-wrap gap-2 empty:hidden">
              {stats && <>
                <Link href="/cong-no" className={statCls}><small className={statLbl}>Tổng phải thu</small>{money(stats.receivable)}</Link>
                <Link href="/cong-no?trang_thai=con_no" className={statCls}><small className={statLbl}>Số khách còn nợ</small>{stats.debtors}</Link>
              </>}
              <button type="button" onClick={() => setMenu(true)} aria-label="Tài khoản" className={`${statCls} text-left hidden sm:block`}><small className={statLbl}>Đang dùng · {syncLabel}</small>{user.name} ({user.role})</button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-3 lg:px-4 pt-3 lg:pt-4 pb-[calc(96px+env(safe-area-inset-bottom))] has-[.fab]:pb-[calc(160px+env(safe-area-inset-bottom))] lg:pb-8 lg:has-[.fab]:pb-8">{children}</main>
        <footer className="hidden lg:block px-4 pb-6 text-xs text-subtle print:hidden">© {new Date().getFullYear()} {brand.companyName}</footer>
      </div>

      {/* Drawer (dưới 1024px): giống sidebar máy tính */}
      {drawer && (
        <div className="lg:hidden fixed inset-0 z-50 print:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/40 animate-fade" onClick={() => setDrawer(false)} />
          <div className="relative h-full w-[300px] max-w-[85vw] bg-side flex flex-col animate-drawer pt-[env(safe-area-inset-top)]">
            <div className="flex items-center justify-between py-4 pl-5 pr-2 border-b border-[#e2e8f0] dark:border-line">
              <Link href="/" onClick={() => setDrawer(false)} aria-label="Trang chủ"><BrandLogo height={32} /></Link>
              <button type="button" onClick={() => setDrawer(false)} className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-soft" aria-label="Đóng menu"><X className="w-5 h-5" /></button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3.5 py-3" aria-label="Điều hướng chính">
              <GroupList groups={groups} path={path} badges={badges} onNavigate={() => setDrawer(false)} />
            </nav>
            <div className="pb-[env(safe-area-inset-bottom)]"><SideFooter user={user} onAccount={() => { setDrawer(false); setMenu(true); }} /></div>
          </div>
        </div>
      )}

      {/* Thanh điều hướng dưới (điện thoại/tablet), Quét QR nổi to ở giữa */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/90 backdrop-blur-xl border-t border-line grid h-[calc(64px+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)] print:hidden" aria-label="Điều hướng nhanh" style={{ gridTemplateColumns: `repeat(${getBottomNav(user.rawRole).length}, minmax(0, 1fr))` }}>
        {getBottomNav(user.rawRole).map((href) => {
          const item = navItems.find((n) => n.href === href)!;
          const Icon = item.icon;
          const on = isActive(path, href);
          const n = badges[href] ?? 0;
          if (href === "/quet")
            return (
              <Link key={href} href={href} className="flex flex-col items-center -mt-6" aria-label={item.label}>
                <motion.span whileTap={{ scale: 0.88 }} className="animate-qr-ring w-[60px] h-[60px] rounded-[20px] bg-navy text-white flex items-center justify-center ring-4 ring-bg shadow-[var(--glow)]">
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

      {/* Menu tài khoản: giao diện + đổi mật khẩu + đăng xuất */}
      <Sheet open={menu} onClose={() => setMenu(false)} title="Tài khoản">
        <div className="flex items-center gap-3 mb-4">
          <UserAvatar name={user.name} path={user.avatar} size={44} className="bg-teal text-white" />
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{user.name}</p>
            <p className="text-xs text-muted">{user.role} · {syncLabel}</p>
          </div>
        </div>
        <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-2">Giao diện</p>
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
