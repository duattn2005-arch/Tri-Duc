import {
  LayoutDashboard, ClipboardList, QrCode, ScanLine, KeyRound,
  History, Users, CalendarDays, CalendarClock, Bell, CloudUpload, BriefcaseBusiness, Building2, FileText, Package, Settings2, Target, BarChart3, MapPinned, Warehouse, Boxes, FilePlus2, Files, ShoppingCart, Truck, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; group: NavGroup; roles?: Role[] };
export type NavGroup = "Vận hành" | "Thiết bị & QR" | "Kinh doanh" | "Kho" | "Hệ thống";
export const navGroups: NavGroup[] = ["Vận hành", "Thiết bị & QR", "Kinh doanh", "Kho", "Hệ thống"];

const TECH: Role[] = ["admin", "manager", "technician"];
const SALES: Role[] = ["admin", "sales_manager", "sales"];
const STOCK: Role[] = ["admin", "manager", "warehouse"];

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
  { href: "/hang-hoa", label: "Hàng hóa & dịch vụ", short: "Hàng hóa", icon: Package, group: "Kinh doanh", roles: [...SALES, "warehouse"] },
  { href: "/bao-cao-kinh-doanh", label: "Báo cáo kinh doanh", short: "Báo cáo", icon: BarChart3, group: "Kinh doanh", roles: SALES },
  { href: "/cai-dat-bao-gia", label: "Cài đặt báo giá", short: "Cài đặt", icon: Settings2, group: "Kinh doanh", roles: ["admin"] },
  { href: "/kho", label: "Bảng điều khiển kho", short: "Kho", icon: Warehouse, group: "Kho", roles: STOCK },
  { href: "/kho/ton-kho", label: "Tồn kho", short: "Tồn kho", icon: Boxes, group: "Kho", roles: STOCK },
  { href: "/kho/lap-phieu", label: "Lập phiếu nhập/xuất", short: "Lập phiếu", icon: FilePlus2, group: "Kho", roles: STOCK },
  { href: "/kho/phieu", label: "Phiếu kho", short: "Phiếu kho", icon: Files, group: "Kho", roles: STOCK },
  { href: "/kho/dat-hang", label: "Cảnh báo & đặt hàng", short: "Đặt hàng", icon: ShoppingCart, group: "Kho", roles: STOCK },
  { href: "/kho/nha-cung-cap", label: "Nhà cung cấp", short: "NCC", icon: Truck, group: "Kho", roles: STOCK },
  { href: "/ky-thuat-vien", label: "Nhân viên", short: "Nhân viên", icon: Users, group: "Hệ thống", roles: ["admin", "manager"] },
  { href: "/thong-bao", label: "Thông báo", short: "Thông báo", icon: Bell, group: "Hệ thống" },
  { href: "/dong-bo", label: "Chờ đồng bộ", short: "Đồng bộ", icon: CloudUpload, group: "Hệ thống", roles: TECH },
];

// Màu ô icon từng mục menu (giống MedEQ); mục không có trong bảng dùng màu xám
const T = {
  sky: "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
  indigo: "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
  violet: "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  teal: "bg-teal-100 text-teal-600 dark:bg-teal-500/15 dark:text-teal-300",
  amber: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300",
  emerald: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  orange: "bg-orange-100 text-orange-600 dark:bg-orange-500/15 dark:text-orange-300",
  pink: "bg-pink-100 text-pink-600 dark:bg-pink-500/15 dark:text-pink-300",
  cyan: "bg-cyan-100 text-cyan-600 dark:bg-cyan-500/15 dark:text-cyan-300",
  slate: "bg-slate-200/70 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300",
};
export const navTone: Record<string, string> = {
  "/": T.sky, "/phieu": T.rose, "/lich": T.violet, "/bao-tri": T.amber,
  "/thiet-bi": T.sky, "/quet": T.teal, "/lich-su-quet": T.indigo, "/phan-quyen": T.amber,
  "/kinh-doanh": T.indigo, "/di-vien": T.emerald, "/co-hoi": T.pink, "/bao-gia": T.cyan, "/khach-hang": T.violet,
  "/hang-hoa": T.orange, "/bao-cao-kinh-doanh": T.indigo, "/cai-dat-bao-gia": T.slate,
  "/kho": T.orange, "/kho/ton-kho": T.teal, "/kho/lap-phieu": T.sky, "/kho/phieu": T.cyan, "/kho/dat-hang": T.rose, "/kho/nha-cung-cap": T.emerald,
  "/ky-thuat-vien": T.violet, "/thong-bao": T.amber, "/dong-bo": T.slate,
};

// Icon + màu cho nhóm menu dạng mở/đóng (giống mục "Mua sắm" của MedEQ)
export const navGroupMeta: Record<NavGroup, { icon: LucideIcon; tone: string }> = {
  "Vận hành": { icon: ClipboardList, tone: T.rose },
  "Thiết bị & QR": { icon: QrCode, tone: T.teal },
  "Kinh doanh": { icon: BriefcaseBusiness, tone: T.indigo },
  "Kho": { icon: Warehouse, tone: T.orange },
  "Hệ thống": { icon: Settings2, tone: T.slate },
};

// Mobile bottom nav: Quét QR nằm giữa; bộ phận kinh doanh có thanh riêng
export const bottomNav = ["/", "/phieu", "/quet", "/lich", "/thong-bao"];
const salesBottomNav = ["/kinh-doanh", "/di-vien", "/bao-gia", "/khach-hang", "/thong-bao"];
const stockBottomNav = ["/kho", "/kho/ton-kho", "/kho/lap-phieu", "/kho/dat-hang", "/thong-bao"];
export const getBottomNav = (role?: Role) => (role === "sales" || role === "sales_manager" ? salesBottomNav : role === "warehouse" ? stockBottomNav : bottomNav);

// Lọc mục nav theo vai trò
export const getVisibleNav = (role?: Role) =>
  navItems.filter((n) => !n.roles || (role && n.roles.includes(role)));

// Mục phụ (không có ở thanh dưới) nằm trong menu avatar trên điện thoại
export const getVisibleSecondaryNav = (role?: Role) =>
  getVisibleNav(role).filter((n) => !getBottomNav(role).includes(n.href));
