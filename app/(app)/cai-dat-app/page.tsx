import Link from "next/link";
import {
  Download,
  Smartphone,
  Share,
  SquarePlus,
  ShieldCheck,
  CheckCircle2,
  ExternalLink,
  Info,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/ui";
import { brand } from "@/config/brand";

export default function InstallAppPage() {
  const apkDownloadUrl = brand.androidApkUrl; // GitHub repo riêng tư nên nhân viên tải qua Drive

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      <PageHeader
        title="Cài đặt Ứng dụng Di động"
        subtitle="Ứng dụng nội bộ dành cho Kỹ thuật viên & Nhân viên kinh doanh Công ty Trí Đức"
      />

      {/* Banner giới thiệu */}
      <div className="card p-5 bg-primary-soft/40 border border-primary/20 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-primary text-white">
              <Sparkles className="w-4 h-4" />
            </span>
            <h3 className="font-bold text-base text-fg">Trải nghiệm app mượt mà & thông báo tức thời</h3>
          </div>
          <p className="text-xs sm:text-sm text-muted">
            Quét mã QR bằng camera phần cứng cực nhanh, check-in GPS chính xác và nhận thông báo phiếu sửa chữa / báo giá ngay lập tức.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Cột Android */}
        <Card className="p-6 space-y-5 border-t-4 border-t-emerald-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-fg">Thiết bị Android</h2>
              <p className="text-xs text-muted">Samsung, Xiaomi, Oppo, Vivo, v.v.</p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Cài đặt trực tiếp file APK nội bộ. Ứng dụng hoạt động độc lập, tự động cập nhật và nhận thông báo hệ thống qua Firebase.
          </p>

          <a
            href={apkDownloadUrl}
            className="btn-primary w-full py-3 px-4 flex items-center justify-center gap-2 text-sm shadow-md shadow-primary/20"
            download
          >
            <Download className="w-4 h-4" />
            <span>Tải file APK (Phiên bản mới nhất)</span>
          </a>

          <div className="space-y-3 pt-2 border-t border-line">
            <h4 className="text-xs font-bold text-muted uppercase tracking-wider flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>3 Bước cài đặt nhanh:</span>
            </h4>

            <ol className="space-y-3 text-xs sm:text-sm text-muted pl-1">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                <div>
                  <b className="text-fg">Tải file APK về máy:</b>
                  <p className="text-xs mt-0.5">Bấm nút Tải ở trên. Nếu trình duyệt hỏi “Tệp này có thể gây hại”, bấm <b>Vẫn tải xuống</b> (đây là app nội bộ công ty).</p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                <div>
                  <b className="text-fg">Mở file & Cho phép cài đặt:</b>
                  <p className="text-xs mt-0.5">Bấm vào tệp vừa tải. Khi điện thoại hỏi <i>“Cho phép cài đặt ứng dụng từ nguồn này”</i>, hãy bật công tắc gạt <b>Cho phép</b>.</p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                <div>
                  <b className="text-fg">Bấm “Cài đặt” & Đăng nhập:</b>
                  <p className="text-xs mt-0.5">Chờ 5 giây là xong. Mở app Trí Đức KTV trên màn hình chính và đăng nhập tài khoản của bạn.</p>
                </div>
              </li>
            </ol>
          </div>
        </Card>

        {/* Cột iPhone / iPad */}
        <Card className="p-6 space-y-5 border-t-4 border-t-blue-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 flex items-center justify-center font-bold">
              <Share className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-lg text-fg">iPhone / iPad (iOS)</h2>
              <p className="text-xs text-muted">Cài đặt dạng PWA siêu mượt qua Safari</p>
            </div>
          </div>

          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Trên iPhone, Apple hỗ trợ cài đặt trực tiếp qua Safari. Ứng dụng chạy toàn màn hình, hỗ trợ lưu dữ liệu offline và nhận thông báo đẩy.
          </p>

          <div className="p-3 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-xl text-xs text-blue-800 dark:text-blue-300 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-blue-600" />
            <span>Lưu ý: Bắt buộc mở trang web bằng trình duyệt <b>Safari</b> mặc định (không mở trong Zalo, Facebook hoặc Chrome).</span>
          </div>

          <div className="space-y-3 pt-2 border-t border-line">
            <h4 className="text-xs font-bold text-muted uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
              <span>3 Bước thêm vào màn hình chính:</span>
            </h4>

            <ol className="space-y-3 text-xs sm:text-sm text-muted pl-1">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">1</span>
                <div>
                  <b className="text-fg">Bấm nút Chia sẻ:</b>
                  <p className="text-xs mt-0.5">Ở thanh công cụ dưới đáy trình duyệt Safari, bấm vào biểu tượng <b>Chia sẻ</b> (hình vuông có mũi tên chỉ lên <Share className="inline w-3.5 h-3.5 text-primary" />).</p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">2</span>
                <div>
                  <b className="text-fg">Chọn “Thêm vào MH chính”:</b>
                  <p className="text-xs mt-0.5">Cuộn menu chia sẻ xuống một chút, tìm và bấm chọn mục <b>Thêm vào MH chính</b> (Add to Home Screen <SquarePlus className="inline w-3.5 h-3.5 text-primary" />).</p>
                </div>
              </li>

              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-soft text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">3</span>
                <div>
                  <b className="text-fg">Bấm “Thêm” (Add):</b>
                  <p className="text-xs mt-0.5">Ở góc trên bên phải màn hình, bấm <b>Thêm</b>. Biểu tượng ứng dụng Trí Đức sẽ xuất hiện ngay ngoài màn hình chính của iPhone.</p>
                </div>
              </li>
            </ol>
          </div>
        </Card>
      </div>

      <div className="card p-4 text-center text-xs text-muted">
        Cần hỗ trợ kỹ thuật cài đặt ứng dụng? Liên hệ bộ phận Quản trị kỹ thuật Trí Đức: <b>024 3556 7890</b>
      </div>
    </div>
  );
}

