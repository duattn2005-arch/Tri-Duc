import { FileSignature } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { createClient } from "@/lib/supabase/server";
import { docTemplates } from "@/lib/templates";

// Chọn mẫu + báo giá (hoặc khách hàng) → mở bản in đã điền sẵn; sửa chữ trực tiếp trên tờ rồi In / PDF / Word
export default async function Page() {
  const supabase = await createClient();
  const [{ data: quotes }, { data: customers }] = await Promise.all([
    supabase.from("quotations").select("id, code, subject, customers(name)").order("created_at", { ascending: false }).limit(300),
    supabase.from("customers").select("id, code, name").order("name").limit(2000),
  ]);
  return (
    <>
      <PageHeader title="Văn bản mẫu" subtitle="Hợp đồng, biên bản bàn giao, nghiệm thu, thanh lý, đề nghị thanh toán – tự điền từ báo giá hoặc khách hàng" />
      <form action="/in/van-ban" method="get" target="_blank" className="card p-4 space-y-4 max-w-3xl">
        <fieldset>
          <legend className="label mb-2">1. Chọn mẫu văn bản</legend>
          <div className="grid sm:grid-cols-2 gap-2">
            {Object.entries(docTemplates).map(([k, t], i) => (
              <label key={k} className="flex items-start gap-2 p-3 rounded-xl border border-line cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                <input type="radio" name="mau" value={k} defaultChecked={i === 0} className="mt-1" />
                <span><b className="block text-sm">{t.title}</b><span className="text-xs text-muted">{t.hint}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block"><span className="label">2. Lấy dữ liệu từ báo giá (hàng hóa, giá, điều khoản)</span>
          <select name="bg" className="input"><option value="">— Không dùng báo giá —</option>
            {(quotes ?? []).map((q) => <option key={q.id} value={q.id}>{q.code} · {q.subject}{(q.customers as unknown as { name: string } | null)?.name ? ` · ${(q.customers as unknown as { name: string }).name}` : ""}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">hoặc chỉ chọn khách hàng</span>
          <select name="kh" className="input"><option value="">— Chọn khách hàng —</option>
            {(customers ?? []).map((c) => <option key={c.id} value={c.id}>{c.code ? `${c.code} · ` : ""}{c.name}</option>)}
          </select>
        </label>
        <button className="btn-primary"><FileSignature className="w-4 h-4" />Tạo văn bản</button>
        <p className="text-xs text-muted">Văn bản mở ở tab mới. Bấm vào chữ trên tờ để sửa (số hợp đồng, ngày, người đại diện…) rồi In, Tải PDF hoặc Tải Word. Trước khi xuất, app tự kiểm tra chính tả.</p>
      </form>
    </>
  );
}
