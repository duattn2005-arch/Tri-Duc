import { FileBrowser } from "@/components/FileBrowser";
import { PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";

// Ổ file riêng của từng tài khoản (bucket ca-nhan/<id người dùng>/): chỉ chủ tài khoản thấy
export default async function Page() {
  const profile = await getProfile();
  return (
    <>
      <PageHeader title="File của tôi" subtitle="Ổ lưu trữ riêng trên máy chủ công ty: file, ảnh, thư mục, .zip – xem trước, in, tải về; chỉ mình bạn thấy" />
      <FileBrowser root={`ca-nhan/${profile.id}`} rootLabel="File của tôi" />
    </>
  );
}
