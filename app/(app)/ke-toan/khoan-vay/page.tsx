import Link from "@/components/Link";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ke_toan");
  return <RecordPage res="loans" params={await searchParams} path="/ke-toan/khoan-vay"
    actions={<Link href="/ke-toan/han-muc" className="btn-outline">Hạn mức ngân hàng</Link>} />;
}
