import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("kinh_doanh");
  return <RecordPage res="sales_projects" params={await searchParams} path="/du-an" />;
}
