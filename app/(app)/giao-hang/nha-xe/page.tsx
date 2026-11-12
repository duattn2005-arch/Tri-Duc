import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("giao_hang");
  return <RecordPage res="carriers" params={await searchParams} path="/giao-hang/nha-xe" />;
}
