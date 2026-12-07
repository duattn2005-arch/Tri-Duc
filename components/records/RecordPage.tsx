import { Check, CircleDollarSign, FolderOpen, Layers, Pencil, Plus, Trash2, X } from "lucide-react";
import { FilterChips, hrefWith } from "@/components/FilterChips";
import { ListToolbar, SearchInput } from "@/components/ListToolbar";
import { PageHeader } from "@/components/PageHeader";
import { PrintPreview } from "@/components/PrintPreview";
import { MiniStat } from "@/components/StatTiles";
import { ActionButton, ActionForm, Modal } from "@/components/forms";
import { DataTable, Pill, type Column } from "@/components/ui";
import { getLevels } from "@/lib/auth";
import { dayKey } from "@/lib/format";
import { getRes, refs, type FieldDef, type RefKey, type ResKey } from "@/lib/records";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "@/components/ExportExcel";
import { deleteRecord, saveRecord, setRecordStatus } from "@/app/(app)/_records/actions";
import { ExcelImport } from "./ExcelImport";
import { FileFolder } from "./FileFolder";

export type Row = { id: string } & Record<string, unknown>;
type Params = Record<string, string | undefined>;
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const dmy = (v: unknown) => (v ? String(v).slice(0, 10).split("-").reverse().join("/") : "");

// Tải dòng + nhãn tham chiếu của 1 danh mục (dùng lại ở các trang tổng hợp)
export async function loadRecords(key: ResKey, extra?: (q: any) => any) {
  const res = getRes(key)!;
  const supabase = await createClient();
  let q = supabase.from(res.view ?? res.table).select("*");
  for (const [k, v] of Object.entries(res.fixed ?? {})) q = q.eq(k, v);
  if (extra) q = extra(q);
  // shortcut: tối đa 2000 dòng mới nhất mỗi danh mục; nhiều hơn thì cần phân trang phía DB
  q = q.order(res.order?.col ?? "created_at", { ascending: !!res.order?.asc }).limit(2000);
  const keys = [...new Set(res.fields.filter((f) => f.ref).map((f) => f.ref!))];
  const [{ data }, ...refRows] = await Promise.all([q, ...keys.map((k) => supabase.from(k).select(refs[k].select).order(refs[k].order).limit(5000))]);
  const labels = {} as Record<RefKey, Map<string, string>>;
  keys.forEach((k, i) => { labels[k] = new Map(((refRows[i].data ?? []) as unknown as Record<string, unknown>[]).map((r) => [String(r.id), refs[k].label(r)])); });
  return { res, rows: (data ?? []) as Row[], labels };
}

export function display(f: FieldDef, v: unknown, labels: Record<string, Map<string, string>>): string {
  if (v === null || v === undefined || v === "") return "";
  if (f.type === "ref") return labels[f.ref!]?.get(String(v)) ?? "";
  if (f.type === "money") return fmtVND(Number(v));
  if (f.type === "number") return Number(v).toLocaleString("vi-VN");
  if (f.type === "date") return dmy(v);
  if (f.type === "select") return f.options?.[String(v)] ?? String(v);
  if (f.type === "bool") return v ? "Có" : "Không";
  return String(v);
}

// Ô nhập theo khai báo (dùng trong Modal thêm/sửa)
export function RecordFields({ fields, row, labels, prefill }: { fields: FieldDef[]; row?: Row; labels: Record<string, Map<string, string>>; prefill?: Record<string, string> }) {
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {fields.map((f) => {
        const v = row ? row[f.name] : prefill?.[f.name] ?? f.def;
        const val = v === null || v === undefined ? "" : String(v);
        const common = { name: f.name, required: f.required, className: "input" };
        const input = f.type === "textarea" ? <textarea {...common} rows={3} defaultValue={val} />
          : f.type === "select" ? <select {...common} defaultValue={val || Object.keys(f.options ?? {})[0]}>{Object.entries(f.options ?? {}).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          : f.type === "ref" ? <select {...common} defaultValue={val}><option value="">— Chọn —</option>{[...(labels[f.ref!] ?? new Map()).entries()].map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select>
          : f.type === "bool" ? <input type="checkbox" name={f.name} defaultChecked={row ? !!v : val === "on"} className="h-5 w-5 accent-[var(--color-primary)]" />
          : <input {...common} type={f.type === "date" ? "date" : f.type === "month" ? "month" : f.type === "number" || f.type === "money" ? "number" : "text"} step={f.type === "money" ? 1 : f.type === "number" ? "any" : undefined} min={f.type === "money" ? 0 : undefined} defaultValue={f.type === "date" ? val.slice(0, 10) : val} />;
        return (
          <label key={f.name} className={`block ${f.wide || f.type === "textarea" ? "sm:col-span-2" : ""} ${f.type === "bool" ? "flex items-center gap-2 pt-6" : ""}`}>
            {f.type === "bool" ? <>{input}<span className="text-sm">{f.label}</span></> : <><span className="label">{f.label}{f.required && " *"}</span>{input}</>}
          </label>
        );
      })}
    </div>
  );
}

// Trang danh sách chuẩn: tiêu đề + nút (Thêm, Excel mẫu/nhập, Xuất Excel, In), chip lọc trạng thái, tìm kiếm, bảng/thẻ, sửa/xóa/duyệt, hồ sơ
export async function RecordPage({ res: key, params, path, actions, above, rowActions, extraFilter, prefill, title }: {
  res: ResKey; params: Params; path: string; actions?: React.ReactNode; above?: React.ReactNode; title?: string;
  rowActions?: (row: Row) => React.ReactNode; extraFilter?: (q: any) => any; prefill?: Record<string, string>;
}) {
  const [{ res, rows: all, labels }, levels] = await Promise.all([loadRecords(key, extraFilter), getLevels()]);
  const level = levels[res.mod] ?? 0;
  const canWrite = level >= (res.minWrite ?? 2);
  const { q, trang_thai } = params;
  const st = res.status;
  const formFields = res.fields.filter((f) => !f.readonly && !(f.name === "code" && !res.upsert));
  const term = q ? fold(q) : "";
  const rows = all.filter((r) => (!trang_thai || !st || String(r[st.field]) === trang_thai)
    && (!term || fold(res.fields.map((f) => display(f, r[f.name], labels)).join(" ")).includes(term)));
  const listCols = res.fields.filter((f) => f.list);
  const link = (patch: Params) => hrefWith(path, params, patch);
  const today = dayKey(new Date());
  const header = [...listCols.map((f) => f.label), ...(st ? ["Trạng thái"] : [])];
  const table = rows.map((r) => [...listCols.map((f) => (f.type === "money" || f.type === "number") && r[f.name] != null ? Number(r[f.name]) : display(f, r[f.name], labels)), ...(st ? [st.labels[String(r[st.field])] ?? ""] : [])]);
  const total = res.sum ? rows.reduce((a, r) => a + Number(r[res.sum!] ?? 0), 0) : 0;
  const [first, ...restCols] = listCols;
  const name = title ?? res.title;

  const columns: Column<Row>[] = [
    { header: first.label, className: first.wide ? "min-w-[220px]" : "whitespace-nowrap", cell: (r) => <span className="font-semibold">{display(first, r[first.name], labels) || "—"}</span> },
    ...restCols.map((f): Column<Row> => ({
      header: f.label,
      label: f.type === "money" || f.type === "number" || f.type === "date",
      className: f.type === "money" || f.type === "number" ? "text-right tabular-nums whitespace-nowrap" : f.type === "date" ? "whitespace-nowrap" : f.type === "select" || f.type === "bool" ? "" : f.wide ? "min-w-[220px]" : "min-w-[140px]",
      cell: (r) => display(f, r[f.name], labels) || <span className="text-subtle">—</span>,
    })),
    ...(st ? [{ header: "Trạng thái", mobile: "badge" as const, cell: (r: Row) => <Pill className={st.tones[String(r[st.field])] ?? ""}>{st.labels[String(r[st.field])] ?? String(r[st.field])}</Pill> }] : []),
    { header: "Thao tác", cell: (r: Row) => {
      const s = st ? String(r[st.field]) : "";
      const locked = res.approve && s !== "pending" && level < 3;
      return <>
        {rowActions?.(r)}
        {res.approve && level >= 3 && s === "pending" && <>
          <ActionButton action={setRecordStatus.bind(null, key, r.id, "approved")} className="btn-outline px-2.5 text-emerald-700" done="Đã duyệt" aria-label="Duyệt"><Check className="w-4 h-4" /><span className="lg:sr-only">Duyệt</span></ActionButton>
          <ActionButton action={setRecordStatus.bind(null, key, r.id, "rejected")} confirm="Từ chối đề nghị này?" className="btn-outline px-2.5 text-danger" done="Đã từ chối" aria-label="Từ chối"><X className="w-4 h-4" /><span className="lg:sr-only">Từ chối</span></ActionButton>
        </>}
        {res.approve && level >= 3 && s === "approved" && (
          <ActionButton action={setRecordStatus.bind(null, key, r.id, "paid" in st!.labels ? "paid" : "done")} className="btn-outline px-2.5" done="Đã cập nhật">{"paid" in st!.labels ? "Đã chi" : "Hoàn tất"}</ActionButton>
        )}
        {res.files && (
          <Modal title={`Hồ sơ ${String(r.code ?? r.name ?? "")}`} triggerClassName="btn-outline px-2.5" label="Hồ sơ" trigger={<><FolderOpen className="w-4 h-4" /><span className="lg:sr-only">Hồ sơ</span></>}>
            <FileFolder folder={`${res.table}/${r.id}`} canWrite={canWrite} />
          </Modal>
        )}
        {canWrite && !locked && (
          <Modal title={`Sửa ${res.noun}`} triggerClassName="btn-outline px-2.5" label="Sửa" trigger={<><Pencil className="w-4 h-4" /><span className="lg:sr-only">Sửa</span></>}>
            <ActionForm action={saveRecord.bind(null, key, r.id)}><RecordFields fields={formFields} row={r} labels={labels} /></ActionForm>
          </Modal>
        )}
        {level >= 3 && (
          <ActionButton action={deleteRecord.bind(null, key, r.id)} confirm={`Xóa ${res.noun} này? Không hoàn tác được.`} className="btn-outline px-2.5 text-danger" done="Đã xóa" aria-label="Xóa"><Trash2 className="w-4 h-4" /><span className="lg:sr-only">Xóa</span></ActionButton>
        )}
      </>;
    } },
  ];

  return (
    <>
      <PageHeader
        title={name}
        subtitle={res.subtitle}
        actions={<>
          {actions}
          <PrintPreview title={name} subtitle={`Ngày ${dmy(today)}`} header={header} rows={table} fileName={`${path.slice(1).replace(/\//g, "-")}-${today}`} landscape={header.length > 6} signers={["Người lập", "Thủ trưởng đơn vị"]} />
          <ExportExcel fileName={`${path.slice(1).replace(/\//g, "-")}-${today}.xlsx`} header={header} rows={table} />
          {canWrite && <ExcelImport resKey={key} labels={formFields.map((f) => `${f.label}${f.required ? " *" : ""}`)} fileName={`Mau-${path.slice(1).replace(/\//g, "-")}.xlsx`} />}
          {canWrite && (
            <Modal title={`Thêm ${res.noun}`} triggerClassName="fab" label={`Thêm ${res.noun}`} defaultOpen={params.tao === "1"} trigger={<><Plus className="w-6 h-6 lg:w-4 lg:h-4" /><span className="hidden lg:inline">Thêm {res.noun}</span></>}>
              <ActionForm action={saveRecord.bind(null, key, null)} submit="Thêm" done={`Đã thêm ${res.noun}`} resetOnSuccess><RecordFields fields={formFields} labels={labels} prefill={prefill} /></ActionForm>
            </Modal>
          )}
        </>}
      />
      {above}
      {/* Không có lọc trạng thái: số liệu + ô tìm chung 1 dòng (đỡ trống bên phải) */}
      {!st ? (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mb-3">
          <div className="flex w-full sm:w-auto sm:flex-1 sm:max-w-md"><SearchInput placeholder={`Tìm ${res.noun}…`} /></div>
          <span className="text-sm text-muted">Tổng số {res.noun}: <b className="text-fg tabular-nums">{all.length}</b></span>
          {res.sum && <span className="text-sm text-muted">Tổng {res.fields.find((f) => f.name === res.sum)?.label.toLowerCase()}: <b className="text-fg tabular-nums">{fmtVND(total)}</b></span>}
        </div>
      ) : <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label={`Tổng số ${res.noun}`} value={all.length} icon={Layers} tone="primary" href={link({ trang_thai: undefined })} />
        {res.sum && <MiniStat label={`Tổng ${res.fields.find((f) => f.name === res.sum)?.label.toLowerCase()}`} value={fmtVND(total)} note={`${rows.length} dòng đang lọc`} icon={CircleDollarSign} tone="emerald" />}
        {st && Object.entries(st.labels).slice(0, res.sum ? 2 : 3).map(([k, l], i) => (
          <MiniStat key={k} label={l} value={all.filter((r) => String(r[st.field]) === k).length} icon={Layers} tone={(["amber", "sky", "violet"] as const)[i]} href={link({ trang_thai: k })} alert={k === "pending" && level >= 3 && all.some((r) => r[st.field] === "pending")} />
        ))}
      </div>
      <ListToolbar
        search={`Tìm ${res.noun}…`}
        active={trang_thai ? 1 : 0}
        filters={st && (
          <label className="block"><span className="label">Trạng thái</span>
            <select name="trang_thai" defaultValue={trang_thai ?? ""} className="input"><option value="">Tất cả</option>{Object.entries(st.labels).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
          </label>
        )}
      />
      </>}
      <FilterChips chips={[
        q && { label: `Tìm: ${q}`, href: link({ q: undefined }) },
        trang_thai && st && { label: st.labels[trang_thai] ?? trang_thai, href: link({ trang_thai: undefined }) },
      ]} />
      {rows.length !== all.length && <p className="text-xs text-muted mb-2">Đang lọc: <b className="text-fg">{rows.length}</b> / {all.length} {res.noun}</p>}
      <DataTable rows={rows} columns={columns} tone={(r) => (st && r[st.field] === "pending" ? "warn" : null)}
        empty={all.length ? `Không có ${res.noun} phù hợp` : canWrite ? `Chưa có ${res.noun}. Bấm “Thêm ${res.noun}” hoặc nhập từ Excel.` : `Chưa có ${res.noun}`} />
    </>
  );
}
