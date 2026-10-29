import { PageHeader } from "@/components/PageHeader";
import { requireTech } from "@/lib/auth";
import { Scanner } from "./Scanner";

export default async function ScanPage({ searchParams }: { searchParams: Promise<{ t?: string; ticket?: string; phieu?: string }> }) {
  const { t, ticket, phieu } = await searchParams;
  await requireTech();
  return (
    <>
      <PageHeader
        title="Quét QR"
      />
      <Scanner initialToken={t} ticketId={ticket || phieu} />
    </>
  );
}
