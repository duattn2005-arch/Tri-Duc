// Tiêu đề 20–24px; mô tả phụ chỉ hiện trên máy tính cho gọn màn hình điện thoại
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3 lg:mb-5 min-h-10 animate-page-in">
      {/* basis auto: tiêu đề giữ đủ chiều rộng, thiếu chỗ thì cụm nút xuống dòng thay vì ép tiêu đề gãy dòng */}
      <div className="min-w-0 flex-[1_1_auto] flex items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-fg text-balance">{title}</h1>
          {subtitle && <p className="hidden lg:block text-[13px] text-muted mt-0.5">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
