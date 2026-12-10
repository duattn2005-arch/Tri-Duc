import Link from "@/components/Link";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ke_toan");
  return <RecordPage res="employees" params={await searchParams} path="/ke-toan/nhan-vien"
    actions={<Link href="/bieu-mau" className="btn-outline">Nhập từ MISA</Link>} />;
}
