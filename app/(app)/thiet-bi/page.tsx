import Link from "next/link";
import { Building2, Cpu, ExternalLink, Globe, MapPin, Navigation, Pencil, Phone, Plus, Printer, QrCode, RefreshCw, Trash2 } from "lucide-react";
import { GeoInputs } from "./GeoInputs";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Field, Modal } from "@/components/forms";
import { QrImage } from "@/components/QrImage";
import { DataTable, DeviceImage } from "@/components/ui";
import { catalog, catalogFor, catalogImage, categories, type CatalogItem, type Category } from "@/lib/catalog";
import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Customer, Device } from "@/lib/types";
import { deleteCustomer, deleteDevice, rotateToken, saveCustomer, saveDevice } from "./actions";

function DeviceFields({ d, customers, preset }: { d?: Device; customers: { id: string; name: string }[]; preset?: CatalogItem }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label="Mã thiết bị *"><input name="code" required defaultValue={d?.code} className="input font-mono" placeholder="VD: TB-0007" /></Field>
      <Field label="Tên thiết bị *"><input name="name" required defaultValue={d?.name ?? preset?.title} className="input" /></Field>
      <Field label="Dòng máy (ảnh + mẫu bảo dưỡng)">
        <select name="catalog_id" defaultValue={d?.catalog_id ?? preset?.id ?? catalogFor(d ?? {})?.id ?? ""} className="input">
          <option value="">— Khác / không có trong danh mục —</option>
          {(Object.keys(categories) as Category[]).map((k) => (
            <optgroup key={k} label={categories[k].label}>{catalog.filter((c) => c.category === k).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
          ))}
        </select>
      </Field>
      <Field label="Model"><input name="model" defaultValue={d?.model ?? preset?.code ?? ""} className="input" /></Field>
      <Field label="Số serial"><input name="serial" defaultValue={d?.serial ?? ""} className="input font-mono" /></Field>
      <Field label="Khách hàng">
        <select name="customer_id" defaultValue={d?.customer_id ?? ""} className="input">
          <option value="">— Chọn —</option>
          {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </Field>
      <Field label="Vị trí"><input name="location" defaultValue={d?.location ?? ""} className="input" /></Field>
    </div>
  );
}

function CustomerFields({ c }: { c?: Customer }) {
  return (
    <>
      <Field label="Tên khách hàng *"><input name="name" required defaultValue={c?.name} className="input" /></Field>
      <Field label="Địa chỉ"><input name="address" defaultValue={c?.address ?? ""} className="input" /></Field>
      <div className="grid sm:grid-cols-2 gap-3">
        <Field label="Người liên hệ"><input name="contact_name" defaultValue={c?.contact_name ?? ""} className="input" /></Field>
        <Field label="Điện thoại"><input name="phone" defaultValue={c?.phone ?? ""} className="input" /></Field>
      </div>
      <GeoInputs lat={c?.lat ?? null} lng={c?.lng ?? null} radius={c?.radius_m ?? 600} />
    </>
  );
}

export default async function DevicesPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab, q } = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const term = q?.replace(/[,()%*]/g, " ").trim();
  const isCustomers = tab === "khach-hang";
  const isModels = tab === "dong-may";

  let cq = supabase.from("customers").select("*").order("name");
  if (isCustomers && term) cq = cq.or(`name.ilike.%${term}%,address.ilike.%${term}%,contact_name.ilike.%${term}%`);
  let dq = supabase.from("devices").select("*, customers(name)").order("code");
  if (!isCustomers && term) dq = dq.or(`code.ilike.%${term}%,name.ilike.%${term}%,serial.ilike.%${term}%`);
  const [{ data: customers }, { data: devices }] = await Promise.all([cq, isCustomers || isModels ? { data: [] } : dq]);
  const allCustomers = customers ?? [];

  // Nút gạt Thiết bị / Khách hàng
  const seg = (on: boolean) => `flex-1 text-center py-2 rounded-lg text-sm font-semibold transition ${on ? "bg-surface text-primary shadow-sm" : "text-muted"}`;
  const tabs = (
    <div className="flex p-1 bg-soft rounded-xl mb-3 lg:max-w-md" role="tablist">
      <Link href="/thiet-bi" className={seg(!isCustomers && !isModels)} role="tab" aria-selected={!isCustomers && !isModels}>Thiết bị</Link>
      <Link href="/thiet-bi?tab=dong-may" className={seg(isModels)} role="tab" aria-selected={isModels}>Dòng máy</Link>
      <Link href="/thiet-bi?tab=khach-hang" className={seg(isCustomers)} role="tab" aria-selected={isCustomers}>Khách hàng</Link>
    </div>
  );

  // Tab Dòng máy: danh mục máy xét nghiệm theo loại (ảnh, hãng, xuất xứ, thông số), thêm nhanh thành thiết bị
  if (isModels) {
    const k = term?.toLowerCase();
    const list = k ? catalog.filter((c) => `${c.title} ${c.brand} ${c.code}`.toLowerCase().includes(k)) : catalog;
    return (
      <>
        <PageHeader title="Dòng máy" />
        {tabs}
        <ListToolbar key="tb" search="Tìm tên máy, hãng..." />
        {!list.length && <p className="card p-6 text-sm text-muted text-center">Không có dòng máy khớp từ khóa.</p>}
        {(Object.keys(categories) as Category[]).map((cat) => {
          const items = list.filter((c) => c.category === cat);
          if (!items.length) return null;
          return (
            <section key={cat} className="mb-5">
              <h2 className="text-[17px] font-semibold mb-2.5">Máy xét nghiệm {categories[cat].label.replace(/^Máy /, "")} <span className="text-sm font-normal text-muted">· {items.length} máy · bảo dưỡng {categories[cat].interval} tháng/lần</span></h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {items.map((c) => (
                  <article key={c.id} className="card p-2.5 sm:p-3 flex flex-col">
                    <div className="relative aspect-square rounded-xl bg-white border border-line overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={catalogImage(c.id)} alt={c.title} loading="lazy" className="w-full h-full object-contain p-3" />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-surface border border-line text-xs font-medium">{c.brand}</span>
                    </div>
                    <h3 className="text-sm font-semibold leading-snug mt-2.5">{c.title}</h3>
                    <p className="text-xs text-muted mt-0.5 flex items-center gap-1"><Globe className="w-3.5 h-3.5" />Xuất xứ: {c.origin}</p>
                    <p className="text-xs text-muted mt-1.5 leading-snug flex-1">{c.summary}</p>
                    <div className="flex gap-1.5 mt-2.5">
                      {staff && (
                        <Modal title={`Thêm thiết bị · ${c.name}`} triggerClassName="btn-primary flex-1 px-2" label="Thêm vào thiết bị" trigger={<><Plus className="w-4 h-4" />Thêm</>}>
                          <ActionForm action={saveDevice.bind(null, null)} done="Đã thêm thiết bị"><DeviceFields customers={allCustomers} preset={c} /></ActionForm>
                        </Modal>
                      )}
                      <a href={c.url} target="_blank" rel="noreferrer" className={`btn-outline px-2.5 ${staff ? "" : "flex-1"}`} aria-label={`Xem ${c.name} trên thietbiytegroup.com`}><ExternalLink className="w-4 h-4" />{!staff && "Chi tiết"}</a>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          );
        })}
      </>
    );
  }
  // Nhãn chữ của nút thao tác: ẩn trong bảng máy tính (chỉ icon), hiện trong menu ⋯
  const L = ({ children }: { children: string }) => <span className="lg:sr-only">{children}</span>;

  if (isCustomers) {
    return (
      <>
        <PageHeader
          title="Thiết bị & Mã QR"
          actions={staff && (
            <Modal title="Thêm khách hàng" triggerClassName="fab" label="Thêm khách hàng" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm khách hàng</span></>}>
              <ActionForm action={saveCustomer.bind(null, null)} done="Đã thêm khách hàng"><CustomerFields /></ActionForm>
            </Modal>
          )}
        />
        {tabs}
        <ListToolbar key="kh" search="Tìm tên, địa chỉ, người liên hệ..." />
        <DataTable
          rows={allCustomers as Customer[]}
          empty={term ? "Không có khách hàng khớp từ khóa. Thử từ khác hoặc xóa ô tìm." : "Chưa có khách hàng. Bấm Thêm khách hàng để tạo mới."}
          columns={[
            { header: "Khách hàng", cell: (c) => <span className="font-semibold wrap-break-word">{c.name}</span> },
            { header: "Địa chỉ", icon: MapPin, cell: (c) => <span className="wrap-break-word">{c.address ?? "—"}</span> },
            { header: "Liên hệ", icon: Phone, cell: (c) => <span className="wrap-break-word">{c.contact_name ?? "—"}{c.phone && <span className="text-subtle"> · {c.phone}</span>}</span> },
            {
              header: "Vị trí check-in", icon: Navigation, cell: (c) => c.lat != null
                ? <a href={`https://www.google.com/maps?q=${c.lat},${c.lng}`} target="_blank" rel="noreferrer" className="text-primary hover:underline">Bán kính {c.radius_m} m</a>
                : <span className="text-amber-700">Chưa đặt – không giới hạn</span>,
            },
            ...(staff ? [{
              header: "Thao tác", cell: (c: Customer) => (
                <>
                  <Modal title="Sửa khách hàng" triggerClassName="btn-outline px-2.5" label="Sửa" trigger={<><Pencil className="w-4 h-4" /><L>Sửa</L></>}>
                    <ActionForm action={saveCustomer.bind(null, c.id)}><CustomerFields c={c} /></ActionForm>
                  </Modal>
                  <ActionButton action={deleteCustomer.bind(null, c.id)} confirm={`Xóa khách hàng ${c.name}?`} done="Đã xóa khách hàng" className="btn-outline px-2.5 text-danger"><Trash2 className="w-4 h-4" /><L>Xóa</L></ActionButton>
                </>
              ),
            }] : []),
          ]}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Thiết bị & Mã QR"
        actions={staff && (
          <>
            <button form="print-form" className="btn-outline hidden lg:inline-flex"><Printer className="w-4 h-4" />In tem đã chọn</button>
            <Modal title="Thêm thiết bị" triggerClassName="fab" label="Thêm thiết bị" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm thiết bị</span></>}>
              <ActionForm action={saveDevice.bind(null, null)} done="Đã thêm thiết bị"><DeviceFields customers={allCustomers} /></ActionForm>
            </Modal>
          </>
        )}
      />
      {tabs}
      <form id="print-form" action="/thiet-bi/tem" target="_blank" />
      <ListToolbar key="tb" search="Tìm mã, tên, serial..." />
      <DataTable
        rows={(devices ?? []) as Device[]}
        empty={term ? "Không có thiết bị khớp từ khóa. Thử từ khác hoặc xóa ô tìm." : "Chưa có thiết bị. Bấm Thêm thiết bị để tạo mới và in tem QR."}
        columns={[
          {
            header: "Thiết bị", cell: (d) => (
              <div className="flex items-start gap-2.5">
                {staff && <input type="checkbox" name="ids" value={d.id} form="print-form" className="hidden lg:block mt-1 accent-primary w-4 h-4" aria-label={`Chọn in tem ${d.code}`} />}
                <DeviceImage d={d} /><Link href={`/thiet-bi/${d.id}`} className="min-w-0 hover:text-primary"><span className="font-mono text-[13px] text-primary wrap-anywhere">{d.code}</span><p className="font-semibold wrap-break-word">{d.name}</p></Link>
              </div>
            ),
          },
          { header: "Model / Serial", icon: Cpu, cell: (d) => <span className="wrap-break-word">{d.model ?? "—"}{d.serial && <span className="font-mono text-subtle wrap-anywhere"> · {d.serial}</span>}</span> },
          { header: "Khách hàng / Vị trí", icon: Building2, cell: (d) => <span className="wrap-break-word">{d.customers?.name ?? "—"}{d.location && <span className="text-subtle"> · {d.location}</span>}</span> },
          {
            header: "Thao tác", cell: (d) => (
              <>
                <Modal title={`Mã QR · ${d.code}`} triggerClassName="btn-outline px-2.5" label="Xem mã QR" trigger={<><QrCode className="w-4 h-4" /><L>Xem mã QR</L></>}>
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="p-3 bg-white rounded-2xl"><QrImage token={d.qr_token} size={220} /></div>
                    <p className="font-semibold wrap-break-word">{d.name}</p>
                    {staff && <Link href={`/thiet-bi/tem?ids=${d.id}`} target="_blank" className="btn-primary"><Printer className="w-4 h-4" />In tem</Link>}
                  </div>
                </Modal>
                {staff && (
                  <>
                    <Link href={`/thiet-bi/tem?ids=${d.id}`} target="_blank" className="btn-outline px-2.5 lg:hidden"><Printer className="w-4 h-4" />In tem</Link>
                    <Modal title="Sửa thiết bị" triggerClassName="btn-outline px-2.5" label="Sửa" trigger={<><Pencil className="w-4 h-4" /><L>Sửa</L></>}>
                      <ActionForm action={saveDevice.bind(null, d.id)}><DeviceFields d={d} customers={allCustomers} /></ActionForm>
                    </Modal>
                    <ActionButton action={rotateToken.bind(null, d.id)} confirm={`Tạo mã QR mới cho ${d.code}? Tem cũ sẽ không quét được nữa.`} done="Đã tạo mã QR mới" className="btn-outline px-2.5"><RefreshCw className="w-4 h-4" /><L>Tạo lại mã QR</L></ActionButton>
                    <ActionButton action={deleteDevice.bind(null, d.id)} confirm={`Xóa thiết bị ${d.code}?`} done="Đã xóa thiết bị" className="btn-outline px-2.5 text-danger"><Trash2 className="w-4 h-4" /><L>Xóa</L></ActionButton>
                  </>
                )}
              </>
            ),
          },
        ]}
      />
    </>
  );
}
