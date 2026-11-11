import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, ClipboardList, FilePlus2, Hourglass, PackageX, Phone, PieChart, ShoppingCart, Tags, Timer, Truck, UserX } from "lucide-react";
import { brand } from "@/config/brand";
import { FilterChips, hrefWith } from "@/components/FilterChips";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { HeroBanner, MiniStat, StatTile } from "@/components/StatTiles";
import { Card, DataTable, Empty, Pill } from "@/components/ui";
import { canStock, getProfile } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { fmtShortVND, fmtVND, productKindLabel } from "@/lib/sales";
import { daysLeftLabel, daysLeftStyle, fmtQty, loadStock, loadSuppliers, type StockItem } from "@/lib/stock";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { GroupDonut } from "../Charts";

type Params = { q?: string; tinh_trang?: string; ncc?: string };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const statusLabel: Record<string, string> = { het: "Đã hết hàng", "7ngay": "Hết trong 7 ngày", "co_ncc": "Đã gán nhà cung cấp" };

// Mặt hàng dưới tồn tối thiểu, tách riêng theo nhà cung cấp; mỗi nhóm lập phiếu nhập điền sẵn số cần đặt
export default async function ReorderPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { q, tinh_trang, ncc } = params;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const today = dayKey(new Date());
  const [stock, suppliers] = await Promise.all([loadStock(today), loadSuppliers()]);
  const all = stock.filter((i) => i.below).sort((a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
  const hasNcc = (i: StockItem) => suppliers.some((s) => s.id === i.supplier_id);
  const soon7 = (i: StockItem) => i.qty <= 0 || (i.daysLeft != null && i.daysLeft < 7);
  const term = q ? fold(q) : "";
  const low = all.filter((i) => (!term || fold(`${i.code} ${i.name}`).includes(term))
    && (tinh_trang !== "het" || i.qty <= 0) && (tinh_trang !== "7ngay" || soon7(i)) && (tinh_trang !== "co_ncc" || hasNcc(i))
    && (!ncc || (ncc === "none" ? !hasNcc(i) : i.supplier_id === ncc)));
  const groups = [...suppliers.map((s) => ({ s, items: low.filter((i) => i.supplier_id === s.id) })), { s: null, items: low.filter((i) => !hasNcc(i)) }].filter((g) => g.items.length);

  // Số trên thẻ: toàn bộ mã dưới định mức, không theo bộ lọc
  const cost = all.reduce((s, i) => s + i.need * i.cost, 0);
  const withNcc = all.filter(hasNcc).length;
  const nccCount = new Set(all.filter(hasNcc).map((i) => i.supplier_id)).size;
  const byNcc = [...suppliers.map((s) => ({ label: s.name, value: all.filter((i) => i.supplier_id === s.id).reduce((t, i) => t + i.need * i.cost, 0) })), { label: "Chưa gán nhà cung cấp", value: all.filter((i) => !hasNcc(i)).reduce((t, i) => t + i.need * i.cost, 0), color: "#94a3b8" }].filter((g) => g.value);
  const byKind = ["thiet_bi", "linh_kien", "vat_tu"].map((k) => ({ label: productKindLabel[k], value: all.filter((i) => i.kind === k).length }));
  const link = (patch: Partial<Params>) => hrefWith("/kho/dat-hang", params, patch);
  const nccName = (id?: string | null) => suppliers.find((s) => s.id === id)?.name ?? "Chưa gán nhà cung cấp";

  const header = ["Nhà cung cấp", "Mã hàng", "Tên hàng", "ĐVT", "Tồn hiện tại", "Tồn tối thiểu", "Cần đặt thêm", "Giá vốn", "Thành tiền ước tính", "Dự kiến hết"];
  const table = low.map((i) => [nccName(i.supplier_id), i.code, i.name, i.unit, i.qty, i.min_stock, i.need, i.cost, Math.round(i.need * i.cost), daysLeftLabel(i)]);

  return (
    <>
      <PageHeader
        title="Cảnh báo & đặt hàng"
        subtitle="Đề nghị đặt hàng tách riêng cho từng nhà cung cấp; số cần đặt = tồn tối thiểu − tồn hiện tại"
        actions={<>
          <PrintPreview title="Đề nghị đặt hàng" subtitle={`Ngày ${today.split("-").reverse().join("/")}`} header={header} rows={table} fileName={`De-nghi-dat-hang-${today}`} />
          <ExportExcel fileName={`De-nghi-dat-hang-${today}.xlsx`} header={header} rows={table} />
        </>}
      />
      <HeroBanner
        title={brand.companyName}
        badge="ĐẶT HÀNG"
        tone="from-orange-500 via-orange-500 to-rose-500 shadow-orange-500/20"
        sub={all.length ? <><b className="text-white">{all.length} mã</b> dưới tồn tối thiểu · {nccCount} nhà cung cấp · đặt hết cần khoảng <b className="text-white">{fmtVND(cost)}</b> (giá vốn)</> : "Không có mã nào dưới tồn tối thiểu: kho đang đủ hàng"}
        statLabel="Tiền đặt hàng ước tính"
        statValue={fmtVND(cost)}
        statNote={`${all.filter((i) => i.qty <= 0).length} mã đã hết`}
        percent={all.length ? Math.round((withNcc / all.length) * 100) : 100}
        percentLabel="có NCC"
      />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4 mb-3 sm:mb-4">
        <StatTile label="Mã cần đặt" value={all.length} note={all.length ? "Dưới tồn tối thiểu" : "Kho đang đủ hàng"} icon={ClipboardList} tone="from-cyan-600 to-sky-500" href={link({ tinh_trang: undefined, ncc: undefined })} />
        <StatTile label="Đã gán nhà cung cấp" value={withNcc} note={withNcc ? "Lập phiếu nhập được ngay" : "Chưa gán mã nào"} icon={Truck} tone="from-emerald-600 to-teal-500" href={link({ tinh_trang: "co_ncc", ncc: undefined })} />
        <StatTile label="Hết trong 7 ngày" value={all.filter(soon7).length} note="Theo tốc độ xuất 90 ngày" icon={Hourglass} tone="from-amber-500 to-orange-500" href={link({ tinh_trang: "7ngay" })} />
        <StatTile label="Đã hết hàng" value={all.filter((i) => i.qty <= 0).length} note={all.some((i) => i.qty <= 0) ? "Tồn = 0, đặt gấp" : "Không có mã nào hết hàng"} icon={PackageX} tone="from-rose-600 to-pink-500" href={link({ tinh_trang: "het" })} />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Tiền đặt ước tính" value={fmtShortVND(cost)} note="Theo giá vốn bình quân" icon={ShoppingCart} tone="primary" />
        <MiniStat label="Nhà cung cấp cần đặt" value={nccCount} note={`${suppliers.filter((s) => s.active).length} đang giao dịch`} icon={Truck} tone="violet" href="/kho/nha-cung-cap" />
        <MiniStat label="Chưa gán nhà cung cấp" value={all.length - withNcc} note="Gán ở trang Tồn kho" icon={UserX} tone="amber" href={link({ ncc: "none", tinh_trang: undefined })} alert={all.length - withNcc > 0} />
        <MiniStat label="Hết sớm nhất" value={all[0] ? daysLeftLabel(all[0]) : "—"} note={all[0] ? `${all[0].code} · ${all[0].name}` : "Không có"} icon={Timer} tone="rose" />
      </div>
      {all.length > 0 && (
        <div className="grid lg:grid-cols-2 gap-4 mb-4">
          <Card title="Tiền cần đặt theo nhà cung cấp" icon={PieChart}><GroupDonut groups={byNcc} caption="cần đặt" /></Card>
          <Card title="Số mã cần đặt theo nhóm hàng" icon={Tags}><GroupDonut groups={byKind} count caption="mã hàng" /></Card>
        </div>
      )}
      {all.length > 0 && <>
        <ListToolbar
          search="Gõ mã hoặc tên hàng…"
          active={(tinh_trang ? 1 : 0) + (ncc ? 1 : 0)}
          filters={<>
            <label className="block"><span className="label">Tình trạng</span>
              <select name="tinh_trang" defaultValue={tinh_trang ?? ""} className="input"><option value="">Tất cả mã cần đặt</option>{Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            </label>
            <label className="block"><span className="label">Nhà cung cấp</span>
              <select name="ncc" defaultValue={ncc ?? ""} className="input"><option value="">Tất cả</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}<option value="none">Chưa gán nhà cung cấp</option></select>
            </label>
          </>}
        />
        <FilterChips chips={[
          q && { label: `Tìm: ${q}`, href: link({ q: undefined }) },
          tinh_trang && { label: statusLabel[tinh_trang] ?? tinh_trang, href: link({ tinh_trang: undefined }) },
          ncc && { label: ncc === "none" ? "Chưa gán nhà cung cấp" : nccName(ncc), href: link({ ncc: undefined }) },
        ]} />
        <p className="text-xs text-muted mb-2">Hiển thị <b className="text-fg">{low.length}</b> / {all.length} mã · {groups.length} nhóm · ước tính <b className="text-fg">{fmtVND(low.reduce((s, i) => s + i.need * i.cost, 0))}</b></p>
      </>}
      {!all.length && <Empty bare action={<Link href="/kho/ton-kho" className="btn-outline"><CheckCircle2 className="w-4 h-4" />Xem tồn kho</Link>}>Kho đang đủ hàng. Đặt tồn tối thiểu cho từng mặt hàng ở trang Tồn kho để nhận cảnh báo.</Empty>}
      {all.length > 0 && !low.length && <Empty bare>Không có mã phù hợp bộ lọc</Empty>}
      <div className="space-y-4">
        {groups.map(({ s, items }) => (
          <Card
            key={s?.id ?? "none"}
            title={<span>{s ? s.name : "Chưa gán nhà cung cấp"}{s && <span className="block text-xs font-normal text-muted">{s.code}{s.contact_name && ` · Liên hệ: ${s.contact_name}`}{s.phone && <> · <a href={`tel:${s.phone}`} className="text-primary inline-flex items-center gap-1"><Phone className="w-3 h-3" />{s.phone}</a></>}</span>}</span>}
            action={s && <span className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted">{items.length} mã · <b className="text-fg tabular-nums">{fmtVND(items.reduce((t, i) => t + i.need * i.cost, 0))}</b></span>
              <Link href={`/kho/lap-phieu?loai=nhap&ncc=${s.id}&hang=${items.map((i) => `${i.id}:${i.need}`).join(",")}`} className="btn-primary"><FilePlus2 className="w-4 h-4" />Lập phiếu nhập</Link>
            </span>}
          >
            {!s && <p className="text-xs text-muted mb-2">Gán nhà cung cấp cho các mã này bằng nút Định mức ở trang <Link href="/kho/ton-kho?duoi=1" className="text-primary underline">Tồn kho</Link>.</p>}
            <DataTable
              rows={items}
              tone={(i) => (i.qty <= 0 ? "danger" : soon7(i) ? "warn" : null)}
              columns={[
                { header: "Mặt hàng", cell: (i) => <span><span className="block font-semibold leading-snug">{i.name}</span><span className="font-mono text-xs text-primary-strong">{i.code}</span> <span className="text-xs text-muted">· {i.unit}</span></span> },
                { header: "Tồn hiện tại", label: true, className: "text-right tabular-nums", cell: (i) => <b className="text-danger">{fmtQty(i.qty)}</b> },
                { header: "Tồn tối thiểu", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.min_stock) },
                { header: "Cần đặt thêm", label: true, className: "text-right", cell: (i) => <span className="inline-flex min-w-8 justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 font-bold px-2 tabular-nums">{fmtQty(i.need)}</span> },
                { header: "Thành tiền ước tính", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (i) => fmtVND(i.need * i.cost) },
                { header: "Dự kiến hết", mobile: "badge", cell: (i) => <Pill className={daysLeftStyle(i)}>{daysLeftLabel(i)}</Pill> },
              ]}
            />
          </Card>
        ))}
      </div>
    </>
  );
}
