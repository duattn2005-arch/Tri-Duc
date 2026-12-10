import Link from "@/components/Link";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("kinh_doanh");
  return <RecordPage res="price_list" params={await searchParams} path="/bang-gia"
    actions={<Link href="/bang-thuong" className="btn-outline">Bảng thưởng tháng</Link>} />;
}
