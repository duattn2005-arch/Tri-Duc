import {
  LayoutDashboard, ClipboardList, QrCode, ScanLine, KeyRound,
  History, Users, CalendarDays, CalendarClock, Bell, CloudUpload, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; group: NavGroup; roles?: Role[] };
export type NavGroup = "Vận hành" | "Thiết bị & QR" | "Hệ thống";
export const navGroups: NavGroup[] = ["Vận hành", "Thiết bị & QR", "Hệ thống"];

export const navItems: NavItem[] = [
  { href: "/", label: "Tổng quan", short: "Tổng quan", icon: LayoutDashboard, group: "Vận hành" },
  { href: "/phieu", label: "Phiếu sửa chữa", short: "Phiếu", icon: ClipboardList, group: "Vận hành" },
  { href: "/lich", label: "Lịch làm việc", short: "Lịch", icon: CalendarDays, group: "Vận hành" },
  { href: "/bao-tri", label: "Bảo trì định kỳ", short: "Bảo trì", icon: CalendarClock, group: "Vận hành", roles: ["admin", "manager"] },
  { href: "/thiet-bi", label: "Thiết bị & Mã QR", short: "Thiết bị", icon: QrCode, group: "Thiết bị & QR" },
  { href: "/quet", label: "Quét QR", short: "Quét QR", icon: ScanLine, group: "Thiết bị & QR" },
  { href: "/lich-su-quet", label: "Lịch sử quét", short: "Lịch sử", icon: History, group: "Thiết bị & QR", roles: ["admin", "manager"] },
  { href: "/phan-quyen", label: "Phân quyền quét", short: "Phân quyền", icon: KeyRound, group: "Thiết bị & QR", roles: ["admin", "manager"] },
  { href: "/ky-thuat-vien", label: "Kỹ thuật viên", short: "KTV", icon: Users, group: "Hệ thống", roles: ["admin", "manager"] },
  { href: "/thong-bao", label: "Thông báo", short: "Thông báo", icon: Bell, group: "Hệ thống" },
  { href: "/dong-bo", label: "Chờ đồng bộ", short: "Đồng bộ", icon: CloudUpload, group: "Hệ thống" },
];

// Mobile bottom nav: Quét QR nằm giữa
export const bottomNav = ["/", "/phieu", "/quet", "/lich", "/thong-bao"];

// Lọc mục nav theo vai trò
export const getVisibleNav = (role?: Role) =>
  navItems.filter((n) => !n.roles || (role && n.roles.includes(role)));

// Mục phụ (không có ở thanh dưới) nằm trong menu avatar trên điện thoại
export const getVisibleSecondaryNav = (role?: Role) =>
  getVisibleNav(role).filter((n) => !bottomNav.includes(n.href));
