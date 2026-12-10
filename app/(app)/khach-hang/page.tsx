import { likeTerm } from "@/lib/search";
import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { Mail, MapPin, Phone, Plus, Trash2, UserRound } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { ExcelImport } from "@/components/records/ExcelImport";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead } from "@/lib/auth";
import { customerKindLabel, type CustomerKind } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { deleteCustomer, saveCustomer } from "./actions";
import { CustomerFields, type CustomerRow } from "./CustomerFields";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; loai?: string; tao?: string }> }) {
  const { q, loai, tao } = await searchParams;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const supabase = await createClient();
  let query = supabase.from("customers").select("id, code, name, kind, tax_code, address, contact_name, phone, email, billing_address, shipping_address, note, created_at").order("name").limit(500);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  const like = term ? likeTerm(term) : "";
  if (term) query = query.or(`name.ilike.%${like}%,code.ilike.%${like}%,phone.ilike.%${like}%,tax_code.ilike.%${like}%,contact_name.ilike.%${like}%`);
  if (loai && loai in customerKindLabel) query = query.eq("kind", loai);
  const { data } = await query;
  const rows = (data ?? []) as CustomerRow[];
  const header = ["Mã KH", "Tên khách hàng", "Loại", "Mã số thuế", "Người liên hệ", "Điện thoại", "Email", "Địa chỉ"];
  const table = rows.map((r) => [r.code, r.name, customerKindLabel[r.kind as CustomerKind] ?? r.kind, r.tax_code ?? "", r.contact_name ?? "", r.phone ?? "", r.email ?? "", r.address ?? ""]);

  return (
    <>
      <PageHeader
        title="Khách hàng"
        subtitle={`${rows.length} khách hàng${term || loai ? " phù hợp" : ""}`}
        actions={<>
          <ListExport title="Danh sách khách hàng" header={header} rows={table} fileName="Danh-sach-khach-hang" />
          <ExcelImport resKey="customers" labels={["Mã khách hàng", "Tên khách hàng *", "Loại", "Mã số thuế", "Người liên hệ", "Điện thoại", "Email", "Địa chỉ", "Ghi chú"]} fileName="Mau-khach-hang.xlsx" />
          <Modal title="Thêm khách hàng" defaultOpen={tao === "1"} triggerClassName="fab" label="Thêm khách hàng" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm khách hàng</span></>}>
            <ActionForm action={saveCustomer.bind(null, null)} submit="Thêm khách hàng" done="Đã thêm khách hàng"><CustomerFields /></ActionForm>
          </Modal>
        </>}
      />
      <ListToolbar
        search="Tìm tên, mã, SĐT, mã số thuế…"
        active={loai ? 1 : 0}
        filters={
          <label className="block"><span className="label">Loại khách hàng</span>
            <select name="loai" defaultValue={loai ?? ""} className="input">
              <option value="">Tất cả</option>
              {Object.entries(customerKindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        }
      />
      <DataTable
        rows={rows}
        href={(r) => `/khach-hang/${r.id}`}
        empty={term || loai ? "Không có khách hàng phù hợp" : "Chưa có khách hàng. Bấm “Thêm khách hàng” để bắt đầu."}
        columns={[
          { header: "Mã", className: "whitespace-nowrap", cell: (r) => <span className="font-mono text-[13px] text-primary">{r.code}</span> },
          { header: "Khách hàng", className: "min-w-[200px]", cell: (r) => <span className="font-semibold">{r.name}</span> },
          { header: "Loại", mobile: "badge", cell: (r) => <Pill className="bg-primary-soft text-primary-strong border-primary-line">{customerKindLabel[r.kind as CustomerKind] ?? r.kind}</Pill> },
          { header: "Người liên hệ", icon: UserRound, cell: (r) => r.contact_name || <span className="text-subtle">Chưa có</span> },
          { header: "Điện thoại", icon: Phone, cell: (r) => r.phone || <span className="text-subtle">Chưa có</span> }, // thẻ điện thoại đã là liên kết, không lồng thẻ <a>
          { header: "Email", icon: Mail, mobile: "hide", cell: (r) => r.email || <span className="text-subtle">Chưa có</span> },
          { header: "Địa chỉ", icon: MapPin, cell: (r) => r.address || <span className="text-subtle">Chưa có</span> },
          { header: "Thao tác", cell: (r) => <>
            <Link href={`/bao-gia/moi?khach=${r.id}`} className="btn-outline px-2.5">Lập báo giá</Link>
            {profile.role === "admin" && <ActionButton action={deleteCustomer.bind(null, r.id)} confirm={`Xóa khách hàng “${r.name}”? Khách hàng đã có báo giá/cơ hội thì không xóa được.`} done="Đã xóa khách hàng" className="btn-outline px-2.5 hover:text-danger" aria-label="Xóa khách hàng"><Trash2 className="w-4 h-4" /><span className="lg:sr-only">Xóa</span></ActionButton>}
          </> },
        ]}
      />
    </>
  );
}
