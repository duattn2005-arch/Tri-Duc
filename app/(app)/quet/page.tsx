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
      />
      <Scanner initialToken={t} />
    </>
  );
}
