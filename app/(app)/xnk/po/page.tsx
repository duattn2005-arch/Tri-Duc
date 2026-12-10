import Link from "@/components/Link";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("xnk");
  return <RecordPage res="purchase_orders" params={await searchParams} path="/xnk/po"
    actions={<Link href="/xnk/ke-hoach" className="btn-outline">Kế hoạch nhập hàng</Link>}
    rowActions={(r) => <Link href={`/xnk/ke-hoach?po=${r.id}`} className="btn-outline px-2.5">Dòng hàng</Link>} />;
}
