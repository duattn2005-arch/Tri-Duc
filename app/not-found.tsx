import Link from "@/components/Link";
import { SearchX } from "lucide-react";

// Trang không tồn tại hoặc không có quyền xem (RLS ẩn dữ liệu nên hai trường hợp giống nhau)
export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <span className="w-16 h-16 rounded-2xl bg-primary-soft text-primary flex items-center justify-center mb-4"><SearchX className="w-8 h-8" /></span>
      <h1 className="text-xl font-bold">Không tìm thấy trang</h1>
      <p className="text-sm text-muted mt-1 max-w-sm">Nội dung không tồn tại hoặc bạn không có quyền xem.</p>
      <Link href="/" className="btn-primary mt-5">Về trang chủ</Link>
    </div>
  );
}
