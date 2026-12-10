import Link from "@/components/Link";
import { MapPin } from "lucide-react";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("kinh_doanh");
  return <RecordPage res="sales_plans" params={await searchParams} path="/ke-hoach-cong-tac"
    actions={<Link href="/di-vien/moi" className="btn-outline"><MapPin className="w-4 h-4" />Check-in ngay (không kế hoạch)</Link>}
    rowActions={(r) => r.status === "ke_hoach" && <Link href={`/di-vien/moi?khach=${r.customer_id}`} className="btn-outline px-2.5"><MapPin className="w-4 h-4" />Check-in</Link>} />;
}
