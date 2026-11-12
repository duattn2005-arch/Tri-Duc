import Link from "next/link";
import { FileText, HandCoins, Pencil, Plus, Printer, Upload, Users, Wallet } from "lucide-react";
import { brand } from "@/config/brand";
import { FilterChips, hrefWith } from "@/components/FilterChips";
import { ListToolbar } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { HeroBanner, MiniStat } from "@/components/StatTiles";
import { ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { monthRange } from "@/lib/period";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { loadDebt } from "@/lib/debt";
import { ExportExcel } from "../bao-cao-kinh-doanh/ExportExcel";
import { DebtImport } from "./DebtImport";
import { setOpeningDebt } from "./actions";

type Params = { thang?: string; nv?: string; q?: string; trang_thai?: string };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

// Sổ công nợ phải thu theo tháng + biên bản đối chiếu (in/PDF từng khách hoặc tất cả) + nhập từ Excel
export default async function DebtPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const { level } = await requireModule("cong_no");
  const { thang, nv, q, trang_thai } = params;
  const range = monthRange(thang);
  const month = range.from.slice(0, 7);
  const supabase = await createClient();
  const [all, { data: staff }] = await Promise.all([
    loadDebt(range.from, range.to),
    supabase.from("profiles").select("id, full_name").eq("active", true).order("full_name"),
  ]);
  const staffName = new Map((staff ?? []).map((s) => [s.id as string, s.full_name as string]));
  const active = all.filter((r) => r.opening || r.increase || r.paid || r.closing);
  const term = q ? fold(q) : "";
  const rows = (trang_thai === "tat_ca" ? all : active).filter((r) => (!nv || r.owner_id === nv)
    && (trang_thai !== "con_no" || r.closing > 0)
    && (!term || fold(`${r.code} ${r.name} ${r.tax_code ?? ""}`).includes(term)));
  const owing = active.filter((r) => r.closing > 0);
  const total = owing.reduce((a, r) => a + r.closing, 0);
  const sum = (k: "opening" | "increase" | "paid" | "closing") => rows.reduce((a, r) => a + r[k], 0);
  const link = (patch: Partial<Params>) => hrefWith("/cong-no", params, patch);
  const write = level >= 2;
  const today = dayKey(new Date());
  const header = ["Mã KH", "Tên khách hàng", "Địa chỉ", "MST", "Đại diện", "Dư đầu kỳ", "Phát sinh", "Thanh toán", "Dư cuối kỳ", "Nhân viên"];
  const table = rows.map((r) => [r.code, r.name, r.address ?? "", r.tax_code ?? "", r.representative ?? "", r.opening, r.increase, r.paid, r.closing, staffName.get(r.owner_id ?? "") ?? ""]);
  const printAll = `/in/doi-chieu?thang=${month}${nv ? `&nv=${nv}` : ""}`;

  return (
    <>
      <PageHeader
        title="Công nợ & đối chiếu"
        subtitle={`Sổ công nợ phải thu ${range.label.toLowerCase()}: dư đầu kỳ + phát sinh − thanh toán; in biên bản đối chiếu cho khách ký`}
        actions={<>
          <Link href={printAll} className="btn-outline" target="_blank"><Printer className="w-4 h-4" />Tải tất cả biên bản</Link>
          <ExportExcel fileName={`So-cong-no-${month}.xlsx`} header={header} rows={table} />
          {write && (
            <Modal title="Nhập dữ liệu công nợ từ Excel" triggerClassName="btn-outline" trigger={<><Upload className="w-4 h-4" />Nhập từ Excel</>}>
              <DebtImport today={today} />
            </Modal>
          )}
          <Link href="/khach-hang" className="btn-outline"><Plus className="w-4 h-4" />Thêm khách hàng</Link>
          {write && <Link href="/ke-toan/phai-thu?tao=1" className="btn-primary"><FileText className="w-4 h-4" />Tạo hóa đơn phải thu</Link>}
        </>}
      />
      <HeroBanner
        title={brand.companyName}
        badge="CÔNG NỢ"
        sub={<><b className="text-white">{owing.length}</b> khách còn nợ · {range.label}</>}
        statLabel="Tổng phải thu"
        statValue={fmtVND(total)}
        statNote={`Phát sinh trong kỳ ${fmtVND(active.reduce((a, r) => a + r.increase, 0))}`}
        percent={active.length ? Math.round((owing.length / active.length) * 100) : 0}
        percentLabel="còn nợ"
      />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Tổng phải thu" value={fmtVND(total)} note="Dư cuối kỳ > 0" icon={HandCoins} tone="rose" href={link({ trang_thai: "con_no" })} />
        <MiniStat label="Số khách còn nợ" value={owing.length} note={`${active.length} khách có số dư/phát sinh`} icon={Users} tone="amber" href={link({ trang_thai: "con_no" })} />
        <MiniStat label="Phát sinh trong kỳ" value={fmtVND(sum("increase"))} note="Hóa đơn phải thu" icon={FileText} tone="sky" href="/ke-toan/phai-thu" />
        <MiniStat label="Đã thanh toán trong kỳ" value={fmtVND(sum("paid"))} note="Phiếu thu" icon={Wallet} tone="emerald" href="/ke-toan/thu-chi" />
      </div>
      <ListToolbar
        search="Tìm mã KH, tên, MST…"
        active={(nv ? 1 : 0) + (trang_thai ? 1 : 0) + (thang ? 1 : 0)}
        filters={<>
          <label className="block"><span className="label">Tháng</span><input type="month" name="thang" defaultValue={month} className="input" /></label>
          <label className="block"><span className="label">Nhân viên</span>
            <select name="nv" defaultValue={nv ?? ""} className="input"><option value="">Tất cả</option>{(staff ?? []).map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}</select>
          </label>
          <label className="block"><span className="label">Hiển thị</span>
            <select name="trang_thai" defaultValue={trang_thai ?? ""} className="input"><option value="">Khách có số dư / phát sinh</option><option value="con_no">Còn nợ</option><option value="tat_ca">Tất cả khách hàng</option></select>
          </label>
        </>}
      />
      <FilterChips chips={[
        q && { label: `Tìm: ${q}`, href: link({ q: undefined }) },
        thang && { label: range.label, href: link({ thang: undefined }) },
        nv && { label: `NV: ${staffName.get(nv) ?? ""}`, href: link({ nv: undefined }) },
        trang_thai && { label: trang_thai === "con_no" ? "Còn nợ" : "Tất cả khách hàng", href: link({ trang_thai: undefined }) },
      ]} />
      <p className="text-xs text-muted mb-2">{range.label} · <b className="text-fg">{rows.length}</b> khách · cuối kỳ {fmtVND(sum("closing"))}</p>
      <DataTable
        rows={rows}
        tone={(r) => (r.closing > 0 ? "warn" : null)}
        empty={all.length ? "Không có khách hàng phù hợp" : "Chưa có khách hàng. Nhập từ Excel hoặc thêm khách hàng."}
        columns={[
          { header: "Khách hàng", cell: (r) => <><span className="block font-semibold leading-snug">{r.name}</span><span className="font-mono text-xs text-muted">{r.code}{r.tax_code && ` · MST ${r.tax_code}`}</span></> },
          { header: "Dư đầu kỳ", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => fmtVND(r.opening) },
          { header: "Phát sinh", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => fmtVND(r.increase) },
          { header: "Thanh toán", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (r) => fmtVND(r.paid) },
          { header: "Dư cuối kỳ", label: true, className: "text-right tabular-nums whitespace-nowrap font-semibold", cell: (r) => fmtVND(r.closing) },
          { header: "Tình trạng", mobile: "badge", cell: (r) => r.closing > 0 ? <Pill className="bg-rose-50 text-rose-700 border-rose-200">Còn nợ</Pill> : r.closing < 0 ? <Pill className="bg-sky-50 text-sky-700 border-sky-200">Trả thừa</Pill> : <Pill className="bg-emerald-50 text-emerald-700 border-emerald-200">Đã hết nợ</Pill> },
          { header: "Thao tác", cell: (r) => <>
            <Link href={`/in/doi-chieu?thang=${month}&kh=${r.customer_id}`} target="_blank" className="btn-outline px-2.5" aria-label="In biên bản"><Printer className="w-4 h-4" /><span className="lg:sr-only">In biên bản</span></Link>
            {write && (
              <Modal title={`Dư đầu kỳ – ${r.name}`} triggerClassName="btn-outline px-2.5" label="Sửa dư đầu" trigger={<><Pencil className="w-4 h-4" /><span className="lg:sr-only">Sửa dư đầu</span></>}>
                <ActionForm action={setOpeningDebt.bind(null, r.customer_id)}>
                  <p className="text-sm text-muted">Số dư nợ ban đầu trước khi dùng phần mềm (không gồm hóa đơn/phiếu thu đã nhập).</p>
                  <label className="block"><span className="label">Dư nợ ban đầu (₫)</span><input name="opening" type="number" step={1} defaultValue={r.opening_debt} className="input" /></label>
                </ActionForm>
              </Modal>
            )}
            <Link href={`/khach-hang/${r.customer_id}`} className="btn-outline px-2.5">Sửa khách</Link>
          </> },
        ]}
      />
    </>
  );
}
