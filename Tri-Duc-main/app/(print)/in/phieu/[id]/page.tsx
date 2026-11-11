import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { PrintButton } from "@/components/PrintButton";
import { brand } from "@/config/brand";
import { getProfile } from "@/lib/auth";
import { dayKey, fmtDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { priorityLabel, statusLabel, type Customer, type Priority, type TicketStatus } from "@/lib/types";

type Full = {
  id: string; code: string; title: string; description: string | null; status: TicketStatus; priority: Priority;
  result_note: string | null; signature_path: string | null; signed_by: string | null; signed_at: string | null;
  scheduled_start: string | null; completed_at: string | null; created_at: string;
  tech_signature_path: string | null; tech_signed_at: string | null;
  company_signature_path: string | null; company_signed_name: string | null; company_signed_at: string | null;
  devices: { code: string; name: string; model: string | null; serial: string | null; location: string | null } | null;
  customers: Customer | null;
  technician: { full_name: string; phone: string | null } | null;
  creator: { full_name: string } | null;
};

const fmtDuration = (ms: number) => {
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)} giờ ${m % 60} phút` : `${m} phút`;
};

// Một dòng "nhãn: giá trị" trong bảng thông tin
const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <tr>
    <td className="w-[34%] py-[3px] pr-3 align-top text-[#505f76]">{k}</td>
    <td className="py-[3px] align-top font-medium">{v || "—"}</td>
  </tr>
);

const Section = ({ n, title, children }: { n: string; title: string; children: React.ReactNode }) => (
  <section className="mt-4 break-inside-avoid">
    <h2 className="text-[13px] font-bold uppercase tracking-wide text-[#0e7c86] border-b-2 border-[#0e7c86] pb-1 mb-2">{n}. {title}</h2>
    {children}
  </section>
);

// Tiêu đề trang = tên file mặc định khi "Lưu dưới dạng PDF"
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("tickets").select("code").eq("id", id).maybeSingle();
  return { title: `Bien-ban-sua-chua-${data?.code ?? "phieu"}` };
}

export default async function PrintTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await getProfile();
  const supabase = await createClient();
  const { data } = await supabase
    .from("tickets")
    .select("*, devices(code, name, model, serial, location), customers(*), technician:profiles!technician_id(full_name, phone), creator:profiles!created_by(full_name)")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const t = data as unknown as Full;

  const [{ data: photos }, { data: logs }] = await Promise.all([
    supabase.from("ticket_photos").select("path").eq("ticket_id", id).order("created_at").limit(6),
    supabase.from("scan_logs").select("action, created_at, lat, lng").eq("ticket_id", id).eq("allowed", true).order("created_at"),
  ]);
  const signers = [
    { role: "Đại diện khách hàng", name: t.signed_by, path: t.signature_path, at: t.signed_at },
    { role: "Kỹ thuật viên", name: t.technician?.full_name, path: t.tech_signature_path, at: t.tech_signed_at },
    { role: `Đại diện ${brand.shortName}`, name: t.company_signed_name, path: t.company_signature_path, at: t.company_signed_at },
  ];
  const paths = [...(photos ?? []).map((p) => p.path), ...signers.flatMap((s) => (s.path ? [s.path] : []))];
  const [yy, mm, dd] = dayKey(new Date()).split("-");
  const { data: signed } = paths.length ? await supabase.storage.from("ticket-files").createSignedUrls(paths, 3600) : { data: [] };
  const url = (p: string) => signed?.find((s) => s.path === p)?.signedUrl ?? undefined;

  // Ghép cặp check-in → check-out thành các lượt làm việc tại chỗ
  const visits: { in: string; out: string | null }[] = [];
  for (const l of logs ?? []) {
    if (l.action === "check_in") visits.push({ in: l.created_at, out: null });
    else if (visits.length && !visits.at(-1)!.out) visits.at(-1)!.out = l.created_at;
  }
  const total = visits.reduce((s, v) => s + (v.out ? +new Date(v.out) - +new Date(v.in) : 0), 0);
  const contact = [brand.address, brand.phone && `ĐT: ${brand.phone}`, brand.email && `Email: ${brand.email}`, brand.website, brand.taxCode && `MST: ${brand.taxCode}`].filter(Boolean);

  return (
    <>
      {/* Lề trang = 0 để trình duyệt không in link/ngày giờ ở mép giấy; lề thật nằm trong .sheet và lặp lại mỗi trang */}
      <style>{`@page { size: A4; margin: 0; }
        @media print {
          body { background: #fff !important; }
          .sheet { padding: 12mm 14mm 16mm !important; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
          .sheet-footer { position: fixed; left: 14mm; right: 14mm; bottom: 6mm; margin: 0 !important; }
        }`}</style>
      <div className="w-[210mm] max-w-full mx-auto mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden px-2">
        <Link href={`/phieu/${t.id}`} className="btn-outline"><ArrowLeft className="w-4 h-4" />Quay lại phiếu</Link>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#505f76] hidden sm:inline">Chọn &quot;Lưu dưới dạng PDF&quot; trong hộp thoại in để tải file PDF</span>
          <PrintButton label="In / Lưu PDF" />
        </div>
      </div>

      <article className="sheet w-[210mm] min-h-[297mm] mx-auto bg-white shadow-lg print:shadow-none px-[14mm] py-[12mm] print:w-auto print:min-h-0 text-[12.5px] leading-snug text-[#191c1e]">
        {/* Đầu trang theo thể thức văn bản: bên trái đơn vị, bên phải quốc hiệu – tiêu ngữ */}
        <header className="border-b-2 border-[#0e7c86] pb-3">
          <div className="grid grid-cols-2 gap-6 items-start">
            <div className="text-center">
              <div className="flex justify-center"><BrandLogo height={38} /></div>
              <p className="mt-1 text-[12.5px] font-bold uppercase text-[#283891] leading-tight">{brand.companyName}</p>
              {contact.map((c) => <p key={c} className="text-[10.5px] text-[#505f76] leading-tight">{c}</p>)}
            </div>
            <div className="text-center pt-1">
              <p className="text-[12.5px] font-bold uppercase">Cộng hòa xã hội chủ nghĩa Việt Nam</p>
              <p className="text-[13px] font-bold inline-block border-b border-[#191c1e] pb-0.5">Độc lập – Tự do – Hạnh phúc</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-6 mt-2 text-[12px]">
            <p className="text-center">Số: <span className="font-mono font-bold">{t.code}</span></p>
            <p className="text-center italic">Ngày {dd} tháng {mm} năm {yy}</p>
          </div>
        </header>

        <div className="text-center mt-4">
          <h1 className="text-[19px] font-bold uppercase tracking-wide">Biên bản sửa chữa thiết bị y tế</h1>
          <p className="text-[12px] text-[#505f76] mt-1 italic">Kiêm phiếu bàn giao thiết bị sau sửa chữa</p>
        </div>

        <Section n="I" title="Thông tin khách hàng">
          <div className="grid grid-cols-2 gap-x-6">
            <table className="w-full"><tbody>
              <Row k="Đơn vị" v={t.customers?.name} />
              <Row k="Địa chỉ" v={t.customers?.address} />
            </tbody></table>
            <table className="w-full"><tbody>
              <Row k="Người liên hệ" v={t.customers?.contact_name} />
              <Row k="Điện thoại" v={t.customers?.phone} />
            </tbody></table>
          </div>
        </Section>

        <Section n="II" title="Thông tin thiết bị">
          <table className="w-full border border-[#cbd5e1] text-center">
            <thead className="bg-[#f1f5f9] text-[11px] uppercase text-[#505f76]">
              <tr>{["Mã thiết bị", "Tên thiết bị", "Model", "Số serial", "Vị trí"].map((h) => <th key={h} className="border border-[#cbd5e1] px-2 py-1.5 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              <tr className="font-medium">
                {[t.devices?.code, t.devices?.name, t.devices?.model, t.devices?.serial, t.devices?.location].map((v, i) => (
                  <td key={i} className={`border border-[#cbd5e1] px-2 py-2 ${i === 0 || i === 3 ? "font-mono" : ""}`}>{v || "—"}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </Section>

        <Section n="III" title="Nội dung yêu cầu">
          <table className="w-full"><tbody>
            <Row k="Tình trạng / yêu cầu" v={t.title} />
            <Row k="Mô tả lỗi" v={t.description && <span className="whitespace-pre-line">{t.description}</span>} />
            <Row k="Mức độ ưu tiên" v={priorityLabel[t.priority]} />
            <Row k="Ngày tiếp nhận" v={fmtDateTime(t.created_at)} />
            <Row k="Người tiếp nhận" v={t.creator?.full_name} />
          </tbody></table>
        </Section>

        <Section n="IV" title="Kết quả thực hiện">
          <table className="w-full"><tbody>
            <Row k="Kỹ thuật viên thực hiện" v={t.technician && `${t.technician.full_name}${t.technician.phone ? ` – ${t.technician.phone}` : ""}`} />
            <Row k="Lịch hẹn" v={fmtDateTime(t.scheduled_start)} />
            <Row k="Trạng thái" v={statusLabel[t.status]} />
            <Row k="Ngày hoàn thành" v={t.completed_at && fmtDateTime(t.completed_at)} />
            <Row k="Công việc đã thực hiện" v={t.result_note && <span className="whitespace-pre-line">{t.result_note}</span>} />
          </tbody></table>
          {visits.length > 0 && (
            <table className="w-full border border-[#cbd5e1] mt-2 text-center">
              <thead className="bg-[#f1f5f9] text-[11px] uppercase text-[#505f76]">
                <tr>{["Lượt", "Giờ đến (check-in)", "Giờ đi (check-out)", "Thời gian"].map((h) => <th key={h} className="border border-[#cbd5e1] px-2 py-1.5 font-semibold">{h}</th>)}</tr>
              </thead>
              <tbody>
                {visits.map((v, i) => (
                  <tr key={v.in}>
                    <td className="border border-[#cbd5e1] px-2 py-1">{i + 1}</td>
                    <td className="border border-[#cbd5e1] px-2 py-1 font-mono">{fmtDateTime(v.in)}</td>
                    <td className="border border-[#cbd5e1] px-2 py-1 font-mono">{v.out ? fmtDateTime(v.out) : "Chưa check-out"}</td>
                    <td className="border border-[#cbd5e1] px-2 py-1">{v.out ? fmtDuration(+new Date(v.out) - +new Date(v.in)) : "—"}</td>
                  </tr>
                ))}
                <tr className="font-bold bg-[#f8fafc]">
                  <td colSpan={3} className="border border-[#cbd5e1] px-2 py-1 text-right">Tổng thời gian tại hiện trường (xác thực bằng QR + GPS)</td>
                  <td className="border border-[#cbd5e1] px-2 py-1">{fmtDuration(total)}</td>
                </tr>
              </tbody>
            </table>
          )}
        </Section>

        {photos && photos.length > 0 && (
          <Section n="V" title="Hình ảnh hiện trường">
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p.path} src={url(p.path)} alt="Ảnh hiện trường" className="w-full aspect-[4/3] object-cover border border-[#cbd5e1] rounded" />
              ))}
            </div>
          </Section>
        )}

        <Section n={photos?.length ? "VI" : "V"} title="Xác nhận">
          <p className="text-[12px]">
            Hai bên xác nhận thiết bị nêu trên đã được kiểm tra, sửa chữa theo nội dung biên bản và bàn giao lại cho khách hàng
            {t.status === "done" ? " trong tình trạng hoạt động bình thường." : ` (trạng thái hiện tại: ${statusLabel[t.status].toLowerCase()}).`}
          </p>
          <div className="grid grid-cols-3 gap-4 mt-4 text-center">
            {signers.map((s) => (
              <div key={s.role}>
                <p className="font-bold uppercase text-[12px]">{s.role}</p>
                <p className="text-[10.5px] italic text-[#64748b]">(Ký, ghi rõ họ tên)</p>
                <div className="h-20 flex items-center justify-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {s.path && <img src={url(s.path)} alt={`Chữ ký ${s.role.toLowerCase()}`} className="max-h-20 max-w-full" />}
                </div>
                <p className="font-semibold">{s.name ?? ""}</p>
                {s.path && s.at && <p className="text-[10px] text-[#0e7c86]">✓ Ký điện tử lúc {fmtDateTime(s.at)}</p>}
              </div>
            ))}
          </div>
          {signers.some((s) => s.path) && (
            <p className="mt-3 text-[10px] italic text-[#64748b] text-center">
              Chữ ký điện tử được ghi nhận trên hệ thống {brand.appName} gắn với tài khoản đăng nhập và thời điểm ký của từng người.
            </p>
          )}
        </Section>

        <footer className="sheet-footer mt-6 pt-2 border-t border-[#e2e8f0] text-[10px] text-[#94a3b8] flex justify-between">
          <span>{brand.companyName}</span>
          <span>In từ hệ thống {brand.appName} lúc {fmtDateTime(new Date().toISOString())} · {profile.full_name}</span>
        </footer>
      </article>
    </>
  );
}
