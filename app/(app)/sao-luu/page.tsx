import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, HandCoins } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui";
import { getProfile } from "@/lib/auth";
import { BackupButton } from "./BackupButton";
import { MigrateFiles } from "./MigrateFiles";

// Nhập / xuất dữ liệu: sao lưu toàn bộ ra JSON, lối tắt nhập Excel từng danh mục
export default async function BackupPage() {
  const profile = await getProfile();
  if (profile.role !== "admin") redirect("/");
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
        <Card title="Sao lưu (JSON)">
          <p className="text-sm text-muted mb-3">Tải toàn bộ dữ liệu nghiệp vụ (khách hàng, thiết bị, phiếu, báo giá, kho, công nợ, kế toán, XNK, giao hàng…) về một file JSON để lưu trữ. Supabase cũng tự sao lưu hằng ngày.</p>
          <BackupButton />
        </Card>
        <Card title="Kho file trên hosting">
          <p className="text-sm text-muted mb-3">File của tôi, tài liệu bộ phận và hồ sơ đính kèm nay lưu trên ổ máy chủ hosting (không giới hạn 50 MB/file). File đã tải lên Supabase trước đây: bấm nút để chép về (chạy lại nhiều lần vẫn an toàn). Nhớ sao lưu thư mục <code>triduc-app/files</code> định kỳ.</p>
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
