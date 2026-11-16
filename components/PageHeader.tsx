import { navItems } from "@/config/nav";

// Tiêu đề 20–24px, icon theo mục menu trong ô gradient; mô tả phụ chỉ hiện trên máy tính cho gọn màn hình điện thoại
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  const Icon = navItems.find((n) => n.label === title)?.icon;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3 lg:mb-5 min-h-10 animate-page-in">
      {/* basis auto: tiêu đề giữ đủ chiều rộng, thiếu chỗ thì cụm nút xuống dòng thay vì ép tiêu đề gãy dòng */}
      <div className="min-w-0 flex-[1_1_auto] flex items-center gap-3">
        {Icon && <span className="hidden sm:inline-flex icon-tile w-11 h-11 rounded-2xl text-primary"><Icon className="w-[22px] h-[22px]" /></span>}
        <div className="min-w-0">
          <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-fg text-balance">{title}</h1>
          {subtitle && <p className="hidden lg:block text-[13px] text-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
