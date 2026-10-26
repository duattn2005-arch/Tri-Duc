// Tiêu đề 20px; mô tả phụ chỉ hiện trên máy tính cho gọn màn hình điện thoại
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-3 lg:mb-5 min-h-10">
      {/* basis 12rem: thiếu chỗ thì cụm nút xuống dòng, tiêu đề không bị ép thành cột chữ */}
      <div className="min-w-0 flex-[1_1_12rem]">
        <h1 className="text-xl lg:text-2xl font-bold tracking-tight text-fg text-balance">{title}</h1>
        {subtitle && <p className="hidden lg:block text-[13px] text-muted mt-1">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
