import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("xnk");
  return <RecordPage res="new_products" params={await searchParams} path="/xnk/san-pham-moi" />;
}
