import Link from "@/components/Link";
import { getLevels } from "@/lib/auth";
import { techKinds } from "@/lib/records";
import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ky_thuat");
  const level = (await getLevels()).kho ?? 0;
  const params = await searchParams;
  const kind = params.loai && params.loai in techKinds ? params.loai : undefined;
  return <RecordPage res="tech_requests" params={params} path="/de-nghi-ky-thuat" prefill={kind ? { kind } : undefined}
    actions={Object.entries(techKinds).map(([k, l]) => <Link key={k} href={`/de-nghi-ky-thuat?tao=1&loai=${k}`} className="btn-outline">{l}</Link>)}
    rowActions={(r) => r.status === "approved" && (r.kind === "xuat_lk" || r.kind === "ung_lk") && !!r.product_id && level >= 1 && (
      <Link href={`/kho/lap-phieu?loai=xuat&hang=${r.product_id}:${r.quantity ?? 1}`} className="btn-outline px-2.5">Lập phiếu xuất</Link>
    )} />;
}
