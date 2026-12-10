import Image from "next/image";
import Link from "@/components/Link";
import type { Metadata } from "next";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Chính sách bảo mật" };

const updated = "12/11/2026";

const sections: { h: string; p: string[] }[] = [
  {
    h: "1. Phạm vi áp dụng",
    p: [
      `Chính sách này áp dụng cho ứng dụng ${brand.appName} tại https://pm.ytetriduc.vn và ứng dụng di động đi kèm do ${brand.companyName} ("chúng tôi") vận hành để quản lý công việc sửa chữa, bảo trì và kinh doanh thiết bị y tế.`,
      "Ứng dụng dành cho nhân viên, kỹ thuật viên và đối tác được công ty cấp quyền.",
    ],
  },
  {
    h: "2. Thông tin chúng tôi thu thập",
    p: [
      "Thông tin tài khoản: họ tên, số điện thoại, email, ảnh đại diện, vai trò.",
      "Khi bạn chọn \"Tiếp tục với Google\": chúng tôi chỉ nhận họ tên, địa chỉ email và ảnh đại diện từ tài khoản Google để tạo và xác minh tài khoản. Chúng tôi không truy cập Gmail, Drive, danh bạ hay dữ liệu Google nào khác.",
      "Dữ liệu công việc: phiếu sửa chữa, thiết bị, lịch làm việc, báo giá, ảnh hiện trường, chữ ký xác nhận.",
      "Lượt quét QR: thời gian check-in/check-out để xác nhận kỹ thuật viên có mặt tại thiết bị. Ứng dụng không thu thập vị trí GPS.",
    ],
  },
  {
    h: "3. Mục đích sử dụng",
    p: [
      "Đăng nhập, phân quyền và bảo vệ tài khoản.",
      "Phân công, theo dõi và lập biên bản công việc; gửi thông báo liên quan đến công việc.",
      "Chúng tôi không bán, cho thuê hay dùng dữ liệu của bạn cho quảng cáo.",
    ],
  },
  {
    h: "4. Lưu trữ và bảo mật",
    p: [
      "Dữ liệu được lưu trên hạ tầng Supabase (cơ sở dữ liệu PostgreSQL) và máy chủ web của công ty, truyền qua kết nối mã hóa HTTPS.",
      "Quyền truy cập dữ liệu được giới hạn theo vai trò; mật khẩu được mã hóa một chiều, chúng tôi không xem được mật khẩu của bạn.",
    ],
  },
  {
    h: "5. Chia sẻ thông tin",
    p: [
      "Chúng tôi chỉ chia sẻ dữ liệu với nhà cung cấp hạ tầng cần thiết để vận hành ứng dụng (Supabase, Google cho đăng nhập) hoặc khi pháp luật yêu cầu.",
    ],
  },
  {
    h: "6. Quyền của bạn",
    p: [
      "Bạn có thể xem, sửa thông tin cá nhân trong ứng dụng, hoặc yêu cầu xóa tài khoản và dữ liệu cá nhân bằng cách liên hệ với chúng tôi.",
      "Bạn có thể thu hồi quyền truy cập của ứng dụng vào tài khoản Google tại https://myaccount.google.com/permissions.",
    ],
  },
  {
    h: "7. Liên hệ",
    p: [`${brand.companyName}`, `Địa chỉ: ${brand.address}`, `Điện thoại: ${brand.phone}`, `Email: ${brand.email}`],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen px-4 py-10">
      <article className="card mx-auto max-w-2xl p-6 sm:p-8 animate-page-in">
        <Image src={brand.logo} alt={brand.companyName} width={brand.logoWidth} height={brand.logoHeight} className="h-12 w-auto" priority />
        <h1 className="mt-5 text-xl font-bold text-primary">Chính sách bảo mật</h1>
        <p className="text-[13px] text-muted mt-1">Cập nhật lần cuối: {updated}</p>
        {sections.map((s) => (
          <section key={s.h} className="mt-6">
            <h2 className="font-semibold">{s.h}</h2>
            <ul className="mt-2 space-y-1.5 text-sm leading-relaxed list-disc pl-5">
              {s.p.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </section>
        ))}
        <p className="mt-8 text-sm">
          <Link href="/dang-nhap" className="text-primary font-semibold hover:underline">← Về trang đăng nhập</Link>
        </p>
      </article>
    </div>
  );
}
