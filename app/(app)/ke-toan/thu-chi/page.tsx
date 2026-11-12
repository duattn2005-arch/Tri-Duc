import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ke_toan");
  const params = await searchParams;
  const prefill: Record<string, string> = {};
  if (params.loai === "thu" || params.loai === "chi") prefill.kind = params.loai;
  if (params.hd) prefill.invoice_id = params.hd;
  if (params.tien) prefill.amount = params.tien;
  return <RecordPage res="cash_vouchers" params={params} path="/ke-toan/thu-chi" prefill={prefill} />;
}
