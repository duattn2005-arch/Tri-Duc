import { Landing } from "./Landing";

export const metadata = { title: "Cài app Trí Đức", description: "Cài ứng dụng Trí Đức cho Android và iPhone" };

// Link chung gửi nhân viên (không cần đăng nhập): Android tải APK, iPhone hướng dẫn "Thêm vào MH chính"
export default function InstallLandingPage() {
  return <Landing />;
}
