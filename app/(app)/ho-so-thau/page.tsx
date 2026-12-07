import { PageHeader } from "@/components/PageHeader";
import { requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BidPack } from "./BidPack";

// Bộ hồ sơ thầu: chọn hàng hóa → gom giấy phép, CO/CQ, catalogue... (giấy tờ gắn hàng hóa ở /giay-to) thành 1 file .zip có mục lục
export default async function Page() {
  await requireModule("ho_so");
  const supabase = await createClient();
  const [{ data: products }, { data: docs }] = await Promise.all([
    supabase.from("product_services").select("id, code, name").order("code").limit(3000),
    supabase.from("legal_doc_status").select("id, code, kind, title, doc_no, expiry_date, state, product_id").not("product_id", "is", null).limit(5000),
  ]);
  return (
    <>
      <PageHeader title="Hồ sơ thầu" subtitle="Chọn hàng hóa dự thầu, app gom giấy phép lưu hành, CO/CQ, catalogue… thành 1 file .zip có mục lục" />
      <BidPack products={(products ?? []) as { id: string; code: string; name: string }[]}
        docs={(docs ?? []) as { id: string; code: string; kind: string; title: string; doc_no: string | null; expiry_date: string | null; state: string; product_id: string }[]} />
    </>
  );
}
