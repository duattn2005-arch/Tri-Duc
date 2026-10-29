import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { PrintButton } from "@/components/PrintButton";
import { canSell, getProfile } from "@/lib/auth";
import { fmtDate } from "@/lib/format";
import { getQuoteSettings } from "@/lib/quote-settings";
import { lineCalc, quoteStatusLabel, vndInWords, type QuoteStatus } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

type Item = { id: string; position: number; name: string; description: string | null; unit: string; quantity: number; unit_price: number; discount_pct: number; vat_rate: number | null };
type Q = {
  id: string; code: string; status: QuoteStatus; subject: string; issue_date: string; valid_until: string | null; contact_name: string | null; address: string | null; phone: string | null; email: string | null;
  price_terms: string | null; delivery_terms: string | null; delivery_place: string | null; warranty_terms: string | null; payment_terms: string | null; validity_terms: string | null; note: string | null;
  subtotal: number; discount_total: number; tax_total: number; total: number;
  customers: { name: string; address: string | null } | null; creator: { full_name: string; phone: string | null } | null; approver: { full_name: string } | null; quotation_items: Item[];
};

const n = (v: number) => Math.round(Number(v)).toLocaleString("vi-VN");
const qty = (v: number) => (Number(v) < 10 && Number.isInteger(Number(v)) ? String(v).padStart(2, "0") : Number(v).toLocaleString("vi-VN"));

// Tiêu đề trang = tên file mặc định khi "Lưu dưới dạng PDF"
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("quotations").select("code").eq("id", id).maybeSingle();
  return { title: `Bao-gia-${data?.code ?? ""}` };
}

// Bản in A4 từ dữ liệu báo giá đã lưu (theo mẫu báo giá của công ty); in hoặc "Lưu dưới dạng PDF"
export default async function PrintQuote({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  if (!canSell(profile.role)) redirect("/");
  const supabase = await createClient();
  const [s, { data }] = await Promise.all([
    getQuoteSettings(),
    supabase.from("quotations").select("*, customers(name, address), creator:profiles!created_by(full_name, phone), approver:profiles!approved_by(full_name), quotation_items(*)").eq("id", id).maybeSingle(),
  ]);
  if (!data) notFound(); // RLS: không có quyền xem thì như không tồn tại
  const q = data as unknown as Q;
  const items = [...q.quotation_items].sort((a, b) => a.position - b.position);
  const showDisc = items.some((i) => Number(i.discount_pct) > 0);
  const showVat = items.some((i) => i.vat_rate != null);
  const draft = !["approved", "sent", "accepted"].includes(q.status);
  const terms = ([
    ["Giá cả", q.price_terms], ["Thời hạn giao hàng", q.delivery_terms], ["Địa điểm giao hàng", q.delivery_place],
    ["Bảo hành", q.warranty_terms], ["Phương thức thanh toán", q.payment_terms],
  ] as const).filter(([, v]) => v);
  const th = "border border-black px-1.5 py-1 font-bold text-center align-middle";
  const td = "border border-black px-1.5 py-1 align-top";

  return (
    <>
      <style>{`@page { size: A4; margin: 0; }
        @media print {
          body { background: #fff !important; }
          .sheet { padding: 14mm 15mm 16mm !important; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
        }
        .quote { font-family: "Times New Roman", "Noto Serif", "Liberation Serif", serif; }
        .quote tr { break-inside: avoid; }`}</style>
      <div className="w-[210mm] max-w-full mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden px-2">
        <Link href={`/bao-gia/${q.id}`} className="btn-outline"><ArrowLeft className="w-4 h-4" />Quay lại báo giá</Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#505f76] hidden sm:inline">Chọn &quot;Lưu dưới dạng PDF&quot; trong hộp thoại in để tải file PDF</span>
          <PrintButton label="In / Lưu PDF" />
        </div>
      </div>
      {draft && <p className="w-[210mm] max-w-full mx-auto mb-2 px-2 text-sm text-[#b45309] print:hidden">Báo giá đang ở trạng thái “{quoteStatusLabel[q.status]}”: bản in có dòng chữ BẢN NHÁP cho tới khi được duyệt.</p>}
      <article className="quote sheet relative w-[210mm] min-h-[297mm] mx-auto bg-white shadow-lg print:shadow-none px-[15mm] py-[14mm] print:w-auto print:min-h-0 text-[13.5px] leading-[1.45] text-black">
        {/* Khi in: fixed để chữ BẢN NHÁP lặp lại trên mọi trang */}
        {draft && <span className="pointer-events-none absolute print:fixed inset-x-0 top-[38%] print:top-[42%] text-center text-[64px] font-bold tracking-[0.2em] text-black/[0.06] -rotate-12 select-none" aria-hidden>BẢN NHÁP</span>}
        <header className="flex items-center gap-5">
          <div className="shrink-0"><BrandLogo height={58} /></div>
          <div className="min-w-0">
            <p className="text-[17px] font-bold uppercase leading-tight">{s["company.name"]}</p>
            {s["company.address"] && <p>Trụ sở: {s["company.address"]}</p>}
            {s["company.phone"] && <p>Tel: {s["company.phone"]}</p>}
            <p className="flex flex-wrap gap-x-10">{s["company.email"] && <span>Email: {s["company.email"]}</span>}{s["company.website"] && <span>Website: {s["company.website"]}</span>}</p>
            {s["company.tax_code"] && <p>MST: {s["company.tax_code"]}</p>}
          </div>
        </header>

        <h1 className="text-center text-[24px] font-bold uppercase mt-6 mb-4">Bảng báo giá</h1>
        <table className="mx-auto w-[88%] text-[13px] italic border-collapse">
          <tbody>
            {[
              [`Số: ${q.code}`, `Người nhận: ${q.contact_name || q.customers?.name || ""}`],
              [`Ngày báo giá: ${fmtDate(q.issue_date)}`, `Email: ${q.email ?? ""}`],
              [`Người báo giá: ${q.creator?.full_name ?? ""}`, `ĐTDĐ/ĐTCĐ liên hệ: ${q.phone ?? ""}`],
              [`ĐTDĐ liên hệ: ${q.creator?.phone ?? ""}`, q.valid_until ? `Hiệu lực đến: ${fmtDate(q.valid_until)}` : "Báo giá cho quý khách hàng"],
            ].map(([a, b], i) => (
              <tr key={i}><td className="border border-dotted border-[#1e3a8a] px-1.5 py-0.5 w-1/2">{a}</td><td className="border border-dotted border-[#1e3a8a] px-1.5 py-0.5">{b}</td></tr>
            ))}
          </tbody>
        </table>

        <p className="mt-5 font-bold italic"><span className="underline">Kính gửi :</span> {q.customers?.name}</p>
        {q.address && <p className="italic">Địa chỉ: {q.address}</p>}
        <p className="mt-3 text-justify">{s["quote.intro"]}</p>
        <p className="mt-1"><b>Nội dung:</b> {q.subject}</p>

        <table className="w-full border-collapse mt-3 text-[13px]">
          <thead>
            <tr>
              <th className={`${th} w-[9mm]`}>STT</th>
              <th className={th}>Tên thiết bị, vật tư, dịch vụ</th>
              <th className={`${th} w-[15mm]`}>Đơn vị tính</th>
              <th className={`${th} w-[13mm]`}>Số lượng</th>
              <th className={`${th} w-[25mm]`}>Đơn giá<br />(VNĐ)</th>
              {showDisc && <th className={`${th} w-[12mm]`}>CK<br />(%)</th>}
              {showVat && <th className={`${th} w-[12mm]`}>VAT<br />(%)</th>}
              <th className={`${th} w-[27mm]`}>Thành tiền<br />(VNĐ)</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it, i) => {
              const c = lineCalc(Number(it.quantity), Number(it.unit_price), Number(it.discount_pct), it.vat_rate == null ? null : Number(it.vat_rate));
              return (
                <tr key={it.id}>
                  <td className={`${td} text-center`}>{String(i + 1).padStart(2, "0")}</td>
                  <td className={td}><p className="font-bold">{it.name}</p>{it.description && <p className="whitespace-pre-line">{it.description}</p>}</td>
                  <td className={`${td} text-center`}>{it.unit}</td>
                  <td className={`${td} text-center`}>{qty(it.quantity)}</td>
                  <td className={`${td} text-right whitespace-nowrap`}>{n(it.unit_price)}</td>
                  {showDisc && <td className={`${td} text-center`}>{Number(it.discount_pct) ? Number(it.discount_pct) : ""}</td>}
                  {showVat && <td className={`${td} text-center`}>{it.vat_rate == null ? "" : Number(it.vat_rate)}</td>}
                  <td className={`${td} text-right whitespace-nowrap`}>{n(c.amount - c.discount)}</td>
                </tr>
              );
            })}
          </tbody>
          <tbody className="break-inside-avoid">
            {(showDisc || showVat) && <>
              <tr><td className={`${td} text-right`} colSpan={5 + +showDisc + +showVat}>Cộng tiền hàng{showDisc && ` (đã trừ chiết khấu ${n(q.discount_total)})`}</td><td className={`${td} text-right`}>{n(Number(q.subtotal) - Number(q.discount_total))}</td></tr>
              {showVat && <tr><td className={`${td} text-right`} colSpan={5 + +showDisc + +showVat}>Thuế VAT</td><td className={`${td} text-right`}>{n(q.tax_total)}</td></tr>}
            </>}
            <tr><td className={`${td} text-right font-bold`} colSpan={5 + +showDisc + +showVat}>Tổng cộng</td><td className={`${td} text-right font-bold whitespace-nowrap`}>{n(q.total)}</td></tr>
            <tr><td className={`${td} italic`} colSpan={6 + +showDisc + +showVat}>Bằng chữ: {vndInWords(Number(q.total))}.</td></tr>
          </tbody>
        </table>

        <section className="mt-5">
          <p className="font-bold underline break-after-avoid">Các điều khoản chung:</p>
          <ul className="list-disc pl-6 mt-1 space-y-0.5">
            {terms.map(([k, v]) => (
              <li key={k}><b>{k}:</b> <span className="whitespace-pre-line">{v}</span></li>
            ))}
          </ul>
          {s["company.bank"] && (
            <div className="mt-1 pl-2 break-inside-avoid">
              <p className="italic">Thông tin chuyển khoản:</p>
              {s["company.bank"].split("\n").filter(Boolean).map((l, i) => <p key={i} className="pl-3">- <i>{l}</i></p>)}
            </div>
          )}
        </section>

        {/* Hiệu lực + lời kết + chữ ký đi cùng nhau: chữ ký không bị đẩy sang trang mới một mình */}
        <div className="break-inside-avoid">
          {q.validity_terms && <p className="mt-1 font-bold">Báo giá có giá trị: {q.validity_terms}</p>}
          {q.note && <p className="mt-1 whitespace-pre-line"><b>Ghi chú:</b> {q.note}</p>}
          {s["quote.closing"] && <p className="mt-4 font-bold italic">{s["quote.closing"]}</p>}
          <section className="mt-6 grid grid-cols-2 text-center">
            <div><p className="font-bold uppercase">Người lập</p><p className="italic text-[12px]">(Ký, ghi rõ họ tên)</p><p className="mt-20 font-bold">{q.creator?.full_name}</p></div>
            <div><p className="font-bold uppercase">Đại diện công ty</p><p className="italic text-[12px]">(Ký tên, đóng dấu)</p><p className="mt-20 font-bold">{q.approver?.full_name ?? ""}</p></div>
          </section>
        </div>
      </article>
    </>
  );
}
