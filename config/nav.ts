import {
  LayoutDashboard, ClipboardList, QrCode, ScanLine, KeyRound,
  History, Users, CalendarDays, CalendarClock, Bell, CloudUpload, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; roles?: Role[] };

export const navItems: NavItem[] = [
  { href: "/", label: "Tổng quan", short: "Tổng quan", icon: LayoutDashboard },
  { href: "/phieu", label: "Phiếu sửa chữa", short: "Phiếu", icon: ClipboardList },
  { href: "/thiet-bi", label: "Thiết bị & Mã QR", short: "Thiết bị", icon: QrCode },
  { href: "/quet", label: "Quét QR", short: "Quét QR", icon: ScanLine },
  { href: "/phan-quyen", label: "Phân quyền quét", short: "Phân quyền", icon: KeyRound, roles: ["admin", "manager"] },
  { href: "/lich-su-quet", label: "Lịch sử quét", short: "Lịch sử", icon: History, roles: ["admin", "manager"] },
  { href: "/ky-thuat-vien", label: "Kỹ thuật viên", short: "KTV", icon: Users, roles: ["admin", "manager"] },
  { href: "/lich", label: "Lịch làm việc", short: "Lịch", icon: CalendarDays },
  { href: "/bao-tri", label: "Bảo trì định kỳ", short: "Bảo trì", icon: CalendarClock, roles: ["admin", "manager"] },
  { href: "/thong-bao", label: "Thông báo", short: "Thông báo", icon: Bell },
  { href: "/dong-bo", label: "Chờ đồng bộ", short: "Đồng bộ", icon: CloudUpload },
];

// Mobile bottom nav: Quét QR nằm giữa
export const bottomNav = ["/", "/phieu", "/quet", "/lich", "/thong-bao"];

// Lọc mục nav theo vai trò
export const getVisibleNav = (role?: Role) =>
  navItems.filter((n) => !n.roles || (role && n.roles.includes(role)));

// Mục phụ (không có ở thanh dưới) nằm trong menu avatar trên điện thoại
export const getVisibleSecondaryNav = (role?: Role) =>
  getVisibleNav(role).filter((n) => !bottomNav.includes(n.href));

