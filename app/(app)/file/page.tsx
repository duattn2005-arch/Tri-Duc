import { FileBrowser } from "@/components/FileBrowser";
import { PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";

// Ổ file riêng của từng tài khoản (bucket ca-nhan/<id người dùng>/): chỉ chủ tài khoản thấy
export default async function Page() {
  const profile = await getProfile();
  return (
    <>
      <PageHeader title="File của tôi" subtitle="Ổ lưu trữ riêng: tải file, ảnh, thư mục, file .zip – chỉ mình bạn thấy" />
      <FileBrowser bucket="ca-nhan" root={profile.id} rootLabel="File của tôi" />
    </>
  );
}
