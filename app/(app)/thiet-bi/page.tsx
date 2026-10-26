import Link from "next/link";
import { MapPin, Pencil, Plus, Printer, QrCode, RefreshCw, Search, Trash2 } from "lucide-react";
import { GeoInputs } from "./GeoInputs";
import { PageHeader } from "@/components/PageHeader";
import { ActionButton, ActionForm, Field, Modal } from "@/components/forms";
import { QrImage } from "@/components/QrImage";
import { DataTable } from "@/components/ui";
import { getProfile, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Customer, Device } from "@/lib/types";
import { deleteCustomer, deleteDevice, rotateToken, saveCustomer, saveDevice } from "./actions";

function DeviceFields({ d, customers }: { d?: Device; customers: { id: string; name: string }[] }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <Field label="Mã thiết bị *"><input name="code" required defaultValue={d?.code} className="input font-mono" placeholder="TB-0007" /></Field>
      <Field label="Tên thiết bị *"><input name="name" required defaultValue={d?.name} className="input" /></Field>
      <Field label="Model"><input name="model" defaultValue={d?.model ?? ""} className="input" /></Field>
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
      <GeoInputs lat={c?.lat ?? null} lng={c?.lng ?? null} radius={c?.radius_m ?? 300} />
    </>
  );
}

export default async function DevicesPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { tab, q } = await searchParams;
  const profile = await getProfile();
  const staff = isStaff(profile.role);
  const supabase = await createClient();
  const { data: customers } = await supabase.from("customers").select("*").order("name");
  const tabCls = (on: boolean) => `px-3 py-2.5 border-b-2 text-sm font-medium ${on ? "border-[#0e7c86] text-[#0e7c86] font-semibold" : "border-transparent text-[#64748b] hover:text-[#191c1e]"}`;
  const tabs = (
    <nav className="flex gap-2 border-b border-[#e2e8f0] mb-4">
      <Link href="/thiet-bi" className={tabCls(tab !== "khach-hang")}>Thiết bị</Link>
      <Link href="/thiet-bi?tab=khach-hang" className={tabCls(tab === "khach-hang")}>Khách hàng ({customers?.length ?? 0})</Link>
    </nav>
  );

  if (tab === "khach-hang") {
    return (
      <>
        <PageHeader
          title="Thiết bị & Mã QR"
          subtitle="Khách hàng sở hữu thiết bị"
          actions={staff && (
            <Modal title="Thêm khách hàng" trigger={<><Plus className="w-4 h-4" />Thêm khách hàng</>}>
              <ActionForm action={saveCustomer.bind(null, null)}><CustomerFields /></ActionForm>
            </Modal>
          )}
        />
        {tabs}
        <DataTable
          rows={(customers ?? []) as Customer[]}
          empty="Chưa có khách hàng"
          columns={[
            { header: "Khách hàng", cell: (c) => <span className="font-semibold">{c.name}</span> },
            { header: "Địa chỉ", cell: (c) => c.address ?? "—" },
            { header: "Liên hệ", cell: (c) => <>{c.contact_name ?? "—"}<p className="text-xs text-[#64748b]">{c.phone}</p></> },
            {
              header: "Vị trí check-in", cell: (c) => c.lat != null
                ? <a href={`https://www.google.com/maps?q=${c.lat},${c.lng}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[#0e7c86] hover:underline"><MapPin className="w-3.5 h-3.5" />Bán kính {c.radius_m} m</a>
                : <span className="text-xs text-amber-700">Chưa đặt – không giới hạn</span>,
            },
            ...(staff ? [{
              header: "Thao tác", cell: (c: Customer) => (
                <div className="flex gap-1.5">
                  <Modal title="Sửa khách hàng" triggerClassName="btn-outline px-2" trigger={<Pencil className="w-4 h-4" aria-label="Sửa" />}>
                    <ActionForm action={saveCustomer.bind(null, c.id)}><CustomerFields c={c} /></ActionForm>
                  </Modal>
                  <ActionButton action={deleteCustomer.bind(null, c.id)} confirm={`Xóa khách hàng ${c.name}?`} className="btn-outline px-2 text-rose-700"><Trash2 className="w-4 h-4" aria-label="Xóa" /></ActionButton>
                </div>
              ),
            }] : []),
          ]}
        />
      </>
    );
  }

  let query = supabase.from("devices").select("*, customers(name)").order("code");
  const term = q?.replace(/[,()%*]/g, " ").trim();
  if (term) query = query.or(`code.ilike.%${term}%,name.ilike.%${term}%,serial.ilike.%${term}%`);
  const { data: devices } = await query;

  return (
    <>
      <PageHeader
        title="Thiết bị & Mã QR"
        subtitle="Mỗi thiết bị có một mã QR ngẫu nhiên, dán tem để KTV check-in/check-out"
        actions={staff && (
          <>
            <button form="print-form" className="btn-outline"><Printer className="w-4 h-4" />In tem đã chọn</button>
            <Modal title="Thêm thiết bị" trigger={<><Plus className="w-4 h-4" />Thêm thiết bị</>}>
              <ActionForm action={saveDevice.bind(null, null)}><DeviceFields customers={customers ?? []} /></ActionForm>
            </Modal>
          </>
        )}
      />
      {tabs}
      <form id="print-form" action="/thiet-bi/tem" target="_blank" />
      <form className="card p-3 mb-4 flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-[#94a3b8]" />
          <input name="q" defaultValue={q} placeholder="Tìm theo mã, tên, serial..." className="input pl-9" />
        </div>
        <button className="btn-outline">Tìm</button>
      </form>
      <DataTable
        rows={(devices ?? []) as Device[]}
        empty="Chưa có thiết bị"
        columns={[
          {
            header: "Thiết bị", cell: (d) => (
              <div className="flex items-start gap-2.5">
                {staff && <input type="checkbox" name="ids" value={d.id} form="print-form" className="mt-1 accent-[#0e7c86]" aria-label={`Chọn in tem ${d.code}`} />}
                <div><span className="font-mono text-xs bg-[#ddfbff] text-[#00626a] px-1.5 py-0.5 rounded">{d.code}</span><p className="font-semibold mt-1">{d.name}</p></div>
              </div>
            ),
          },
          { header: "Model / Serial", cell: (d) => <>{d.model ?? "—"}<p className="text-xs font-mono text-[#64748b]">{d.serial}</p></> },
          { header: "Khách hàng / Vị trí", cell: (d) => <>{d.customers?.name ?? "—"}<p className="text-xs text-[#64748b]">{d.location}</p></> },
          {
            header: "Thao tác", cell: (d) => (
              <div className="flex flex-wrap gap-1.5">
                <Modal title={`Mã QR · ${d.code}`} triggerClassName="btn-outline px-2" trigger={<QrCode className="w-4 h-4" aria-label="Xem QR" />}>
                  <div className="flex flex-col items-center gap-3 text-center">
                    <QrImage token={d.qr_token} size={220} />
                    <p className="font-semibold">{d.name}</p>
                    {staff && <Link href={`/thiet-bi/tem?ids=${d.id}`} target="_blank" className="btn-primary"><Printer className="w-4 h-4" />In tem</Link>}
                  </div>
                </Modal>
                {staff && (
                  <>
                    <Modal title="Sửa thiết bị" triggerClassName="btn-outline px-2" trigger={<Pencil className="w-4 h-4" aria-label="Sửa" />}>
                      <ActionForm action={saveDevice.bind(null, d.id)}><DeviceFields d={d} customers={customers ?? []} /></ActionForm>
                    </Modal>
                    <ActionButton action={rotateToken.bind(null, d.id)} confirm={`Tạo mã QR mới cho ${d.code}? Tem cũ sẽ không quét được nữa.`} className="btn-outline px-2">
                      <RefreshCw className="w-4 h-4" aria-label="Tạo lại mã QR" />
                    </ActionButton>
                    <ActionButton action={deleteDevice.bind(null, d.id)} confirm={`Xóa thiết bị ${d.code}?`} className="btn-outline px-2 text-rose-700">
                      <Trash2 className="w-4 h-4" aria-label="Xóa" />
                    </ActionButton>
                  </>
                )}
              </div>
            ),
          },
        ]}
      />
    </>
  );
}
