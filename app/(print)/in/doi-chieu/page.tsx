import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PrintButton } from "@/components/PrintButton";
import { PrintLogo } from "@/components/PrintLogo";
import { requireModule } from "@/lib/auth";
import { loadDebt } from "@/lib/debt";
import { monthRange } from "@/lib/period";
import { getQuoteSettings } from "@/lib/quote-settings";
import { vndInWords } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";

type Line = { at: string; code: string; ref: string | null; content: string; increase: number; decrease: number };
const n = (v: number) => Math.round(Number(v)).toLocaleString("vi-VN");
const dmy = (s: string) => s.split("-").reverse().join("/");

export const metadata = { title: "Bien-ban-doi-chieu-cong-no" };

// Biên bản đối chiếu công nợ A4 (1 khách: ?kh=, không có kh = mọi khách có số dư/phát sinh trong tháng, mỗi khách 1 trang)
export default async function DebtStatement({ searchParams }: { searchParams: Promise<{ thang?: string; kh?: string; nv?: string }> }) {
  const { thang, kh, nv } = await searchParams;
  await requireModule("cong_no");
  const range = monthRange(thang);
  const [s, all] = await Promise.all([getQuoteSettings(), loadDebt(range.from, range.to)]);
  const list = all.filter((r) => (kh ? r.customer_id === kh : (r.opening || r.increase || r.paid || r.closing) && (!nv || r.owner_id === nv)));
  const supabase = await createClient();
  const lines = await Promise.all(list.map(async (r) => ((await supabase.rpc("debt_lines", { p_customer: r.customer_id, p_from: range.from, p_to: range.to })).data ?? []) as Line[]));
  const [yy, mm] = range.from.split("-");
  const th = "border border-black px-1.5 py-1 font-bold text-center align-middle";
  const td = "border border-black px-1.5 py-1 align-top";

  return (
    <>
      <style>{`@page { size: A4; margin: 0; }
        @media print { body { background: #fff !important; } .sheet { padding: 14mm 15mm !important; } }
        .vt { font-family: "Times New Roman", "Noto Serif", "Liberation Serif", serif; } .vt tr { break-inside: avoid; }`}</style>
      <div className="w-[210mm] max-w-full mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden px-2">
        <Link href={`/cong-no?thang=${yy}-${mm}`} className="btn-outline"><ArrowLeft className="w-4 h-4" />Công nợ</Link>
        <span className="text-sm text-muted">{list.length} biên bản · {range.label}</span>
        <PrintButton label="In / Lưu PDF" />
      </div>
      {!list.length && <p className="text-center text-sm py-20">Không có dữ liệu công nợ trong {range.label.toLowerCase()}</p>}
      {list.map((r, i) => (
        <article key={r.customer_id} className={`vt sheet w-[210mm] min-h-[297mm] mx-auto bg-white shadow-lg print:shadow-none px-[15mm] py-[14mm] print:w-auto print:min-h-0 text-[13.5px] leading-[1.45] text-black mb-6 print:mb-0 ${i ? "break-before-page" : ""}`}>
          <header className="flex items-start justify-between gap-4">
            <PrintLogo height={44} />
            <div className="text-center">
              <p className="font-bold uppercase">Cộng hòa xã hội chủ nghĩa Việt Nam</p>
              <p className="font-bold">Độc lập – Tự do – Hạnh phúc</p>
              <p>―――――――</p>
            </div>
          </header>
          <h1 className="text-center text-[20px] font-bold uppercase mt-4">Biên bản đối chiếu công nợ</h1>
          <p className="text-center italic">Từ ngày {dmy(range.from)} đến ngày {dmy(range.to)}</p>
          <p className="mt-4">Hôm nay, ngày ...... tháng ...... năm {yy}, chúng tôi gồm:</p>
          <div className="mt-2 space-y-0.5">
            <p><b>Bên A (bên bán): {s["company.name"]}</b></p>
            {s["company.address"] && <p>Địa chỉ: {s["company.address"]}</p>}
            <p>{s["company.tax_code"] && <>Mã số thuế: {s["company.tax_code"]} · </>}{s["company.phone"] && <>Điện thoại: {s["company.phone"]}</>}</p>
            <p className="mt-2"><b>Bên B (bên mua): {r.name}</b> ({r.code})</p>
            {r.address && <p>Địa chỉ: {r.address}</p>}
            {r.tax_code && <p>Mã số thuế: {r.tax_code}</p>}
            <p>Đại diện: {r.representative ?? "................................................"}</p>
          </div>
          <p className="mt-3">Cùng đối chiếu công nợ giữa hai bên như sau:</p>
          <table className="w-full border-collapse mt-2 text-[13px]">
            <thead>
              <tr>
                <th className={`${th} w-[9mm]`}>STT</th><th className={`${th} w-[22mm]`}>Ngày</th><th className={`${th} w-[28mm]`}>Chứng từ</th>
                <th className={th}>Diễn giải</th><th className={`${th} w-[28mm]`}>Phát sinh tăng</th><th className={`${th} w-[28mm]`}>Thanh toán</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className={td} /><td className={td} /><td className={td} /><td className={`${td} font-bold`}>Dư nợ đầu kỳ</td><td className={`${td} text-right font-bold`} colSpan={2}>{n(r.opening)}</td></tr>
              {lines[i].map((l, j) => (
                <tr key={`${l.code}-${j}`}>
                  <td className={`${td} text-center`}>{j + 1}</td><td className={`${td} text-center`}>{dmy(l.at)}</td>
                  <td className={td}>{l.code}{l.ref && <span className="block text-[12px]">HĐ {l.ref}</span>}</td><td className={td}>{l.content}</td>
                  <td className={`${td} text-right`}>{Number(l.increase) ? n(l.increase) : ""}</td><td className={`${td} text-right`}>{Number(l.decrease) ? n(l.decrease) : ""}</td>
                </tr>
              ))}
              <tr><td className={td} /><td className={td} /><td className={td} /><td className={`${td} font-bold`}>Cộng phát sinh</td><td className={`${td} text-right font-bold`}>{n(r.increase)}</td><td className={`${td} text-right font-bold`}>{n(r.paid)}</td></tr>
              <tr><td className={td} /><td className={td} /><td className={td} /><td className={`${td} font-bold`}>Dư nợ cuối kỳ</td><td className={`${td} text-right font-bold`} colSpan={2}>{n(r.closing)}</td></tr>
            </tbody>
          </table>
          <div className="break-inside-avoid">
            <p className="mt-3">Kết luận: tính đến ngày {dmy(range.to)}, {r.closing >= 0 ? <>Bên B còn nợ Bên A số tiền <b>{n(r.closing)} đồng</b></> : <>Bên A còn nợ Bên B số tiền <b>{n(-r.closing)} đồng</b></>}.</p>
            <p>(Bằng chữ: <i>{vndInWords(Math.abs(r.closing))}</i>)</p>
            <p className="mt-1">Biên bản được lập thành 02 bản, mỗi bên giữ 01 bản có giá trị như nhau. Trong 07 ngày kể từ ngày nhận, nếu Bên B không có ý kiến phản hồi thì xem như đã xác nhận số liệu trên.</p>
            <section className="mt-6 grid grid-cols-2 text-center">
              {["Đại diện bên A", "Đại diện bên B"].map((x) => (
                <div key={x}><p className="font-bold uppercase">{x}</p><p className="italic text-[12px]">(Ký, họ tên, đóng dấu)</p><p className="mt-24" /></div>
              ))}
            </section>
          </div>
        </article>
      ))}
    </>
  );
}
