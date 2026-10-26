import { PageHeader } from "@/components/PageHeader";
import { getProfile } from "@/lib/auth";
import { Scanner } from "./Scanner";

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const profile = await getProfile();
  return (
    <>
      <PageHeader
        title="Quét QR"
        subtitle={profile.role === "technician" ? "Check-in khi bắt đầu, check-out khi rời thiết bị" : "Chỉ kỹ thuật viên có quyền còn hạn mới check-in/check-out được"}
      />
      <Scanner initialToken={t} />
    </>
  );
}
