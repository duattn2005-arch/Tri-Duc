"use client";

import { useState } from "react";
import Link from "@/components/Link";
import { useRouter } from "next/navigation";
import { CheckCircle2, FileUp, Loader2 } from "lucide-react";
import { Modal } from "@/components/forms";
import { toast } from "@/components/Toaster";
import { parseMisa, type MisaKind, type Parsed } from "@/lib/misa";
import { importMisa, type ImportResult } from "./actions";

type Opt = { id: string; name: string };
const fmt = (v: string | number) => (typeof v === "number" ? v.toLocaleString("vi-VN") : v);
const CHUNK = 500;

// Chia phần gửi lên máy chủ; sổ bán hàng giữ trọn 1 chứng từ trong 1 phần (máy chủ thay dòng theo số chứng từ)
function chunks(kind: MisaKind, rows: Record<string, unknown>[]) {
  if (["ton_kho", "phai_thu", "phai_tra", "tien_vay"].includes(kind)) return [rows];
  const out: Record<string, unknown>[][] = [];
  let cur: Record<string, unknown>[] = [];
  rows.forEach((r, i) => {
    const sameDoc = kind === "ban_hang" && i > 0 && r.doc_no === rows[i - 1].doc_no;
    if (cur.length >= CHUNK && !sameDoc) { out.push(cur); cur = []; }
    cur.push(r);
  });
  if (cur.length) out.push(cur);
  return out;
}

function Body({ kind, name, href, warehouses, today }: { kind: MisaKind; name: string; href: string; warehouses: Opt[]; today: string }) {
  const [parsed, setParsed] = useState<Parsed>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState<string>();
  const [done, setDone] = useState<string>();
  const [opts, setOpts] = useState<Record<string, string>>({});
  const router = useRouter();
  const set = (k: string, v: string) => setOpts((o) => ({ ...o, [k]: v }));

  async function read(file?: File) {
    setParsed(undefined); setError(undefined); setDone(undefined);
    if (!file) return;
    if (/\.xls$/i.test(file.name)) { setError("File .xls (Excel 97-2003) chưa đọc được: mở file bằng Excel → Lưu thành (Save As) → chọn .xlsx rồi chọn lại."); return; }
    try {
      const { readSheet } = await import("read-excel-file/browser");
      const p = parseMisa(kind, (await readSheet(file)) as unknown[][]);
      if (!p.rows.length) throw new Error("Không có dòng dữ liệu nào trong file.");
      setParsed(p);
      setOpts({ date: p.meta.date || today, warehouse: warehouses[0]?.id ?? "", bank: p.meta.bank ?? "", rate: p.meta.rate ?? "", purpose: p.meta.purpose ?? "", contract: p.meta.contract ?? "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không đọc được file. Dùng file .xlsx xuất từ MISA theo mẫu.");
    }
  }

  async function save() {
    if (!parsed) return;
    const parts = chunks(kind, parsed.rows);
    const sum: Required<Pick<ImportResult, "added" | "updated" | "count">> = { added: 0, updated: 0, count: 0 };
    let sent = 0;
    setError(undefined);
    for (const part of parts) {
      setBusy(`Đang nhập ${sent.toLocaleString("vi-VN")} / ${parsed.rows.length.toLocaleString("vi-VN")} dòng…`);
      const res = await importMisa(kind, part, opts).catch(() => ({ error: "Mất kết nối, thử lại." }) as ImportResult);
      if (res.error) {
        setBusy(undefined);
        setError(sent ? `Đã nhập ${sent} dòng, dừng ở phần sau: ${res.error}` : res.error);
        if (sent) router.refresh();
        return;
      }
      sum.added += res.added ?? 0; sum.updated += res.updated ?? 0; sum.count += res.count ?? 0;
      sent += part.length;
    }
    setBusy(undefined);
    const msg = kind === "tien_vay" ? `Đã nhập ${sum.added} khoản vay, ${sum.updated} lần trả nợ`
      : sum.added || sum.updated ? `Đã thêm ${sum.added}, cập nhật ${sum.updated} dòng`
      : `Đã nhập ${sum.count} dòng`;
    setDone(msg); toast(msg); router.refresh();
  }

  return (
    <div className="space-y-3 text-sm">
      <label className="block"><span className="label">File Excel xuất từ MISA (.xlsx)</span>
        <input type="file" accept=".xlsx,.xls" className="input" disabled={!!busy} onChange={(e) => read(e.target.files?.[0])} />
      </label>
      {error && <p className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">{error}</p>}
      {parsed && !done && <>
        <p>Đọc được <b>{parsed.rows.length.toLocaleString("vi-VN")}</b> dòng{parsed.meta.kho ? <> · kho trong file: <b>{parsed.meta.kho}</b></> : null}. 5 dòng đầu:</p>
        <div className="overflow-x-auto border border-[var(--c-border,#E2E8F0)] rounded">
          <table className="w-full text-xs">
            <thead className="bg-soft/70"><tr>{parsed.preview.header.map((h) => <th key={h} className="px-2 py-1.5 text-left font-semibold whitespace-nowrap">{h}</th>)}</tr></thead>
            <tbody>{parsed.preview.rows.map((r, i) => <tr key={i} className="border-t border-[var(--c-border,#E2E8F0)]">{r.map((c, j) => <td key={j} className={`px-2 py-1 ${typeof c === "number" ? "text-right tabular-nums" : ""}`}>{fmt(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>
        {kind === "ton_kho" && <div className="grid sm:grid-cols-2 gap-3">
          <label className="block"><span className="label">Nhập vào kho</span>
            <select className="input" value={opts.warehouse} onChange={(e) => set("warehouse", e.target.value)}>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
          </label>
          <label className="block"><span className="label">Ngày tồn (cuối kỳ)</span><input type="date" className="input" value={opts.date} onChange={(e) => set("date", e.target.value)} /></label>
        </div>}
        {(kind === "phai_thu" || kind === "phai_tra") && (
          <label className="block"><span className="label">Ngày chốt số dư</span><input type="date" className="input" value={opts.date} onChange={(e) => set("date", e.target.value)} /></label>
        )}
        {kind === "tien_vay" && <div className="grid sm:grid-cols-2 gap-3">
          <label className="block"><span className="label">Ngân hàng / đối tượng cho vay</span><input className="input" value={opts.bank} onChange={(e) => set("bank", e.target.value)} /></label>
          <label className="block"><span className="label">Lãi suất (%/năm)</span><input className="input" inputMode="decimal" value={opts.rate} onChange={(e) => set("rate", e.target.value.replace(",", "."))} /></label>
          <label className="block"><span className="label">Khế ước vay</span><input className="input" value={opts.contract} onChange={(e) => set("contract", e.target.value)} /></label>
          <label className="block"><span className="label">Mục đích</span><input className="input" value={opts.purpose} onChange={(e) => set("purpose", e.target.value)} /></label>
        </div>}
        <button type="button" className="btn-primary" disabled={!!busy} onClick={save}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}{busy ?? `Nhập ${parsed.rows.length.toLocaleString("vi-VN")} dòng vào app`}
        </button>
      </>}
      {done && <div className="flex flex-wrap items-center gap-3 rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">
        <CheckCircle2 className="w-4 h-4" />{done}
        <Link href={href} className="btn-outline ml-auto">Xem {name.toLowerCase()}</Link>
      </div>}
    </div>
  );
}

export function Importer(props: { kind: MisaKind; name: string; href: string; warehouses: Opt[]; today: string }) {
  return (
    <Modal title={`Nhập ${props.name}`} triggerClassName="btn-primary" label={`Nhập ${props.name}`} trigger={<><FileUp className="w-4 h-4" />Nhập file</>}>
      <Body {...props} />
    </Modal>
  );
}
