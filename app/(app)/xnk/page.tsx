import Link from "next/link";
import { AlarmClock, CalendarClock, ClipboardList, Lightbulb, Ship, Sparkles } from "lucide-react";
import { brand } from "@/config/brand";
import { hrefWith } from "@/components/FilterChips";
import { PageHeader } from "@/components/PageHeader";
import { HeroBanner, MiniStat } from "@/components/StatTiles";
import { Card, DataTable, Pill } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { resources } from "@/lib/records";
import { fmtQty } from "@/lib/stock";
import { createClient } from "@/lib/supabase/server";
import { incomingStatus, loadImportSuggest } from "./suggest";

type PO = { id: string; code: string; supplier_id: string | null; order_date: string | null; eta: string | null; status: string; currency: string | null; total: number | null; incoterm: string | null; bl_no: string | null };
type NP = { id: string; name: string; maker: string | null; origin: string | null; registration_no: string | null; status: string };
const STEPS = ["nhap", "da_dat", "dang_ve", "thong_quan", "da_nhan"];
const poStatus: { labels: Record<string, string>; tones: Record<string, string> } = resources.purchase_orders.status;
const npStatus: { labels: Record<string, string>; tones: Record<string, string> } = resources.new_products.status;
const dmy = (s: string | null) => (s ? s.split("-").reverse().join("/") : "—");
const addDays = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const money = (n: number, cur: string) => `${n.toLocaleString("vi-VN")} ${cur}`;
// Cộng giá trị theo từng loại tiền (PO có thể USD, EUR, VND…)
const byCurrency = (list: PO[]) => [...list.reduce((m, p) => m.set(p.currency || "USD", (m.get(p.currency || "USD") ?? 0) + Number(p.total ?? 0)), new Map<string, number>())].map(([c, v]) => money(v, c)).join(" · ") || "0";

export default async function XnkDashboard({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const params = await searchParams;
  await requireModule("xnk");
  const today = dayKey(new Date());
  const supabase = await createClient();
  const [{ data: po }, { data: np }, { data: sup }, { data: lines }, { stock, suggest }] = await Promise.all([
    supabase.from("purchase_orders").select("id, code, supplier_id, order_date, eta, status, currency, total, incoterm, bl_no").neq("status", "huy").order("eta", { ascending: true, nullsFirst: false }).limit(2000),
    supabase.from("new_products").select("id, name, maker, origin, registration_no, status").order("created_at", { ascending: false }).limit(500),
    supabase.from("suppliers").select("id, name").limit(2000),
    supabase.from("import_plans").select("po_id, product_id, quantity").not("po_id", "is", null).limit(5000),
    loadImportSuggest(),
  ]);
  const orders = (po ?? []) as PO[];
  const products = (np ?? []) as NP[];
  const supName = new Map((sup ?? []).map((s) => [s.id as string, s.name as string]));
  const itemName = new Map(stock.map((i) => [i.id, i.name]));
  const poLines = (lines ?? []).reduce((m, l) => m.set(l.po_id as string, [...(m.get(l.po_id as string) ?? []), `${itemName.get(l.product_id as string) ?? "Hàng"} ×${fmtQty(Number(l.quantity))}`]), new Map<string, string[]>());

  const open = orders.filter((p) => incomingStatus.includes(p.status));
  const transit = orders.filter((p) => p.status === "dang_ve" || p.status === "thong_quan");
  const done = orders.filter((p) => p.status === "da_nhan");
  const late = (p: PO) => incomingStatus.includes(p.status) && !!p.eta && p.eta < today;
  const lateList = open.filter(late);
  const soon = open.filter((p) => p.eta && p.eta >= today && p.eta <= addDays(today, 14));
  const npOpen = products.filter((p) => p.status === "tim_hieu" || p.status === "dang_ky");

  const tab = params.tab ?? "mo";
  const rows = tab === "ve" ? transit : tab === "xong" ? done : tab === "tat_ca" ? orders : open;
  const tabs = [["mo", `Đang xử lý (${open.length})`], ["ve", `Đang về (${transit.length})`], ["xong", `Hoàn tất (${done.length})`], ["tat_ca", `Tất cả (${orders.length})`]];

  return (
    <>
      <PageHeader title="Tổng quan xuất nhập khẩu" subtitle="Đơn hàng nhập, hàng đang về, kế hoạch nhập, sản phẩm mới"
        actions={<>
          <Link href="/xnk/po?tao=1" className="btn-primary">＋ Đơn hàng nhập (PO)</Link>
          <Link href="/xnk/ke-hoach" className="btn-outline">Kế hoạch nhập hàng</Link>
          <Link href="/xnk/san-pham-moi?tao=1" className="btn-outline">＋ Sản phẩm mới</Link>
        </>} />
      <HeroBanner title={brand.companyName} badge="XUẤT NHẬP KHẨU" tone="from-cyan-600 via-sky-600 to-indigo-600 shadow-sky-600/20"
        sub={<><b className="text-white">{open.length}</b> PO đang xử lý · {transit.length} lô đang về · {lateList.length} lô trễ hạn</>}
        statLabel="Giá trị PO đang xử lý" statValue={byCurrency(open)} statNote={`${soon.length} lô về trong 14 ngày`}
        percent={orders.length ? Math.round((done.length / orders.length) * 100) : 0} percentLabel="đã nhận" />
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
        <MiniStat label="PO đang xử lý" value={open.length} note={byCurrency(open)} icon={ClipboardList} tone="primary" href={hrefWith("/xnk", params, { tab: undefined })} />
        <MiniStat label="Hàng đang về" value={transit.length} note="Đang về + thông quan" icon={Ship} tone="sky" href={hrefWith("/xnk", params, { tab: "ve" })} />
        <MiniStat label="Trễ ngày dự kiến về" value={lateList.length} note={lateList.length ? "Cần liên hệ nhà cung cấp" : "Không có lô trễ"} icon={AlarmClock} tone="rose" alert={lateList.length > 0} />
        <MiniStat label="Về trong 14 ngày tới" value={soon.length} note="Chuẩn bị kho nhận hàng" icon={CalendarClock} tone="amber" />
        <MiniStat label="Cần nhập thêm" value={suggest.length} note="Theo tồn tối thiểu" icon={Lightbulb} tone="emerald" href="/xnk/ke-hoach" alert={suggest.length > 0} />
        <MiniStat label="Sản phẩm mới đang làm" value={npOpen.length} note={`${products.length} sản phẩm`} icon={Sparkles} tone="violet" href="/xnk/san-pham-moi" />
      </div>

      <Card title="📦 Theo dõi đơn hàng nhập" className="mb-4" action={<Link href="/xnk/po" className="btn-outline">Quản lý PO</Link>}>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 mb-3">
          {tabs.map(([k, l]) => <Link key={k} href={hrefWith("/xnk", params, { tab: k === "mo" ? undefined : k })} scroll={false} className={`rounded-full px-3.5 py-1.5 text-center text-sm font-medium border transition ${tab === k ? "bg-primary text-white border-primary" : "border-line-strong bg-surface hover:bg-soft"}`}>{l}</Link>)}
        </div>
        <DataTable rows={rows} empty="Không có đơn hàng" tone={(p) => (late(p) ? "danger" : null)}
          columns={[
            { header: "Số PO", cell: (p) => <><span className="block font-semibold font-mono">{p.code}</span><span className="text-xs text-muted">Đặt {dmy(p.order_date)}</span></> },
            { header: "Nhà cung cấp", cell: (p) => <><span className="block">{supName.get(p.supplier_id ?? "") ?? "—"}</span>{(p.incoterm || p.bl_no) && <span className="text-xs text-muted">{[p.incoterm, p.bl_no && `B/L ${p.bl_no}`].filter(Boolean).join(" · ")}</span>}</> },
            { header: "Hàng", label: true, cell: (p) => { const l = poLines.get(p.id) ?? []; return l.length ? <span className="text-[13px]">{l.slice(0, 3).join(", ")}{l.length > 3 && ` +${l.length - 3}`}</span> : <span className="text-muted">—</span>; } },
            { header: "Giá trị", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (p) => money(Number(p.total ?? 0), p.currency || "USD") },
            { header: "Dự kiến về", label: true, className: "whitespace-nowrap", cell: (p) => <span className={late(p) ? "text-danger font-semibold" : ""}>{dmy(p.eta)}{late(p) && " · trễ"}</span> },
            { header: "Tiến trình", mobile: "badge", cell: (p) => {
              const pct = Math.round(((STEPS.indexOf(p.status) + 1) / STEPS.length) * 100);
              return <div className="min-w-36"><div className="h-1.5 rounded-full bg-soft overflow-hidden mb-1.5 hidden lg:block"><div className={`h-full rounded-full ${p.status === "da_nhan" ? "bg-emerald-500" : late(p) ? "bg-rose-500" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div><Pill className={poStatus.tones[p.status]}>{poStatus.labels[p.status]}</Pill></div>;
            } },
            { header: "Thao tác", cell: (p) => <Link href={`/xnk/ke-hoach?po=${p.id}`} className="btn-outline px-2.5 whitespace-nowrap">Dòng hàng</Link> },
          ]} />
      </Card>

      <Card title="🗓 Kế hoạch nhập hàng" className="mb-4" action={<Link href="/xnk/ke-hoach" className="btn-outline">Lập kế hoạch</Link>}>
        <p className="text-xs text-muted mb-3">Đề xuất = (tồn tối thiểu × 2) − tồn kho − hàng đang về − đã đưa vào kế hoạch. Bấm “Lập kế hoạch” để đưa vào kế hoạch và tạo PO.</p>
        <DataTable rows={suggest.slice(0, 10)} empty="✔ Tồn kho đủ, chưa cần nhập thêm"
          columns={[
            { header: "Mặt hàng", cell: (i) => <><span className="block font-semibold">{i.name}</span><span className="font-mono text-xs text-muted">{i.code}</span></> },
            { header: "Tồn", label: true, className: "text-right tabular-nums", cell: (i) => <span className={i.qty <= i.min_stock ? "text-danger font-semibold" : ""}>{fmtQty(i.qty)}</span> },
            { header: "Tối thiểu", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.min_stock) },
            { header: "Đang về", label: true, className: "text-right tabular-nums", cell: (i) => fmtQty(i.incoming) },
            { header: "Đề xuất nhập", label: true, className: "text-right tabular-nums font-semibold whitespace-nowrap", cell: (i) => `${fmtQty(i.suggest)} ${i.unit}` },
          ]} />
        {suggest.length > 10 && <p className="text-sm mt-2"><Link href="/xnk/ke-hoach" className="text-primary">Xem đủ {suggest.length} mặt hàng</Link></p>}
      </Card>

      <Card title="✨ Sản phẩm mới" className="mb-4" action={<Link href="/xnk/san-pham-moi" className="btn-outline">Xem tất cả</Link>}>
        <DataTable rows={products.slice(0, 10)} empty="Chưa có sản phẩm mới"
          columns={[
            { header: "Sản phẩm", cell: (p) => <span className="font-semibold">{p.name}</span> },
            { header: "Hãng / xuất xứ", label: true, cell: (p) => [p.maker, p.origin].filter(Boolean).join(" · ") || "—" },
            { header: "Số lưu hành", label: true, cell: (p) => p.registration_no ?? "—" },
            { header: "Giai đoạn", mobile: "badge", cell: (p) => <Pill className={npStatus.tones[p.status]}>{npStatus.labels[p.status]}</Pill> },
          ]} />
      </Card>
    </>
  );
}
