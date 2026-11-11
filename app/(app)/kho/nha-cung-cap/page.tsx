import { redirect } from "next/navigation";
import { ArrowDownToLine, Ban, Building2, CircleCheck, Files, MapPin, Package, PackageSearch, Pencil, Phone, PieChart, Plus, ShoppingCart, Tags, UserRound } from "lucide-react";
import { brand } from "@/config/brand";
import { FilterChips, hrefWith } from "@/components/FilterChips";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { HeroBanner, MiniStat, StatTile } from "@/components/StatTiles";
import { ActionForm, Modal } from "@/components/forms";
import { Card, DataTable, Pill } from "@/components/ui";
import { canStock, getProfile, isStockKeeper } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtShortVND, fmtVND } from "@/lib/sales";
import { loadStock, loadSuppliers, type Supplier } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { GroupDonut } from "../Charts";
import { saveSupplier } from "../actions";

type Params = { q?: string; trang_thai?: string };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const statusLabel: Record<string, string> = { dang: "Đang giao dịch", ngung: "Ngừng giao dịch", can_dat: "Có hàng cần đặt" };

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

export default async function SuppliersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { q, trang_thai } = params;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const keeper = isStockKeeper(profile.role);
  const today = dayKey(new Date());
  const from = new Date(Date.parse(today) - 365 * 864e5).toISOString().slice(0, 10);
  const supabase = await createClient();
  const [all, stock, { data: ins }] = await Promise.all([
    loadSuppliers(), loadStock(today),
    // shortcut: tối đa 5000 phiếu nhập/12 tháng; vượt mức thì cộng phía DB
    supabase.from("stock_docs").select("supplier_id, total").eq("kind", "in").gte("doc_date", from).limit(5000),
  ]);
  const items = new Map<string, number>(), low = new Map<string, number>(), value = new Map<string, number>(), docs = new Map<string, number>();
  const add = (m: Map<string, number>, k: string | null, n: number) => k && m.set(k, (m.get(k) ?? 0) + n);
  stock.forEach((i) => { add(items, i.supplier_id, 1); if (i.below) add(low, i.supplier_id, 1); });
  ((ins ?? []) as { supplier_id: string | null; total: number }[]).forEach((d) => { add(value, d.supplier_id, Number(d.total)); add(docs, d.supplier_id, 1); });

  const term = q ? fold(q) : "";
  const rows = all.filter((s) => (!term || fold(`${s.code} ${s.name} ${s.contact_name ?? ""} ${s.phone ?? ""} ${s.tax_code ?? ""}`).includes(term))
    && (trang_thai !== "dang" || s.active) && (trang_thai !== "ngung" || !s.active) && (trang_thai !== "can_dat" || (low.get(s.id) ?? 0) > 0));
  const active = all.filter((s) => s.active).length;
  const needOrder = all.filter((s) => (low.get(s.id) ?? 0) > 0).length;
  const assigned = stock.filter((i) => i.supplier_id && all.some((s) => s.id === i.supplier_id)).length;
  const totalIn = [...value.values()].reduce((a, b) => a + b, 0);
  const byValue = all.map((s) => ({ label: s.name, value: value.get(s.id) ?? 0 })).filter((g) => g.value).sort((a, b) => b.value - a.value);
  const byItems = all.map((s) => ({ label: s.name, value: items.get(s.id) ?? 0 })).filter((g) => g.value).sort((a, b) => b.value - a.value);
  const link = (patch: Partial<Params>) => hrefWith("/kho/nha-cung-cap", params, patch);

  const header = ["Mã NCC", "Nhà cung cấp", "Mã số thuế", "Người liên hệ", "Điện thoại", "Email", "Địa chỉ", "Số mặt hàng", "Mã cần đặt", "Giá trị nhập 12 tháng", "Trạng thái"];
  const table = rows.map((s) => [s.code, s.name, s.tax_code ?? "", s.contact_name ?? "", s.phone ?? "", s.email ?? "", s.address ?? "", items.get(s.id) ?? 0, low.get(s.id) ?? 0, Math.round(value.get(s.id) ?? 0), s.active ? "Đang giao dịch" : "Ngừng giao dịch"]);

  return (
    <>
      <PageHeader
        title="Nhà cung cấp"
        subtitle="Nơi mua hàng; dùng khi lập phiếu nhập và gom đề nghị đặt hàng"
        actions={<>
          <PrintPreview title="Danh sách nhà cung cấp" subtitle={`Ngày ${today.split("-").reverse().join("/")}`} header={header} rows={table} fileName={`Nha-cung-cap-${today}`} />
          <ExportExcel fileName={`Nha-cung-cap-${today}.xlsx`} header={header} rows={table} />
          {keeper && (
            <Modal title="Thêm nhà cung cấp" triggerClassName="fab" label="Thêm nhà cung cấp" trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm nhà cung cấp</span></>}>
              <ActionForm action={saveSupplier.bind(null, null)} submit="Thêm" done="Đã thêm nhà cung cấp" resetOnSuccess><Fields /></ActionForm>
            </Modal>
          )}
        </>}
      />
      <HeroBanner
        title={brand.companyName}
        badge="NHÀ CUNG CẤP"
        sub={<><b className="text-white">{all.length}</b> nhà cung cấp · {active} đang giao dịch · {assigned}/{stock.length} mặt hàng đã gán nơi mua</>}
        statLabel="Giá trị nhập 12 tháng"
        statValue={fmtVND(totalIn)}
        statNote={`${[...docs.values()].reduce((a, b) => a + b, 0)} phiếu nhập`}
        percent={stock.length ? Math.round((assigned / stock.length) * 100) : 0}
        percentLabel="đã gán"
      />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-3 sm:mb-4">
        <StatTile label="Tổng nhà cung cấp" value={all.length} note="Đã khai báo" icon={Building2} tone="from-cyan-600 to-sky-500" href={link({ trang_thai: undefined })} />
        <StatTile label="Đang giao dịch" value={active} note={all.length ? `${Math.round((active / all.length) * 100)}% số nhà cung cấp` : "Chưa có nhà cung cấp"} icon={CircleCheck} tone="from-emerald-600 to-teal-500" href={link({ trang_thai: "dang" })} />
        <StatTile label="Có hàng cần đặt" value={needOrder} note={needOrder ? "Có mã dưới tồn tối thiểu" : "Không nơi nào cần đặt"} icon={ShoppingCart} tone="from-amber-500 to-orange-500" href={link({ trang_thai: "can_dat" })} />
        <StatTile label="Ngừng giao dịch" value={all.length - active} note={all.length - active ? "Không hiện khi lập phiếu nhập" : "Không có nơi nào ngừng"} icon={Ban} tone="from-rose-600 to-pink-500" href={link({ trang_thai: "ngung" })} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Giá trị nhập 12 tháng" value={fmtShortVND(totalIn)} note="Tổng các phiếu nhập" icon={ArrowDownToLine} tone="primary" href="/kho/phieu?loai=in" />
        <MiniStat label="Phiếu nhập 12 tháng" value={[...docs.values()].reduce((a, b) => a + b, 0)} note="Từ các nhà cung cấp" icon={Files} tone="violet" href="/kho/phieu?loai=in" />
        <MiniStat label="Mặt hàng đã gán" value={assigned} note="Có nơi mua thường xuyên" icon={Package} tone="emerald" href="/kho/ton-kho" />
        <MiniStat label="Mặt hàng chưa gán" value={stock.length - assigned} note="Gán ở nút Định mức (Tồn kho)" icon={PackageSearch} tone="amber" href="/kho/ton-kho" alert={stock.length - assigned > 0} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4 mb-4">
        <Card title="Giá trị nhập 12 tháng theo nhà cung cấp" icon={PieChart}><GroupDonut groups={byValue} caption="giá trị nhập" empty="Chưa có phiếu nhập trong 12 tháng" /></Card>
        <Card title="Số mặt hàng theo nhà cung cấp" icon={Tags}><GroupDonut groups={byItems} count caption="mặt hàng" empty="Chưa gán mặt hàng cho nhà cung cấp nào" /></Card>
      </div>
      <ListToolbar
        search="Tìm tên, mã, người liên hệ, điện thoại, MST…"
        active={trang_thai ? 1 : 0}
        filters={
          <label className="block"><span className="label">Trạng thái</span>
            <select name="trang_thai" defaultValue={trang_thai ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
        }
      />
      <FilterChips chips={[
        q && { label: `Tìm: ${q}`, href: link({ q: undefined }) },
        trang_thai && { label: statusLabel[trang_thai] ?? trang_thai, href: link({ trang_thai: undefined }) },
      ]} />
      <p className="text-xs text-muted mb-2">Hiển thị <b className="text-fg">{rows.length}</b> / {all.length} nhà cung cấp</p>
      <DataTable
        rows={rows}
        tone={(s) => ((low.get(s.id) ?? 0) > 0 ? "warn" : null)}
        empty={all.length ? "Không có nhà cung cấp phù hợp" : keeper ? "Chưa có nhà cung cấp. Bấm “Thêm nhà cung cấp” để bắt đầu." : "Chưa có nhà cung cấp"}
        columns={[
          { header: "Nhà cung cấp", cell: (s) => <span className={s.active ? "" : "opacity-60"}><span className="block font-semibold leading-snug">{s.name}</span><span className="font-mono text-xs text-muted">{s.code}{s.tax_code && ` · MST ${s.tax_code}`}</span></span> },
          { header: "Liên hệ", icon: UserRound, cell: (s) => s.contact_name ?? <span className="text-subtle">—</span> },
          { header: "Điện thoại", icon: Phone, cell: (s) => (s.phone ? <a href={`tel:${s.phone}`} className="text-primary">{s.phone}</a> : <span className="text-subtle">—</span>) },
          { header: "Địa chỉ", icon: MapPin, mobile: "hide", cell: (s) => s.address ?? "" },
          { header: "Nhập 12 tháng", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (s) => (value.get(s.id) ? fmtVND(value.get(s.id)!) : <span className="text-subtle">—</span>) },
          { header: "Mặt hàng", mobile: "badge", cell: (s) => <>
            <Pill className="bg-primary-soft text-primary-strong border-primary-line">{items.get(s.id) ?? 0} mặt hàng</Pill>
            {(low.get(s.id) ?? 0) > 0 && <Pill className="bg-amber-50 text-amber-700 border-amber-200">{low.get(s.id)} mã cần đặt</Pill>}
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
