import { RecordPage } from "@/components/records/RecordPage";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Giấy tờ có hạn: danh sách xếp theo ngày hết hạn; mở trang thì chạy nhắc hạn luôn (hàm DB không báo trùng trong ngày)
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireModule("ho_so");
  const params = await searchParams;
  await (await createClient()).rpc("remind_legal_docs");
  return <RecordPage res="legal_docs" params={params} path="/giay-to" />;
}
