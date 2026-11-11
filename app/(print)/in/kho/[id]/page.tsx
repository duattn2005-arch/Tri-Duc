import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, FilePlus2 } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { canStock, getProfile } from "@/lib/auth";
import { getQuoteSettings } from "@/lib/quote-settings";
import { vndInWords } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

type Item = { id: string; quantity: number; unit_price: number; amount: number; lot_no: string; expiry_date: string | null; serial: string; warehouses: { name: string } | null; product_services: { code: string; name: string; unit: string } | null };
type D = {
  id: string; code: string; kind: "in" | "out"; doc_date: string; reason: string | null; partner_name: string | null; invoice_no: string | null; note: string | null; total: number;
  suppliers: { name: string; address: string | null } | null; customers: { name: string; address: string | null } | null; creator: { full_name: string } | null; stock_doc_items: Item[];
};

const n = (v: number) => Math.round(Number(v)).toLocaleString("vi-VN");
const q = (v: number) => Number(v).toLocaleString("vi-VN", { maximumFractionDigits: 2 });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("stock_docs").select("code").eq("id", id).maybeSingle();
  return { title: `Phieu-kho-${data?.code ?? ""}` };
}

// Phiếu nhập kho mẫu 01-VT / phiếu xuất kho mẫu 02-VT (Thông tư 200/2014/TT-BTC); in hoặc "Lưu dưới dạng PDF"
export default async function PrintStockDoc({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!canStock(profile.role)) redirect("/");
  const supabase = await createClient();
  const [s, { data }] = await Promise.all([
    getQuoteSettings(),
    supabase.from("stock_docs").select("*, suppliers(name, address), customers(name, address), creator:profiles!created_by(full_name), stock_doc_items(id, quantity, unit_price, amount, lot_no, expiry_date, serial, warehouses(name), product_services(code, name, unit))").eq("id", id).maybeSingle(),
  ]);
  if (!data) notFound();
  const d = data as unknown as D;
  const inDoc = d.kind === "in";
  const [yy, mm, dd] = d.doc_date.split("-");
  const th = "border border-black px-1.5 py-1 font-bold text-center align-middle";
  const td = "border border-black px-1.5 py-1 align-top";
  const whNames = [...new Set(d.stock_doc_items.map((it) => it.warehouses?.name).filter(Boolean))].join(", ") || "Kho công ty";
  const signers = inDoc
    ? ["Người lập phiếu", "Người giao hàng", "Thủ kho", "Kế toán trưởng"]
    : ["Người lập phiếu", "Người nhận hàng", "Thủ kho", "Kế toán trưởng", "Giám đốc"];

  return (
    <>
      <style>{`@page { size: A4; margin: 0; }
        @media print { body { background: #fff !important; } .sheet { padding: 14mm 15mm !important; } }
        .vt { font-family: "Times New Roman", "Noto Serif", "Liberation Serif", serif; }
        .vt tr { break-inside: avoid; }`}</style>
      <div className="w-[210mm] max-w-full mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden px-2">
        <div className="flex gap-2">
          <Link href="/kho/phieu" className="btn-outline"><ArrowLeft className="w-4 h-4" />Phiếu kho</Link>
          <Link href={`/kho/lap-phieu?loai=${inDoc ? "nhap" : "xuat"}`} className="btn-outline"><FilePlus2 className="w-4 h-4" />Lập phiếu mới</Link>
        </div>
        <PrintButton label="In / Lưu PDF" />
      </div>
      <article className="vt sheet w-[210mm] min-h-[297mm] mx-auto bg-white shadow-lg print:shadow-none px-[15mm] py-[14mm] print:w-auto print:min-h-0 text-[13.5px] leading-[1.45] text-black">
        <header className="flex justify-between gap-6">
          <div>
            <p><b>Đơn vị:</b> {s["company.name"]}</p>
            {s["company.address"] && <p><b>Địa chỉ:</b> {s["company.address"]}</p>}
          </div>
          <div className="text-center shrink-0">
            <p className="font-bold">Mẫu số {inDoc ? "01 - VT" : "02 - VT"}</p>
            <p className="italic text-[12px]">(Ban hành theo Thông tư số 200/2014/TT-BTC<br />ngày 22/12/2014 của Bộ Tài chính)</p>
          </div>
        </header>

        <h1 className="text-center text-[22px] font-bold uppercase mt-6">{inDoc ? "Phiếu nhập kho" : "Phiếu xuất kho"}</h1>
        <p className="text-center italic">Ngày {dd} tháng {mm} năm {yy}</p>
        <p className="text-center">Số: <b>{d.code}</b></p>

        <div className="mt-4 space-y-0.5">
          {inDoc ? <>
            <p>- Họ và tên người giao: {d.partner_name ?? ""}</p>
            <p>- Theo hóa đơn số {d.invoice_no || "........"} của {d.suppliers?.name ?? ""}</p>
            <p>- Lý do nhập: {d.reason ?? ""}</p>
            <p>- Nhập tại kho: {whNames}</p>
          </> : <>
            <p>- Họ và tên người nhận hàng: {d.partner_name ?? ""}{d.customers && <> — Đơn vị: {d.customers.name}</>}</p>
            {d.customers?.address && <p>- Địa chỉ: {d.customers.address}</p>}
            <p>- Lý do xuất kho: {d.reason ?? ""}</p>
            <p>- Xuất tại kho: {whNames}</p>
          </>}
          {d.note && <p>- Ghi chú: {d.note}</p>}
        </div>

        <table className="w-full border-collapse mt-3 text-[13px]">
          <thead>
            <tr>
              <th rowSpan={2} className={`${th} w-[9mm]`}>STT</th>
              <th rowSpan={2} className={th}>Tên, nhãn hiệu, quy cách, phẩm chất vật tư, dụng cụ, sản phẩm, hàng hóa</th>
              <th rowSpan={2} className={`${th} w-[20mm]`}>Mã số</th>
              <th rowSpan={2} className={`${th} w-[13mm]`}>Đơn vị tính</th>
              <th colSpan={2} className={th}>Số lượng</th>
              <th rowSpan={2} className={`${th} w-[22mm]`}>Đơn giá</th>
              <th rowSpan={2} className={`${th} w-[26mm]`}>Thành tiền</th>
            </tr>
            <tr>
              <th className={`${th} w-[14mm] font-normal`}>Yêu cầu</th>
              <th className={`${th} w-[14mm] font-normal`}>{inDoc ? "Thực nhập" : "Thực xuất"}</th>
            </tr>
            <tr className="text-center italic">{["A", "B", "C", "D", "1", "2", "3", "4"].map((c) => <td key={c} className={`${td} text-center`}>{c}</td>)}</tr>
          </thead>
          <tbody>
            {d.stock_doc_items.map((it, i) => (
              <tr key={it.id}>
                <td className={`${td} text-center`}>{i + 1}</td>
                <td className={td}>
                  {it.product_services?.name}
                  {(it.lot_no || it.serial) && <span className="block text-[12px] italic">{[it.lot_no && `Số lô: ${it.lot_no}`, it.expiry_date && `HSD: ${it.expiry_date.split("-").reverse().join("/")}`, it.serial && `Serial: ${it.serial}`].filter(Boolean).join(" · ")}</span>}
                </td>
                <td className={`${td} text-center`}>{it.product_services?.code}</td>
                <td className={`${td} text-center`}>{it.product_services?.unit}</td>
                <td className={`${td} text-right`}>{q(it.quantity)}</td>
                <td className={`${td} text-right`}>{q(it.quantity)}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{n(it.unit_price)}</td>
                <td className={`${td} text-right whitespace-nowrap`}>{n(it.amount)}</td>
              </tr>
            ))}
            <tr><td className={td} /><td className={`${td} font-bold text-center`}>Cộng</td><td className={td} colSpan={5} /><td className={`${td} text-right font-bold whitespace-nowrap`}>{n(d.total)}</td></tr>
          </tbody>
        </table>

        <div className="break-inside-avoid">
          <p className="mt-3">- Tổng số tiền (viết bằng chữ): <i>{vndInWords(Number(d.total))}</i></p>
          <p>- Số chứng từ gốc kèm theo: ........................</p>
          <p className="text-right italic mt-3 pr-4">Ngày {dd} tháng {mm} năm {yy}</p>
          <section className="mt-2 grid text-center" style={{ gridTemplateColumns: `repeat(${signers.length}, minmax(0, 1fr))` }}>
            {signers.map((x, i) => (
              <div key={x}>
                <p className="font-bold">{x}</p>
                <p className="italic text-[12px]">(Ký, họ tên{x === "Giám đốc" ? ", đóng dấu" : ""})</p>
                <p className="mt-20 font-bold">{i === 0 ? d.creator?.full_name ?? "" : i === 1 ? d.partner_name ?? "" : ""}</p>
              </div>
            ))}
          </section>
        </div>
      </article>
    </>
  );
}
