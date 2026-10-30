import {
  LayoutDashboard, ClipboardList, QrCode, ScanLine, KeyRound,
  History, Users, CalendarDays, CalendarClock, Bell, CloudUpload, BriefcaseBusiness, Building2, FileText, Package, Settings2, Target, BarChart3, MapPinned, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; group: NavGroup; roles?: Role[] };
export type NavGroup = "Vận hành" | "Thiết bị & QR" | "Kinh doanh" | "Hệ thống";
export const navGroups: NavGroup[] = ["Vận hành", "Thiết bị & QR", "Kinh doanh", "Hệ thống"];

const TECH: Role[] = ["admin", "manager", "technician"];
const SALES: Role[] = ["admin", "sales_manager", "sales"];

export const navItems: NavItem[] = [
  { href: "/", label: "Tổng quan", short: "Tổng quan", icon: LayoutDashboard, group: "Vận hành", roles: TECH },
  { href: "/phieu", label: "Phiếu sửa chữa", short: "Phiếu", icon: ClipboardList, group: "Vận hành", roles: TECH },
  { href: "/lich", label: "Lịch làm việc", short: "Lịch", icon: CalendarDays, group: "Vận hành", roles: TECH },
  { href: "/bao-tri", label: "Bảo trì định kỳ", short: "Bảo trì", icon: CalendarClock, group: "Vận hành", roles: ["admin", "manager"] },
  { href: "/thiet-bi", label: "Thiết bị & Mã QR", short: "Thiết bị", icon: QrCode, group: "Thiết bị & QR", roles: TECH },
  { href: "/quet", label: "Quét QR", short: "Quét QR", icon: ScanLine, group: "Thiết bị & QR", roles: TECH },
  { href: "/lich-su-quet", label: "Lịch sử quét", short: "Lịch sử", icon: History, group: "Thiết bị & QR", roles: ["admin", "manager"] },
  { href: "/phan-quyen", label: "Phân quyền quét", short: "Phân quyền", icon: KeyRound, group: "Thiết bị & QR", roles: ["admin", "manager"] },
  { href: "/kinh-doanh", label: "Tổng quan kinh doanh", short: "Kinh doanh", icon: BriefcaseBusiness, group: "Kinh doanh", roles: SALES },
  { href: "/di-vien", label: "Đi viện (Báo cáo)", short: "Đi viện", icon: MapPinned, group: "Kinh doanh", roles: SALES },
  { href: "/co-hoi", label: "Cơ hội kinh doanh", short: "Cơ hội", icon: Target, group: "Kinh doanh", roles: SALES },
  { href: "/bao-gia", label: "Báo giá", short: "Báo giá", icon: FileText, group: "Kinh doanh", roles: SALES },
  { href: "/khach-hang", label: "Khách hàng", short: "Khách hàng", icon: Building2, group: "Kinh doanh", roles: SALES },
  { href: "/hang-hoa", label: "Hàng hóa & dịch vụ", short: "Hàng hóa", icon: Package, group: "Kinh doanh", roles: SALES },
  { href: "/bao-cao-kinh-doanh", label: "Báo cáo kinh doanh", short: "Báo cáo", icon: BarChart3, group: "Kinh doanh", roles: SALES },
  { href: "/cai-dat-bao-gia", label: "Cài đặt báo giá", short: "Cài đặt", icon: Settings2, group: "Kinh doanh", roles: ["admin"] },
  { href: "/ky-thuat-vien", label: "Nhân viên", short: "Nhân viên", icon: Users, group: "Hệ thống", roles: ["admin", "manager"] },
  { href: "/thong-bao", label: "Thông báo", short: "Thông báo", icon: Bell, group: "Hệ thống" },
  { href: "/dong-bo", label: "Chờ đồng bộ", short: "Đồng bộ", icon: CloudUpload, group: "Hệ thống", roles: TECH },
];

// Mobile bottom nav: Quét QR nằm giữa; bộ phận kinh doanh có thanh riêng
export const bottomNav = ["/", "/phieu", "/quet", "/lich", "/thong-bao"];
const salesBottomNav = ["/kinh-doanh", "/di-vien", "/bao-gia", "/khach-hang", "/thong-bao"];
export const getBottomNav = (role?: Role) => (role === "sales" || role === "sales_manager" ? salesBottomNav : bottomNav);

// Lọc mục nav theo vai trò
export const getVisibleNav = (role?: Role) =>
  navItems.filter((n) => !n.roles || (role && n.roles.includes(role)));

// Mục phụ (không có ở thanh dưới) nằm trong menu avatar trên điện thoại
export const getVisibleSecondaryNav = (role?: Role) =>
  getVisibleNav(role).filter((n) => !getBottomNav(role).includes(n.href));
