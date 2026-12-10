import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, HandCoins } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { listBackups } from "@/lib/backup";
import { BackupButton } from "./BackupButton";
import { MigrateFiles } from "./MigrateFiles";

// Nhập / xuất dữ liệu: bản sao lưu tự động trên hosting, chép file cũ từ Supabase, lối tắt nhập Excel từng danh mục
export default async function BackupPage() {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");
  const backups = await listBackups();
  const imports = [
    ["/cong-no", "Sổ công nợ (Mã KH, Tên, Địa chỉ, MST, Đại diện, Dư đầu kỳ, Phát sinh, Thanh toán)"],
    ["/bang-gia", "Bảng giá & thưởng"], ["/du-an", "Dự án"], ["/ke-hoach-cong-tac", "Kế hoạch công tác"],
    ["/ke-toan/phai-thu", "Hóa đơn phải thu"], ["/ke-toan/phai-tra", "Hóa đơn phải trả"], ["/xnk/po", "Đơn hàng nhập (PO)"],
    ["/giao-hang", "Phiếu gửi hàng"], ["/giao-hang/nha-xe", "Nhà xe"],
  ];
  return (
    <>
      <PageHeader title="Nhập / xuất dữ liệu" subtitle="Sao lưu dữ liệu và nhập từ Excel" />
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Sao lưu tự động trên hosting">
          <p className="text-sm text-muted mb-3">Mỗi lần có người nhập/sửa dữ liệu (gộp các lần sát nhau trong 3 phút) và mỗi sáng 6 giờ, toàn bộ dữ liệu được sao lưu thành 1 file trên ổ hosting (thư mục <code>triduc-app/backups</code>). Giữ 60 bản gần nhất và 1 bản mỗi ngày trong 60 ngày. Supabase gói miễn phí không tự sao lưu, nên mỗi tháng hãy tải 1 bản về máy cất riêng.</p>
          <BackupButton />
          <div className="mt-3 max-h-72 overflow-y-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-muted"><th className="py-1">Bản sao lưu</th><th className="py-1 text-right">Dung lượng</th><th /></tr></thead>
              <tbody>
                {backups.slice(0, 30).map((b) => (
                  <tr key={b.name} className="border-t border-line">
                    <td className="py-1.5">{b.name.slice(8, 18).split("-").reverse().join("/")} {b.name.slice(19, 21)}:{b.name.slice(21, 23)}</td>
                    <td className="py-1.5 text-right">{(b.size / 1048576).toFixed(1)} MB</td>
                    <td className="py-1.5 text-right"><a className="text-primary" href={`/api/sao-luu?f=${encodeURIComponent(b.name)}`}>Tải về</a></td>
                  </tr>
                ))}
                {!backups.length && <tr><td colSpan={3} className="py-2 text-muted">Chưa có bản sao lưu nào. Bấm Sao lưu ngay để tạo bản đầu tiên.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Kho file trên hosting">
          <p className="text-sm text-muted mb-3">Mọi file nay lưu trên ổ hosting (thư mục <code>triduc-app/files</code>): file của tôi, tài liệu bộ phận, hồ sơ đính kèm, ảnh và chữ ký phiếu sửa chữa, ảnh đại diện, ảnh sản phẩm, logo in. File cũ còn trên Supabase tự chép về khi có người mở và mỗi sáng 6 giờ; bấm nút để chép hết ngay (chạy lại nhiều lần vẫn an toàn).</p>
          <MigrateFiles />
        </Card>
        <Card title="Nhập từ Excel" icon={FileSpreadsheet}>
          <p className="text-sm text-muted mb-3">Mỗi danh mục có nút <b>Tải mẫu</b> và <b>Up Excel</b> ở đầu trang:</p>
          <ul className="space-y-1.5 text-sm">
            {imports.map(([href, label]) => <li key={href}><Link href={href} className="text-primary inline-flex items-center gap-1.5"><HandCoins className="w-4 h-4" />{label}</Link></li>)}
          </ul>
        </Card>
      </div>
    </>
  );
}
