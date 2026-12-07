"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, FileArchive, Loader2, Search } from "lucide-react";
import { toast } from "@/components/Toaster";
import { brand } from "@/config/brand";
import { elementsToPdfBlob, mountHtml, plainName, saveBlob } from "@/lib/docExport";
import { createClient } from "@/lib/supabase/client";
import { makeZip, type ZipEntry } from "@/lib/zip";

type Product = { id: string; code: string; name: string };
type Doc = { id: string; code: string; kind: string; title: string; doc_no: string | null; expiry_date: string | null; state: string; product_id: string };

// Thứ tự giấy tờ trong bộ thầu
const ORDER = ["giay_phep", "co_cq", "catalogue", "bao_hanh", "kiem_dinh", "hop_dong", "khac"];
const KIND: Record<string, string> = { giay_phep: "Giấy phép lưu hành / số đăng ký", co_cq: "CO / CQ", catalogue: "Catalogue / tài liệu kỹ thuật", bao_hanh: "Bảo hành", kiem_dinh: "Hiệu chuẩn / kiểm định", hop_dong: "Hợp đồng", khac: "Khác" };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const dmy = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
const pad = (n: number) => String(n).padStart(2, "0");

export function BidPack({ products, docs }: { products: Product[]; docs: Doc[] }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [pack, setPack] = useState("");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState("");
  const docsOf = useMemo(() => {
    const m = new Map<string, Doc[]>();
    for (const d of docs) m.set(d.product_id, [...(m.get(d.product_id) ?? []), d]);
    for (const l of m.values()) l.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
    return m;
  }, [docs]);
  const shown = products.filter((p) => !q || fold(`${p.code} ${p.name}`).includes(fold(q))).slice(0, 200);
  const sel = picked.map((id) => products.find((p) => p.id === id)!).filter(Boolean);
  const expired = sel.flatMap((p) => (docsOf.get(p.id) ?? []).filter((d) => d.state === "het_han"));

  const build = async () => {
    if (!sel.length) return toast("Chọn ít nhất 1 hàng hóa", true);
    const bucket = createClient().storage.from("ho-so");
    const entries: ZipEntry[] = [];
    const toc: { no: string; product: string; kind: string; title: string; file: string; note: string }[] = [];
    try {
      for (const [i, p] of sel.entries()) {
        const dir = `${pad(i + 1)}-${plainName(p.code)}`;
        let k = 0;
        for (const d of docsOf.get(p.id) ?? []) {
          setBusy(`Đang lấy hồ sơ ${p.code}…`);
          const { data: list } = await bucket.list(`legal_docs/${d.id}`, { limit: 200 });
          const files = (list ?? []).filter((f) => f.id);
          if (!files.length) toc.push({ no: `${i + 1}`, product: `${p.code} · ${p.name}`, kind: KIND[d.kind] ?? d.kind, title: d.title, file: "(chưa tải file)", note: d.state === "het_han" ? "HẾT HẠN" : "" });
          for (const f of files) {
            const { data: blob, error } = await bucket.download(`legal_docs/${d.id}/${f.name}`);
            if (error || !blob) throw new Error(`Không tải được ${f.name}`);
            const name = `${dir}/${pad(++k)}-${plainName(KIND[d.kind] ?? d.kind)}-${f.name}`;
            entries.push({ name, data: new Uint8Array(await blob.arrayBuffer()) });
            toc.push({ no: `${i + 1}.${k}`, product: `${p.code} · ${p.name}`, kind: KIND[d.kind] ?? d.kind, title: `${d.title}${d.doc_no ? ` (số ${d.doc_no})` : ""}${d.expiry_date ? ` – hạn ${dmy(d.expiry_date)}` : ""}`, file: name, note: d.state === "het_han" ? "HẾT HẠN" : "" });
          }
        }
        if (!(docsOf.get(p.id) ?? []).length) toc.push({ no: `${i + 1}`, product: `${p.code} · ${p.name}`, kind: "—", title: "Chưa có giấy tờ", file: "", note: "THIẾU" });
      }
      setBusy("Đang tạo mục lục…");
      const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>
        body{margin:0;font-family:"Times New Roman",serif;font-size:12pt;color:#000} .page{background:#fff;width:210mm;padding:14mm;box-sizing:border-box}
        h1{text-align:center;font-size:17pt;margin:6pt 0} .c{text-align:center} table{width:100%;border-collapse:collapse;font-size:10.5pt;margin-top:8pt}
        th,td{border:.5pt solid #000;padding:3pt 4pt;vertical-align:top} th{background:#eee} tr{break-inside:avoid} .r{color:#b91c1c;font-weight:bold}</style></head>
        <body><div class="page"><div><b>${esc(brand.companyName.toUpperCase())}</b></div>
        <h1>MỤC LỤC HỒ SƠ DỰ THẦU</h1>${pack ? `<p class="c"><b>Gói thầu:</b> ${esc(pack)}</p>` : ""}${owner ? `<p class="c"><b>Bên mời thầu:</b> ${esc(owner)}</p>` : ""}
        <p class="c"><i>Ngày lập: ${new Date().toLocaleDateString("vi-VN")} · ${sel.length} hàng hóa · ${entries.length} file</i></p>
        <table><thead><tr><th style="width:12mm">STT</th><th>Hàng hóa</th><th>Loại giấy tờ</th><th>Nội dung</th><th>File trong bộ hồ sơ</th><th style="width:16mm">Ghi chú</th></tr></thead>
        <tbody>${toc.map((t) => `<tr><td class="c">${t.no}</td><td>${esc(t.product)}</td><td>${esc(t.kind)}</td><td>${esc(t.title)}</td><td style="word-break:break-all">${esc(t.file)}</td><td class="r">${t.note}</td></tr>`).join("")}</tbody></table></div></body></html>`;
      const frame = await mountHtml(html, 210);
      try {
        const pdf = await elementsToPdfBlob([frame.contentDocument!.querySelector<HTMLElement>(".page")!]);
        entries.unshift({ name: "00-Muc-luc.pdf", data: new Uint8Array(await pdf.arrayBuffer()) });
      } finally { frame.remove(); }
      await saveBlob(makeZip(entries), `Ho-so-thau-${plainName(pack || new Date().toISOString().slice(0, 10))}.zip`);
      toast(`Đã tạo bộ hồ sơ: ${entries.length} file`);
    } catch (e) { toast(e instanceof Error ? e.message : "Không tạo được bộ hồ sơ", true); } finally { setBusy(""); }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <section className="card p-4 space-y-3">
        <h2 className="font-semibold">1. Chọn hàng hóa dự thầu</h2>
        <label className="relative block"><Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-8" placeholder="Tìm mã, tên hàng" /></label>
        <ul className="max-h-[55vh] overflow-y-auto divide-y divide-line text-sm">
          {shown.map((p) => {
            const n = docsOf.get(p.id)?.length ?? 0;
            return (
              <li key={p.id}>
                <label className="flex items-center gap-2 py-1.5 cursor-pointer">
                  <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked((s) => (e.target.checked ? [...s, p.id] : s.filter((x) => x !== p.id)))} />
                  <span className="flex-1"><b>{p.code}</b> · {p.name}</span>
                  <span className={`text-xs whitespace-nowrap ${n ? "text-emerald-700" : "text-muted"}`}>{n} giấy tờ</span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
      <section className="card p-4 space-y-3 h-fit">
        <h2 className="font-semibold">2. Thông tin gói thầu</h2>
        <label className="block"><span className="label">Tên gói thầu</span><input value={pack} onChange={(e) => setPack(e.target.value)} className="input" placeholder="VD: Mua sắm máy xét nghiệm sinh hóa 2027" /></label>
        <label className="block"><span className="label">Bên mời thầu</span><input value={owner} onChange={(e) => setOwner(e.target.value)} className="input" /></label>
        <h2 className="font-semibold pt-2">3. Bộ hồ sơ ({sel.length} hàng hóa)</h2>
        {!sel.length ? <p className="text-sm text-muted">Chưa chọn hàng hóa.</p> : (
          <ol className="text-sm space-y-2 list-decimal pl-5">
            {sel.map((p) => (
              <li key={p.id}><b>{p.code}</b> · {p.name}
                <ul className="text-xs text-muted list-disc pl-4">
                  {(docsOf.get(p.id) ?? []).map((d) => <li key={d.id} className={d.state === "het_han" ? "text-danger" : ""}>{KIND[d.kind] ?? d.kind}: {d.title}{d.state === "het_han" ? " (hết hạn)" : ""}</li>)}
                  {!(docsOf.get(p.id) ?? []).length && <li className="text-amber-700">Chưa có giấy tờ – thêm ở Giấy tờ & hạn, chọn đúng hàng hóa</li>}
                </ul>
              </li>
            ))}
          </ol>
        )}
        {expired.length > 0 && <p className="text-sm text-danger flex gap-1.5"><AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />{expired.length} giấy tờ đã hết hạn, nên gia hạn trước khi nộp thầu.</p>}
        <button type="button" className="btn-primary w-full" disabled={!!busy || !sel.length} onClick={build}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileArchive className="w-4 h-4" />}{busy || "Tạo bộ hồ sơ (.zip)"}
        </button>
        <p className="text-xs text-muted">Giấy tờ lấy từ trang <Link href="/giay-to" className="text-primary hover:underline">Giấy tờ & hạn</Link> (chọn ô “Hàng hóa”, tải file vào nút Hồ sơ của từng dòng). File zip gồm mục lục PDF và các thư mục theo thứ tự hàng hóa.</p>
      </section>
    </div>
  );
}
