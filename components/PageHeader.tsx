import { navItems } from "@/config/nav";

// Tên mục menu đã hiện ở topbar navy: chỉ giữ h1 cho trình đọc màn hình, còn mô tả + cụm nút. Trang con (tên riêng) vẫn hiện tiêu đề.
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  const inTopbar = navItems.some((n) => n.label === title);
  if (inTopbar && !subtitle && !actions) return <h1 className="sr-only">{title}</h1>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3 lg:mb-4 min-h-10 animate-page-in">
      {/* basis auto: tiêu đề giữ đủ chiều rộng, thiếu chỗ thì cụm nút xuống dòng thay vì ép tiêu đề gãy dòng */}
      <div className="min-w-0 flex-[1_1_auto]">
        <h1 className={inTopbar ? "sr-only" : "text-xl font-bold text-fg text-balance"}>{title}</h1>
        {subtitle && <p className="hidden lg:block text-[13px] text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
