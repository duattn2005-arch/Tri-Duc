// template (khác layout) dựng lại mỗi lần chuyển trang -> chạy hiệu ứng trượt vào
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="animate-page-in">{children}</div>;
}
