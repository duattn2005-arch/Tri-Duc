import Link from "@/components/Link";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ke_toan");
  const params = await searchParams;
  return <RecordPage res="invoices_thu" params={params} path="/ke-toan/phai-thu"
    rowActions={(r) => Number(r.remaining) > 0 && <Link href={`/ke-toan/thu-chi?tao=1&loai=thu&hd=${r.id}&tien=${r.remaining}`} className="btn-outline px-2.5">Thu tiền</Link>} />;
}
