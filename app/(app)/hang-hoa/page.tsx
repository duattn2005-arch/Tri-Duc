import { likeTerm } from "@/lib/search";
import { redirect } from "next/navigation";
import { Pencil, Plus, Ruler } from "lucide-react";
import { ListExport } from "@/components/ListExport";
import { ListToolbar } from "@/components/ListToolbar";
import { ExcelImport } from "@/components/records/ExcelImport";
import { PageHeader } from "@/components/PageHeader";
import { ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { canSell, getProfile, isSalesLead, isStockKeeper } from "@/lib/auth";
import { fmtVND, productKindLabel, vatOptions } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { saveProduct } from "./actions";

type P = { id: string; code: string; name: string; kind: string; unit: string; description: string | null; price: number; vat_rate: number | null; active: boolean };

function Fields({ p }: { p?: P }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <label className="block"><span className="label">Mã hàng *</span><input name="code" defaultValue={p?.code} required className="input uppercase" /></label>
      <label className="block"><span className="label">Loại</span>
        <select name="kind" defaultValue={p?.kind ?? "linh_kien"} className="input">{Object.entries(productKindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </label>
      <label className="block sm:col-span-2"><span className="label">Tên thiết bị / linh kiện / dịch vụ *</span><input name="name" defaultValue={p?.name} required className="input" /></label>
      <label className="block sm:col-span-2"><span className="label">Mô tả, quy cách (in dưới tên trên báo giá)</span><textarea name="description" defaultValue={p?.description ?? ""} rows={4} className="input" placeholder={"Model: ...\nHãng sản xuất: ...\nNước sản xuất: ..."} /></label>
      <label className="block"><span className="label">Đơn vị tính *</span><input name="unit" defaultValue={p?.unit ?? "Cái"} required className="input" /></label>
      <label className="block"><span className="label">Đơn giá (VNĐ)</span><input name="price" defaultValue={p ? Number(p.price).toLocaleString("vi-VN") : ""} inputMode="numeric" className="input text-right tabular-nums" /></label>
      <label className="block"><span className="label">Thuế VAT</span>
        <select name="vat_rate" defaultValue={p?.vat_rate == null ? "" : String(Number(p.vat_rate))} className="input">{vatOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
      </label>
      <label className="block"><span className="label">Trạng thái</span>
        <select name="active" defaultValue={p?.active === false ? "off" : "on"} className="input"><option value="on">Đang kinh doanh</option><option value="off">Ngừng kinh doanh</option></select>
      </label>
    </div>
  );
}

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; loai?: string }> }) {
  const { q, loai } = await searchParams;
  const profile = await getProfile();
  if (!canSell(profile.role) && !isStockKeeper(profile.role)) redirect("/");
  const lead = isSalesLead(profile.role) || isStockKeeper(profile.role);
  const supabase = await createClient();
  let query = supabase.from("product_services").select("*").order("active", { ascending: false }).order("kind").order("name").limit(1000);
  const term = q?.replace(/[,()%*]/g, " ").trim();
  const like = term ? likeTerm(term) : "";
  if (term) query = query.or(`name.ilike.%${like}%,code.ilike.%${like}%,description.ilike.%${like}%`);
  if (loai && loai in productKindLabel) query = query.eq("kind", loai);
  const rows = ((await query).data ?? []) as P[];
  const header = ["Mã hàng", "Tên hàng", "Loại", "ĐVT", "Đơn giá", "VAT (%)", "Trạng thái"];
  const table = rows.map((p) => [p.code, p.name, productKindLabel[p.kind] ?? p.kind, p.unit, Number(p.price), p.vat_rate == null ? "" : Number(p.vat_rate), p.active ? "Đang kinh doanh" : "Ngừng"]);

  return (
    <>
      <PageHeader
        title="Hàng hóa & dịch vụ"
        subtitle={lead ? "Dùng cho báo giá và kho" : "Chỉ xem"}
        actions={<>
          <ListExport title="Danh mục hàng hóa & dịch vụ" header={header} rows={table} fileName="Danh-muc-hang-hoa" />
          {isSalesLead(profile.role) && <ExcelImport resKey="products" labels={["Mã hàng *", "Tên hàng *", "Loại", "Đơn vị tính", "Đơn giá", "VAT (%)", "Mô tả, quy cách"]} fileName="Mau-hang-hoa.xlsx" />}
          {lead && (
            <Modal title="Thêm hàng hóa / dịch vụ" triggerClassName="fab" label="Thêm hàng hóa" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm hàng hóa</span></>}>
              <ActionForm action={saveProduct.bind(null, null)} submit="Thêm" done="Đã thêm vào danh mục"><Fields /></ActionForm>
            </Modal>
          )}
        </>}
      />
      <ListToolbar
        search="Tìm mã, tên, quy cách…"
        active={loai ? 1 : 0}
        filters={
          <label className="block"><span className="label">Loại</span>
            <select name="loai" defaultValue={loai ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(productKindLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
        }
      />
      <DataTable
        rows={rows}
        empty={term || loai ? "Không có mục phù hợp" : lead ? "Danh mục trống. Bấm “Thêm hàng hóa” để bắt đầu." : "Danh mục trống. Nhờ trưởng bộ phận kinh doanh thêm hàng hóa."}
        columns={[
          { header: "Mã", className: "whitespace-nowrap", cell: (p) => <span className="font-mono text-[13px] text-primary">{p.code}</span> },
          { header: "Hàng hóa / dịch vụ", className: "min-w-[200px]", cell: (p) => <span className={`font-semibold ${p.active ? "" : "opacity-60"}`}>{p.name}</span> },
          { header: "Mô tả, quy cách", mobile: "hide", className: "min-w-[200px]", cell: (p) => p.description ? <span className="text-xs text-muted whitespace-pre-line">{p.description}</span> : <span className="text-subtle">—</span> },
          { header: "Loại", mobile: "badge", cell: (p) => <>
            <Pill className="bg-primary-soft text-primary-strong border-primary-line">{productKindLabel[p.kind] ?? p.kind}</Pill>
            {!p.active && <Pill className="bg-slate-100 text-slate-600 border-slate-200">Ngừng kinh doanh</Pill>}
          </> },
          { header: "ĐVT", icon: Ruler, cell: (p) => p.unit },
          { header: "Đơn giá", className: "text-right whitespace-nowrap", cell: (p) => <span className="font-semibold tabular-nums">{fmtVND(p.price)}</span> },
          { header: "VAT", mobile: "badge", cell: (p) => <span className="text-xs text-muted whitespace-nowrap">VAT {p.vat_rate == null ? "không tính thêm" : `${Number(p.vat_rate)}%`}</span> },
          ...(lead ? [{ header: "Thao tác", cell: (p: P) => (
            <Modal title="Sửa hàng hóa / dịch vụ" triggerClassName="btn-outline px-2.5" label="Sửa" trigger={<><Pencil className="w-4 h-4" /><span className="lg:sr-only">Sửa</span></>}>
              <ActionForm action={saveProduct.bind(null, p.id)}><Fields p={p} /></ActionForm>
            </Modal>
          ) }] : []),
        ]}
      />
    </>
  );
}
