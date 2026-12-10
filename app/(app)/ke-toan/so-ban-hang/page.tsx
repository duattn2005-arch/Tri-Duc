import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { RecordPage } from "@/components/records/RecordPage";
import { getLevels, getProfile, homeOf } from "@/lib/auth";

// Xem được nếu có quyền Kinh doanh hoặc Kế toán (RLS sales_ledger cũng vậy)
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const [profile, levels] = await Promise.all([getProfile(), getLevels()]);
  if ((levels.kinh_doanh ?? 0) < 1 && (levels.ke_toan ?? 0) < 1) redirect(homeOf(profile.role));
  return <RecordPage res="sales_ledger" params={await searchParams} path="/ke-toan/so-ban-hang"
    actions={<Link href="/bieu-mau" className="btn-outline">Nhập từ MISA</Link>} />;
}
