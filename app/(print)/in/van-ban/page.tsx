import Link from "@/components/Link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { PrintLogo } from "@/components/PrintLogo";
import { getProfile } from "@/lib/auth";
import { getQuoteSettings } from "@/lib/quote-settings";
import { lineCalc, vndInWords } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { docTemplates, type TemplateKey } from "@/lib/templates";

type Cust = { name: string; address: string | null; billing_address: string | null; tax_code: string | null; phone: string | null; representative: string | null; contact_name: string | null; email: string | null };
type Item = { id: string; position: number; name: string; description: string | null; unit: string; quantity: number; unit_price: number; discount_pct: number; vat_rate: number | null };
type Quote = { code: string; subject: string; total: number; payment_terms: string | null; delivery_terms: string | null; delivery_place: string | null; warranty_terms: string | null; customers: Cust | null; quotation_items: Item[] };

const n = (v: number) => Math.round(Number(v)).toLocaleString("vi-VN");
const DOTS = "…………………………";

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ mau?: string }> }) {
  const { mau } = await searchParams;
  return { title: docTemplates[mau as TemplateKey]?.title ?? "Văn bản" };
}

// Bản in văn bản mẫu: tờ A4 sửa được trực tiếp (contentEditable) trước khi In / Tải PDF / Tải Word
export default async function Page({ searchParams }: { searchParams: Promise<{ mau?: string; bg?: string; kh?: string }> }) {
  const { mau = "hop-dong", bg, kh } = await searchParams;
  const tpl = docTemplates[mau as TemplateKey];
  if (!tpl) notFound();
  await getProfile();
  const supabase = await createClient();
  const custCols = "name, address, billing_address, tax_code, phone, representative, contact_name, email";
  const [s, quoteRes, custRes] = await Promise.all([
    getQuoteSettings(),
    bg ? supabase.from("quotations").select(`code, subject, total, payment_terms, delivery_terms, delivery_place, warranty_terms, customers(${custCols}), quotation_items(*)`).eq("id", bg).maybeSingle() : Promise.resolve({ data: null }),
    kh ? supabase.from("customers").select(custCols).eq("id", kh).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const q = quoteRes.data as unknown as Quote | null;
  const c = (q?.customers ?? (custRes.data as unknown as Cust | null)) ?? null;
  const items = [...(q?.quotation_items ?? [])].sort((a, b) => a.position - b.position);
  const total = Number(q?.total ?? 0);
  const now = new Date();
  const today = `ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`;
  const td = "border border-black px-1.5 py-1 align-top";
  const th = "border border-black px-1.5 py-1 font-bold text-center align-middle";

  const partyA = (label: string) => (
    <div className="mt-3">
      <p className="font-bold uppercase">{label}: {c?.name ?? DOTS}</p>
      <p>Địa chỉ: {c?.billing_address || c?.address || DOTS}</p>
      <p>Mã số thuế: {c?.tax_code || DOTS} &nbsp;&nbsp; Điện thoại: {c?.phone || DOTS}</p>
      <p>Đại diện: {c?.representative || DOTS} &nbsp;&nbsp; Chức vụ: {DOTS}</p>
    </div>
  );
  const partyB = (label: string) => (
    <div className="mt-3">
      <p className="font-bold uppercase">{label}: {s["company.name"]}</p>
      <p>Địa chỉ: {s["company.address"] || DOTS}</p>
      <p>Mã số thuế: {s["company.tax_code"] || DOTS} &nbsp;&nbsp; Điện thoại: {s["company.phone"] || DOTS}</p>
      <p>Đại diện: {DOTS} &nbsp;&nbsp; Chức vụ: Giám đốc</p>
      {mau !== "ban-giao" && mau !== "nghiem-thu" && s["company.bank"] && <p className="whitespace-pre-line">{s["company.bank"]}</p>}
    </div>
  );
  const itemTable = (withSerial = false) => (
    <table className="w-full border-collapse mt-2 text-[13px]">
      <thead><tr>
        <th className={`${th} w-[9mm]`}>STT</th><th className={th}>Tên hàng hóa, dịch vụ</th><th className={`${th} w-[14mm]`}>ĐVT</th><th className={`${th} w-[13mm]`}>SL</th>
        {withSerial ? <><th className={`${th} w-[32mm]`}>Số serial</th><th className={`${th} w-[28mm]`}>Tình trạng</th></>
          : <><th className={`${th} w-[26mm]`}>Đơn giá (VNĐ)</th><th className={`${th} w-[28mm]`}>Thành tiền (VNĐ)</th></>}
      </tr></thead>
      <tbody>
        {(items.length ? items : [null, null, null]).map((it, i) => {
          if (!it) return <tr key={i}><td className={`${td} text-center`}>{i + 1}</td><td className={td}>&nbsp;</td><td className={td} /><td className={td} /><td className={td} /><td className={td} /></tr>;
          const k = lineCalc(Number(it.quantity), Number(it.unit_price), Number(it.discount_pct), it.vat_rate == null ? null : Number(it.vat_rate));
          return (
            <tr key={it.id}>
              <td className={`${td} text-center`}>{i + 1}</td>
              <td className={td}><b>{it.name}</b>{it.description && <span className="block whitespace-pre-line">{it.description}</span>}</td>
              <td className={`${td} text-center`}>{it.unit}</td>
              <td className={`${td} text-center`}>{Number(it.quantity).toLocaleString("vi-VN")}</td>
              {withSerial ? <><td className={td} /><td className={`${td} text-center`}>Mới 100%</td></>
                : <><td className={`${td} text-right`}>{n(it.unit_price)}</td><td className={`${td} text-right`}>{n(k.amount - k.discount + k.tax)}</td></>}
            </tr>
          );
        })}
        {!withSerial && (
          <>
            <tr><td className={`${td} text-right font-bold`} colSpan={5}>Tổng cộng (đã gồm thuế VAT nếu có)</td><td className={`${td} text-right font-bold`}>{total ? n(total) : ""}</td></tr>
            <tr><td className={`${td} italic`} colSpan={6}>Bằng chữ: {total ? `${vndInWords(total)}.` : DOTS}</td></tr>
          </>
        )}
      </tbody>
    </table>
  );
  const signs = (a: string, b: string) => (
    <div className="grid grid-cols-2 text-center mt-8 break-inside-avoid">
      <div><p className="font-bold uppercase">{a}</p><p className="italic text-[12px]">(Ký, ghi rõ họ tên, đóng dấu)</p><div className="h-[28mm]" /></div>
      <div><p className="font-bold uppercase">{b}</p><p className="italic text-[12px]">(Ký, ghi rõ họ tên, đóng dấu)</p><div className="h-[28mm]" /></div>
    </div>
  );
  const ref = q ? ` (theo báo giá số ${q.code})` : "";

  return (
    <>
      <style>{`@page { size: A4; margin: 0; } @media print { body { background:#fff !important; } .sheet { padding: 16mm 18mm !important; } }
        .doc { font-family: "Times New Roman", "Noto Serif", serif; } .doc [contenteditable]:focus { outline: 2px dashed #1a73d9; outline-offset: 4px; }`}</style>
      <div className="w-[210mm] max-w-full mx-auto mb-3 flex flex-wrap items-center justify-between gap-2 print:hidden px-2">
        <Link href="/van-ban" className="btn-outline"><ArrowLeft className="w-4 h-4" />Chọn mẫu khác</Link>
        <PrintButton fileName={`${tpl.title}${c?.name ? ` - ${c.name}` : ""}`} />
      </div>
      <p className="w-[210mm] max-w-full mx-auto mb-2 px-2 text-sm text-[#b45309] print:hidden">Bấm vào chữ trên tờ để sửa trực tiếp (chỗ “……” là thông tin cần điền). Sửa xong bấm In / Tải PDF / Tải Word.</p>
      <article className="doc sheet w-[210mm] min-h-[297mm] mx-auto bg-white shadow-lg print:shadow-none px-[18mm] py-[16mm] print:w-auto print:min-h-0 text-[14px] leading-[1.5] text-black">
        <div contentEditable suppressContentEditableWarning>
          <div className="grid grid-cols-[1fr_1.4fr] gap-3 items-start text-center">
            <div><PrintLogo height={44} /><p className="text-[12px] font-bold uppercase mt-1">{s["company.name"]}</p><p className="text-[12px]">Số: …… /{mau === "hop-dong" ? "HĐMB" : mau === "de-nghi-tt" ? "ĐNTT" : "BB"}-TĐ</p></div>
            <div><p className="font-bold">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p><p className="font-bold underline underline-offset-4">Độc lập – Tự do – Hạnh phúc</p><p className="italic mt-2">Hà Nội, {today}</p></div>
          </div>
          <h1 className="text-center text-[20px] font-bold uppercase mt-6">{tpl.title}</h1>
          {q && <p className="text-center italic">V/v: {q.subject}</p>}

          {mau === "hop-dong" && <>
            <div className="mt-4 italic">
              <p>– Căn cứ Bộ luật Dân sự số 91/2015/QH13 ngày 24/11/2015;</p>
              <p>– Căn cứ Luật Thương mại số 36/2005/QH11 ngày 14/6/2005;</p>
              <p>– Căn cứ nhu cầu và khả năng của hai bên.</p>
            </div>
            <p className="mt-2">Hôm nay, {today}, chúng tôi gồm:</p>
            {partyA("Bên mua (Bên A)")}
            {partyB("Bên bán (Bên B)")}
            <p className="mt-3">Hai bên thống nhất ký kết hợp đồng mua bán với các điều khoản sau:</p>
            <p className="mt-3 font-bold">Điều 1. Hàng hóa, số lượng, giá trị{ref}</p>
            {itemTable()}
            <p className="mt-3 font-bold">Điều 2. Thanh toán</p>
            <p>{q?.payment_terms || "Bên A thanh toán cho Bên B 100% giá trị hợp đồng bằng chuyển khoản trong vòng …… ngày kể từ ngày nhận đủ hàng, biên bản bàn giao và hóa đơn GTGT."}</p>
            <p className="mt-3 font-bold">Điều 3. Giao hàng</p>
            <p>Thời gian giao hàng: {q?.delivery_terms || DOTS}. Địa điểm giao hàng: {q?.delivery_place || c?.address || DOTS}.</p>
            <p>Bên B chịu chi phí vận chuyển, lắp đặt, hướng dẫn sử dụng tại nơi giao hàng.</p>
            <p className="mt-3 font-bold">Điều 4. Bảo hành</p>
            <p>{q?.warranty_terms || "Thiết bị được bảo hành …… tháng kể từ ngày ký biên bản bàn giao, nghiệm thu theo tiêu chuẩn của nhà sản xuất."}</p>
            <p className="mt-3 font-bold">Điều 5. Trách nhiệm của các bên</p>
            <p>Bên B giao hàng đúng chủng loại, chất lượng, số lượng, kèm đầy đủ chứng từ (CO, CQ, hóa đơn GTGT, hướng dẫn sử dụng). Bên A tiếp nhận, kiểm tra hàng và thanh toán đúng hạn.</p>
            <p className="mt-3 font-bold">Điều 6. Điều khoản chung</p>
            <p>Hai bên cam kết thực hiện đúng các điều khoản của hợp đồng. Mọi tranh chấp được giải quyết bằng thương lượng; nếu không thành sẽ đưa ra Tòa án có thẩm quyền. Hợp đồng có hiệu lực kể từ ngày ký, lập thành 04 bản có giá trị pháp lý như nhau, mỗi bên giữ 02 bản.</p>
            {signs("Đại diện bên A", "Đại diện bên B")}
          </>}

          {mau === "ban-giao" && <>
            <p className="mt-4">Hôm nay, {today}, tại {q?.delivery_place || c?.address || DOTS}, chúng tôi gồm:</p>
            {partyA("Bên nhận (Bên A)")}
            {partyB("Bên giao (Bên B)")}
            <p className="mt-3">Bên B tiến hành bàn giao cho Bên A các thiết bị sau{ref}:</p>
            {itemTable(true)}
            <p className="mt-3">Kèm theo: tài liệu hướng dẫn sử dụng, phiếu bảo hành, CO, CQ (nếu có).</p>
            <p className="mt-2">Bên A đã kiểm tra số lượng, chủng loại, tình trạng thiết bị và đồng ý nhận bàn giao. Biên bản lập thành 02 bản, mỗi bên giữ 01 bản có giá trị như nhau.</p>
            {signs("Đại diện bên nhận", "Đại diện bên giao")}
          </>}

          {mau === "nghiem-thu" && <>
            <p className="mt-4">Hôm nay, {today}, tại {q?.delivery_place || c?.address || DOTS}, chúng tôi gồm:</p>
            {partyA("Đại diện bên A")}
            {partyB("Đại diện bên B")}
            <p className="mt-3">Hai bên cùng tiến hành nghiệm thu các thiết bị{ref}:</p>
            {itemTable(true)}
            <p className="mt-3 font-bold">Kết quả nghiệm thu:</p>
            <p>– Thiết bị được lắp đặt đúng vị trí, đủ phụ kiện theo cấu hình.</p>
            <p>– Thiết bị đã được chạy thử, hoạt động ổn định, đạt thông số kỹ thuật của nhà sản xuất.</p>
            <p>– Bên B đã hướng dẫn sử dụng, bảo quản cho cán bộ của Bên A.</p>
            <p className="mt-2 font-bold">Kết luận: Thiết bị đạt yêu cầu, đồng ý nghiệm thu và đưa vào sử dụng.</p>
            {signs("Đại diện bên A", "Đại diện bên B")}
          </>}

          {mau === "thanh-ly" && <>
            <p className="mt-4 italic">– Căn cứ hợp đồng số …… ký ngày …… giữa hai bên{ref};</p>
            <p className="italic">– Căn cứ biên bản bàn giao, nghiệm thu thiết bị.</p>
            <p className="mt-2">Hôm nay, {today}, chúng tôi gồm:</p>
            {partyA("Bên A")}
            {partyB("Bên B")}
            <p className="mt-3">Hai bên thống nhất thanh lý hợp đồng với nội dung sau:</p>
            <p className="mt-2">1. Bên B đã giao hàng, lắp đặt, hướng dẫn sử dụng đầy đủ theo hợp đồng.</p>
            <p>2. Giá trị hợp đồng thực hiện: <b>{total ? `${n(total)} đồng` : DOTS}</b>{total ? ` (Bằng chữ: ${vndInWords(total)})` : ""}.</p>
            <p>3. Bên A đã thanh toán: {DOTS} đồng. Số tiền còn phải thanh toán: {DOTS} đồng.</p>
            <p>4. Bên B tiếp tục thực hiện nghĩa vụ bảo hành theo hợp đồng.</p>
            <p className="mt-2">Hợp đồng được thanh lý kể từ ngày ký biên bản này. Biên bản lập thành 04 bản, mỗi bên giữ 02 bản có giá trị như nhau.</p>
            {signs("Đại diện bên A", "Đại diện bên B")}
          </>}

          {mau === "de-nghi-tt" && <>
            <p className="mt-4"><b>Kính gửi:</b> {c?.name ?? DOTS}</p>
            <p>Địa chỉ: {c?.billing_address || c?.address || DOTS}</p>
            <p className="mt-3">Căn cứ hợp đồng số …… ký ngày ……{ref} và biên bản bàn giao, nghiệm thu thiết bị;</p>
            <p>{s["company.name"]} đã hoàn thành việc cung cấp hàng hóa, dịch vụ theo hợp đồng. Kính đề nghị Quý đơn vị thanh toán số tiền:</p>
            <p className="mt-2 text-[16px]"><b>{total ? `${n(total)} đồng` : `${DOTS} đồng`}</b></p>
            <p className="italic">(Bằng chữ: {total ? vndInWords(total) : DOTS})</p>
            {items.length > 0 && itemTable()}
            <p className="mt-3 font-bold">Thông tin chuyển khoản:</p>
            <p className="whitespace-pre-line">{s["company.bank"] || DOTS}</p>
            <p className="mt-3">Trân trọng cảm ơn sự hợp tác của Quý đơn vị.</p>
            <div className="grid grid-cols-2 text-center mt-8 break-inside-avoid"><div /><div><p className="font-bold uppercase">{s["company.name"]}</p><p className="italic text-[12px]">(Ký, ghi rõ họ tên, đóng dấu)</p><div className="h-[28mm]" /></div></div>
          </>}
        </div>
      </article>
    </>
  );
}
