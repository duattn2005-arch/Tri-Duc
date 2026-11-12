import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ke_toan");
  return <RecordPage res="payment_requests" params={await searchParams} path="/ke-toan/de-nghi" />;
}
