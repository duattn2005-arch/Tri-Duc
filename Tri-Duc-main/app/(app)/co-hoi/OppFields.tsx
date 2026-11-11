import { needLabel } from "./labels";

export type Opp = {
  id: string; code: string; name: string; customer_id: string; owner_id: string | null; need: string; expected_value: number;
  expected_close: string | null; stage: string; note: string | null; created_by: string | null;
  customers: { name: string } | null; owner: { full_name: string } | null;
};
type Opt = { id: string; name: string };

// Ô nhập cơ hội dùng chung cho thêm/sửa; owners chỉ truyền khi người dùng là trưởng bộ phận/admin
export function OppFields({ o, customers, owners }: { o?: Opp; customers: Opt[]; owners?: Opt[] }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <label className="block sm:col-span-2"><span className="label">Tên cơ hội *</span><input name="name" defaultValue={o?.name} required className="input" /></label>
      <label className="block sm:col-span-2"><span className="label">Khách hàng *</span>
        <select name="customer_id" defaultValue={o?.customer_id ?? ""} required className="input">
          <option value="">Chọn khách hàng…</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="block"><span className="label">Nhu cầu</span>
        <select name="need" defaultValue={o?.need ?? "mua_sam"} className="input">{Object.entries(needLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </label>
      {owners && (
        <label className="block"><span className="label">Người phụ trách</span>
          <select name="owner_id" defaultValue={o?.owner_id ?? ""} className="input">
            <option value="">Tôi</option>
            {owners.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
      )}
      <label className="block"><span className="label">Giá trị dự kiến (VNĐ)</span><input name="expected_value" defaultValue={o ? Number(o.expected_value).toLocaleString("vi-VN") : ""} inputMode="numeric" className="input text-right tabular-nums" /></label>
      <label className="block"><span className="label">Ngày dự kiến chốt</span><input type="date" name="expected_close" defaultValue={o?.expected_close ?? ""} className="input" /></label>
      <label className="block sm:col-span-2"><span className="label">Ghi chú</span><textarea name="note" defaultValue={o?.note ?? ""} rows={2} className="input" /></label>
    </div>
  );
}
