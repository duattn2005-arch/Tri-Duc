import {
  LayoutDashboard, ClipboardList, QrCode, ScanLine, KeyRound,
  History, Users, CalendarClock, Bell, CloudUpload, BriefcaseBusiness, Building2, FileText, Package, Settings2, Target, BarChart3, MapPinned, Warehouse, Boxes, FilePlus2, Files, ShoppingCart, Truck, Landmark, Wallet, Receipt, HandCoins, BookOpen, Ship, CalendarRange, PackagePlus, Send, Bus, ChartColumn, Wrench, Route, FolderKanban, Tag, Gift, ShieldCheck, ScrollText, DatabaseBackup, FolderOpen, FileSpreadsheet, HardDrive, FileClock, FileSignature, FilePen, FileArchive, FileSearch, type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/types";
import type { Levels, ModKey } from "@/lib/records";

export type NavItem = { href: string; label: string; short: string; icon: LucideIcon; group: NavGroup; roles?: Role[]; mod?: ModKey; sub?: true }; // sub: ẩn khỏi menu, mở từ nút trong trang / Ctrl K
export type NavGroup = "Vận hành" | "Thiết bị & QR" | "Kinh doanh" | "Kho" | "Tài chính" | "XNK" | "Giao hàng" | "Hồ sơ" | "Hệ thống";
export const navGroups: NavGroup[] = ["Vận hành", "Thiết bị & QR", "Kinh doanh", "Kho", "Tài chính", "XNK", "Giao hàng", "Hồ sơ", "Hệ thống"];

const TECH: Role[] = ["admin", "manager", "technician"];
const SALES: Role[] = ["admin", "sales_manager", "sales"];
// Quản lý kỹ thuật vẫn có quyền kho (lập phiếu xuất từ Đề nghị kỹ thuật) nhưng menu Kho chỉ cho thủ kho
const STOCK: Role[] = ["admin", "warehouse"];

export const navItems: NavItem[] = [
  { href: "/", label: "Tổng quan", short: "Tổng quan", icon: LayoutDashboard, group: "Vận hành", roles: TECH },
  { href: "/phieu", label: "Phiếu sửa chữa", short: "Phiếu", icon: ClipboardList, group: "Vận hành", roles: TECH },
  { href: "/bao-tri", label: "Bảo trì định kỳ", short: "Bảo trì", icon: CalendarClock, group: "Vận hành", roles: ["admin", "manager"] },
  { href: "/de-nghi-ky-thuat", label: "Đề nghị kỹ thuật", short: "Đề nghị", icon: Wrench, group: "Vận hành", mod: "ky_thuat" },
  { href: "/bao-cao-ky-thuat", label: "Báo cáo kỹ thuật", short: "Báo cáo KT", icon: ChartColumn, group: "Vận hành", roles: ["admin", "manager"] },
  { href: "/thiet-bi", label: "Thiết bị & Mã QR", short: "Thiết bị", icon: QrCode, group: "Thiết bị & QR", roles: TECH },
  { href: "/quet", label: "Quét QR", short: "Quét QR", icon: ScanLine, group: "Thiết bị & QR", roles: TECH },
  { href: "/lich-su-quet", label: "Lịch sử quét", short: "Lịch sử", icon: History, group: "Thiết bị & QR", roles: ["admin", "manager"] },
  { href: "/phan-quyen", label: "Phân quyền quét", short: "Phân quyền", icon: KeyRound, group: "Thiết bị & QR", roles: ["admin", "manager"] },
  { href: "/kinh-doanh", label: "Tổng quan kinh doanh", short: "Kinh doanh", icon: BriefcaseBusiness, group: "Kinh doanh", roles: SALES },
  { href: "/di-vien", label: "Đi viện (Báo cáo)", short: "Đi viện", icon: MapPinned, group: "Kinh doanh", roles: SALES },
  { href: "/co-hoi", label: "Cơ hội kinh doanh", short: "Cơ hội", icon: Target, group: "Kinh doanh", roles: SALES },
  { href: "/bao-gia", label: "Báo giá", short: "Báo giá", icon: FileText, group: "Kinh doanh", roles: SALES },
  { href: "/ke-hoach-cong-tac", label: "Kế hoạch công tác", short: "Kế hoạch", icon: Route, group: "Kinh doanh", mod: "kinh_doanh", sub: true },
  { href: "/du-an", label: "Dự án", short: "Dự án", icon: FolderKanban, group: "Kinh doanh", mod: "kinh_doanh", sub: true },
  { href: "/khach-hang", label: "Khách hàng", short: "Khách hàng", icon: Building2, group: "Kinh doanh", roles: SALES },
  { href: "/hang-hoa", label: "Hàng hóa & dịch vụ", short: "Hàng hóa", icon: Package, group: "Kinh doanh", roles: SALES },
  { href: "/bang-gia", label: "Bảng giá & thưởng", short: "Bảng giá", icon: Tag, group: "Kinh doanh", mod: "kinh_doanh" },
  { href: "/bang-thuong", label: "Bảng thưởng tháng", short: "Thưởng", icon: Gift, group: "Kinh doanh", mod: "kinh_doanh", sub: true },
  { href: "/bao-cao-kinh-doanh", label: "Báo cáo kinh doanh", short: "Báo cáo", icon: BarChart3, group: "Kinh doanh", roles: SALES, sub: true },
  { href: "/cai-dat-bao-gia", label: "Cài đặt báo giá", short: "Cài đặt", icon: Settings2, group: "Kinh doanh", roles: ["admin"], sub: true },
  { href: "/kho", label: "Bảng điều khiển kho", short: "Kho", icon: Warehouse, group: "Kho", roles: STOCK },
  { href: "/kho/ton-kho", label: "Tồn kho", short: "Tồn kho", icon: Boxes, group: "Kho", roles: STOCK },
  { href: "/kho/lap-phieu", label: "Lập phiếu nhập/xuất", short: "Lập phiếu", icon: FilePlus2, group: "Kho", roles: STOCK },
  { href: "/kho/phieu", label: "Phiếu kho", short: "Phiếu kho", icon: Files, group: "Kho", roles: STOCK },
  { href: "/kho/dat-hang", label: "Cảnh báo & đặt hàng", short: "Đặt hàng", icon: ShoppingCart, group: "Kho", roles: STOCK },
  // Thủ kho sửa danh mục hàng (định mức, lô/serial) nhưng không thuộc bộ phận kinh doanh -> hiện trong nhóm Kho
  { href: "/hang-hoa", label: "Hàng hóa & dịch vụ", short: "Hàng hóa", icon: Package, group: "Kho", roles: ["warehouse"] },
  { href: "/kho/nha-cung-cap", label: "Nhà cung cấp", short: "NCC", icon: Truck, group: "Kho", roles: STOCK },
  { href: "/cong-no", label: "Công nợ & đối chiếu", short: "Công nợ", icon: HandCoins, group: "Tài chính", mod: "cong_no" },
  { href: "/ke-toan", label: "Tổng quan kế toán", short: "Kế toán", icon: Landmark, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/phai-thu", label: "Hóa đơn phải thu", short: "Phải thu", icon: Receipt, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/phai-tra", label: "Hóa đơn phải trả", short: "Phải trả", icon: Receipt, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/thu-chi", label: "Phiếu thu / chi", short: "Thu chi", icon: Wallet, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/so-quy", label: "Sổ quỹ", short: "Sổ quỹ", icon: BookOpen, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/de-nghi", label: "Đề nghị chuyển khoản", short: "Đề nghị CK", icon: Send, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/khoan-vay", label: "Khoản vay", short: "Khoản vay", icon: Landmark, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/han-muc", label: "Hạn mức ngân hàng", short: "Hạn mức", icon: Landmark, group: "Tài chính", mod: "ke_toan" },
  { href: "/ke-toan/so-ban-hang", label: "Sổ chi tiết bán hàng", short: "Sổ bán hàng", icon: BookOpen, group: "Tài chính", mod: "ke_toan", sub: true },
  { href: "/ke-toan/nhan-vien", label: "Danh mục nhân viên", short: "DM nhân viên", icon: Users, group: "Tài chính", mod: "ke_toan", sub: true },
  { href: "/xnk", label: "Tổng quan xuất nhập khẩu", short: "XNK", icon: Ship, group: "XNK", mod: "xnk" },
  { href: "/xnk/po", label: "Đơn hàng nhập (PO)", short: "PO", icon: FileText, group: "XNK", mod: "xnk" },
  { href: "/xnk/ke-hoach", label: "Kế hoạch nhập hàng", short: "KH nhập", icon: CalendarRange, group: "XNK", mod: "xnk" },
  { href: "/xnk/san-pham-moi", label: "Sản phẩm mới", short: "SP mới", icon: PackagePlus, group: "XNK", mod: "xnk" },
  { href: "/giao-hang", label: "Danh sách gửi hàng", short: "Gửi hàng", icon: Truck, group: "Giao hàng", mod: "giao_hang" },
  { href: "/giao-hang/nha-xe", label: "Nhà xe", short: "Nhà xe", icon: Bus, group: "Giao hàng", mod: "giao_hang" },
  { href: "/giao-hang/bao-cao", label: "Báo cáo gửi hàng", short: "BC gửi", icon: ChartColumn, group: "Giao hàng", mod: "giao_hang" },
  { href: "/ky-thuat-vien", label: "Nhân viên", short: "Nhân viên", icon: Users, group: "Hệ thống", roles: ["admin", "manager"] },
  { href: "/file", label: "File của tôi", short: "File", icon: HardDrive, group: "Hồ sơ" },
  { href: "/tai-lieu", label: "Tài liệu bộ phận", short: "Tài liệu", icon: FolderOpen, group: "Hồ sơ" },
  { href: "/giay-to", label: "Giấy tờ & hạn", short: "Giấy tờ", icon: FileClock, group: "Hồ sơ", mod: "ho_so" },
  { href: "/trinh-ky", label: "Trình ký", short: "Trình ký", icon: FileSignature, group: "Hồ sơ" },
  { href: "/van-ban", label: "Văn bản mẫu", short: "Văn bản", icon: FilePen, group: "Hồ sơ" },
  { href: "/ho-so-thau", label: "Hồ sơ thầu", short: "Hồ sơ thầu", icon: FileArchive, group: "Hồ sơ", mod: "ho_so" },
  { href: "/tim-ho-so", label: "Tìm hồ sơ", short: "Tìm hồ sơ", icon: FileSearch, group: "Hồ sơ" },
  { href: "/bieu-mau", label: "Biểu mẫu Excel", short: "Biểu mẫu", icon: FileSpreadsheet, group: "Hệ thống" },
  { href: "/thong-bao", label: "Thông báo", short: "Thông báo", icon: Bell, group: "Hệ thống" },
  { href: "/phan-quyen-phan-he", label: "Phân quyền phân hệ", short: "Quyền", icon: ShieldCheck, group: "Hệ thống", roles: ["admin"] },
  { href: "/nhat-ky", label: "Nhật ký thao tác", short: "Nhật ký", icon: ScrollText, group: "Hệ thống", roles: ["admin", "sales_manager"] },
  { href: "/sao-luu", label: "Nhập / xuất dữ liệu", short: "Sao lưu", icon: DatabaseBackup, group: "Hệ thống", roles: ["admin"] },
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
  "/": T.sky, "/phieu": T.rose, "/bao-tri": T.amber,
  "/thiet-bi": T.sky, "/quet": T.teal, "/lich-su-quet": T.indigo, "/phan-quyen": T.amber,
  "/kinh-doanh": T.indigo, "/di-vien": T.emerald, "/co-hoi": T.pink, "/bao-gia": T.cyan, "/khach-hang": T.violet,
  "/hang-hoa": T.orange, "/bao-cao-kinh-doanh": T.indigo, "/cai-dat-bao-gia": T.slate,
  "/kho": T.orange, "/kho/ton-kho": T.teal, "/kho/lap-phieu": T.sky, "/kho/phieu": T.cyan, "/kho/dat-hang": T.rose, "/kho/nha-cung-cap": T.emerald,
  "/de-nghi-ky-thuat": T.orange, "/bao-cao-ky-thuat": T.indigo, "/ke-hoach-cong-tac": T.teal, "/du-an": T.violet, "/bang-gia": T.amber, "/bang-thuong": T.pink,
  "/cong-no": T.rose, "/ke-toan": T.emerald, "/ke-toan/phai-thu": T.sky, "/ke-toan/phai-tra": T.orange, "/ke-toan/thu-chi": T.teal, "/ke-toan/so-quy": T.indigo,
  "/ke-toan/de-nghi": T.amber, "/ke-toan/khoan-vay": T.violet, "/ke-toan/han-muc": T.slate,
  "/xnk": T.cyan, "/xnk/po": T.sky, "/xnk/ke-hoach": T.indigo, "/xnk/san-pham-moi": T.pink, "/giao-hang": T.orange, "/giao-hang/nha-xe": T.teal, "/giao-hang/bao-cao": T.indigo,
  "/phan-quyen-phan-he": T.amber, "/nhat-ky": T.slate, "/sao-luu": T.slate,
  "/ky-thuat-vien": T.violet, "/thong-bao": T.amber, "/dong-bo": T.slate,
};

// Icon + màu cho nhóm menu dạng mở/đóng (giống mục "Mua sắm" của MedEQ)
export const navGroupMeta: Record<NavGroup, { icon: LucideIcon; tone: string }> = {
  "Vận hành": { icon: ClipboardList, tone: T.rose },
  "Thiết bị & QR": { icon: QrCode, tone: T.teal },
  "Kinh doanh": { icon: BriefcaseBusiness, tone: T.indigo },
  "Kho": { icon: Warehouse, tone: T.orange },
  "Tài chính": { icon: Landmark, tone: T.emerald },
  "XNK": { icon: Ship, tone: T.cyan },
  "Giao hàng": { icon: Truck, tone: T.orange },
  "Hồ sơ": { icon: FolderOpen, tone: T.amber },
  "Hệ thống": { icon: Settings2, tone: T.slate },
};

// Mobile bottom nav: Quét QR nằm giữa; bộ phận kinh doanh có thanh riêng
export const bottomNav = ["/", "/phieu", "/quet", "/thiet-bi", "/thong-bao"];
const salesBottomNav = ["/kinh-doanh", "/di-vien", "/bao-gia", "/khach-hang", "/thong-bao"];
const stockBottomNav = ["/kho", "/kho/ton-kho", "/kho/lap-phieu", "/kho/dat-hang", "/thong-bao"];
const accBottomNav = ["/ke-toan", "/ke-toan/phai-thu", "/ke-toan/thu-chi", "/cong-no", "/thong-bao"];
const xnkBottomNav = ["/xnk", "/xnk/po", "/xnk/ke-hoach", "/xnk/san-pham-moi", "/thong-bao"];
export const getBottomNav = (role?: Role) =>
  role === "sales" || role === "sales_manager" ? salesBottomNav : role === "warehouse" ? stockBottomNav
  : role === "accountant" ? accBottomNav : role === "import_export" ? xnkBottomNav : bottomNav;

// Lọc mục nav theo vai trò
// Mục thuộc phân hệ (mod): hiện khi có quyền xem phân hệ đó (Phân quyền phân hệ)
export const getVisibleNav = (role?: Role, levels: Levels = {}) =>
  navItems.filter((n) => (n.mod ? (levels[n.mod] ?? 0) >= 1 : true) && (!n.roles || (role && n.roles.includes(role))));

// Mục phụ (không có ở thanh dưới) nằm trong menu avatar trên điện thoại
export const getVisibleSecondaryNav = (role?: Role, levels?: Levels) =>
  getVisibleNav(role, levels).filter((n) => !n.sub && !getBottomNav(role).includes(n.href));
