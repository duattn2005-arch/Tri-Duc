import { redirect } from "next/navigation";
import { MapPin, Pencil, Phone, Plus, UserRound } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canStock, getProfile, isStockKeeper } from "@/lib/auth";
import { loadSuppliers, type Supplier } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { saveSupplier } from "../actions";

function Fields({ s }: { s?: Supplier }) {
  const f = (name: keyof Supplier, label: string, wide = false, required = false) => (
    <label className={`block ${wide ? "sm:col-span-2" : ""}`}><span className="label">{label}{required && " *"}</span><input name={name} defaultValue={(s?.[name] as string) ?? ""} required={required} className="input" /></label>
  );
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {f("name", "Tên nhà cung cấp", true, true)}
      {f("contact_name", "Người liên hệ")}
      {f("phone", "Điện thoại")}
      {f("email", "Email")}
      {f("tax_code", "Mã số thuế")}
      {f("address", "Địa chỉ", true)}
      {f("note", "Ghi chú", true)}
      <label className="block"><span className="label">Trạng thái</span>
        <select name="active" defaultValue={s?.active === false ? "off" : "on"} className="input"><option value="on">Đang giao dịch</option><option value="off">Ngừng giao dịch</option></select>
      </label>
    </div>
  );
}

export default async function SuppliersPage() {
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const supabase = await createClient();
  const [rows, { data: links }] = await Promise.all([loadSuppliers(), supabase.from("product_services").select("supplier_id").not("supplier_id", "is", null).limit(1000)]);
  const count = new Map<string, number>();
  (links ?? []).forEach((l) => count.set(l.supplier_id, (count.get(l.supplier_id) ?? 0) + 1));

  return (
    <>
      <PageHeader
        title="Nhà cung cấp"
        subtitle="Nơi mua hàng; dùng khi lập phiếu nhập và gom đề nghị đặt hàng"
        actions={keeper && (
          <Modal title="Thêm nhà cung cấp" triggerClassName="fab" label="Thêm nhà cung cấp" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm nhà cung cấp</span></>}>
            <ActionForm action={saveSupplier.bind(null, null)} submit="Thêm" done="Đã thêm nhà cung cấp" resetOnSuccess><Fields /></ActionForm>
          </Modal>
        )}
      />
      <DataTable
        rows={rows}
        empty={keeper ? "Chưa có nhà cung cấp. Bấm “Thêm nhà cung cấp” để bắt đầu." : "Chưa có nhà cung cấp"}
        columns={[
          { header: "Nhà cung cấp", cell: (s) => <span className={s.active ? "" : "opacity-60"}><span className="block font-semibold leading-snug">{s.name}</span><span className="font-mono text-xs text-muted">{s.code}{s.tax_code && ` · MST ${s.tax_code}`}</span></span> },
          { header: "Liên hệ", icon: UserRound, cell: (s) => s.contact_name ?? <span className="text-subtle">—</span> },
          { header: "Điện thoại", icon: Phone, cell: (s) => (s.phone ? <a href={`tel:${s.phone}`} className="text-primary">{s.phone}</a> : <span className="text-subtle">—</span>) },
          { header: "Địa chỉ", icon: MapPin, mobile: "hide", cell: (s) => s.address ?? "" },
          { header: "Mặt hàng", mobile: "badge", cell: (s) => <>
            <Pill className="bg-primary-soft text-primary-strong border-primary-line">{count.get(s.id) ?? 0} mặt hàng</Pill>
            {!s.active && <Pill className="bg-slate-100 text-slate-600 border-slate-200">Ngừng giao dịch</Pill>}
          </> },
          ...(keeper ? [{ header: "Thao tác", cell: (s: Supplier) => (
            <Modal title="Sửa nhà cung cấp" triggerClassName="btn-outline px-2.5" label="Sửa" trigger={<><Pencil className="w-4 h-4" /><span className="lg:sr-only">Sửa</span></>}>
              <ActionForm action={saveSupplier.bind(null, s.id)}><Fields s={s} /></ActionForm>
            </Modal>
          ) }] : []),
        ]}
      />
    </>
  );
}
