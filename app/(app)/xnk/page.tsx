import Link from "next/link";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("xnk");
  return <RecordPage res="purchase_orders" params={await searchParams} path="/xnk"
    actions={<><Link href="/xnk/ke-hoach" className="btn-green">🗓 Kế hoạch nhập hàng</Link><Link href="/xnk/san-pham-moi" className="btn-primary bg-purple">✨ Sản phẩm mới</Link></>}
    rowActions={(r) => <Link href={`/xnk/ke-hoach?po=${r.id}`} className="btn-outline px-2.5">Dòng hàng</Link>} />;
}
