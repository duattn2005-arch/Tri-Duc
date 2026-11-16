import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { ActionButton } from "@/components/forms";
import { fromStock } from "../_records/actions";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("giao_hang");
  return <RecordPage res="shipments" params={await searchParams} path="/giao-hang"
    actions={<>
      <ActionButton action={fromStock.bind(null, "shipments")} className="btn-outline" done="Đã tạo phiếu gửi từ phiếu xuất kho"><RefreshCw className="w-4 h-4" />Tạo từ phiếu xuất kho</ActionButton>
      <Link href="/giao-hang/nha-xe" className="btn-primary bg-teal">🚌 Nhà xe</Link>
      <Link href="/giao-hang/bao-cao" className="btn-outline">📊 Báo cáo</Link>
    </>} />;
}
