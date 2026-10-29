import { customerKindLabel } from "@/lib/sales";

export type CustomerRow = {
  id: string; code: string; name: string; kind: string; tax_code: string | null; address: string | null; contact_name: string | null; phone: string | null;
  email: string | null; billing_address: string | null; shipping_address: string | null; note: string | null; created_at: string;
};

const F = ({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) => (
  <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="label">{label}</span>{children}</label>
);

// Các ô nhập khách hàng dùng chung cho form thêm và sửa
export function CustomerFields({ c }: { c?: Partial<CustomerRow> }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <F label="Tên bệnh viện / phòng khám / doanh nghiệp / cá nhân *" wide><input name="name" defaultValue={c?.name} required className="input" /></F>
      <F label="Loại khách hàng">
        <select name="kind" defaultValue={c?.kind ?? "benh_vien"} className="input">
          {Object.entries(customerKindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </F>
      <F label="Mã số thuế"><input name="tax_code" defaultValue={c?.tax_code ?? ""} inputMode="numeric" placeholder="10 số" className="input" /></F>
      <F label="Địa chỉ" wide><input name="address" defaultValue={c?.address ?? ""} className="input" /></F>
      <F label="Người liên hệ"><input name="contact_name" defaultValue={c?.contact_name ?? ""} className="input" /></F>
      <F label="Số điện thoại"><input name="phone" defaultValue={c?.phone ?? ""} inputMode="tel" className="input" /></F>
      <F label="Email" wide><input name="email" type="email" defaultValue={c?.email ?? ""} className="input" /></F>
      <F label="Địa chỉ xuất hóa đơn" wide><input name="billing_address" defaultValue={c?.billing_address ?? ""} className="input" /></F>
      <F label="Thông tin giao hàng" wide><input name="shipping_address" defaultValue={c?.shipping_address ?? ""} className="input" /></F>
      <F label="Ghi chú" wide><textarea name="note" defaultValue={c?.note ?? ""} rows={2} className="input" /></F>
    </div>
  );
}
