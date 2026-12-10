import Link from "@/components/Link";
import { ArrowDownToLine } from "lucide-react";
import { ActionButton } from "@/components/forms";
import { fromStock } from "../../_records/actions";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ke_toan");
  const params = await searchParams;
  return <RecordPage res="invoices_tra" params={params} path="/ke-toan/phai-tra"
    actions={<ActionButton action={fromStock.bind(null, "payables")} className="btn-outline" done="Đã lấy hóa đơn phải trả từ phiếu nhập kho"><ArrowDownToLine className="w-4 h-4" />Lấy phải trả từ phiếu nhập kho</ActionButton>}
    rowActions={(r) => Number(r.remaining) > 0 && <Link href={`/ke-toan/thu-chi?tao=1&loai=chi&hd=${r.id}&tien=${r.remaining}`} className="btn-outline act-pay">Trả tiền</Link>} />;
}
