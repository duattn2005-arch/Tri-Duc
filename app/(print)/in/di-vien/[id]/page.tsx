import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PrintLogo } from "@/components/PrintLogo";
import { PrintButton } from "@/components/PrintButton";
import { brand } from "@/config/brand";
import { getProfile } from "@/lib/auth";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import {
  needKindLabel,
  potentialLabel,
  priorityLabel,
  purposeLabel,
  visitStatusLabel,
} from "@/app/(app)/di-vien/labels";
import type { VisitDetail } from "@/app/(app)/di-vien/load";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("sales_visits").select("code").eq("id", id).maybeSingle();
  return { title: `Bao-cao-di-vien-${data?.code ?? "chi-tiet"}` };
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <tr>
    <td className="w-[32%] py-[3px] pr-3 align-top text-[#505f76]">{k}:</td>
    <td className="py-[3px] align-top font-medium">{v || "—"}</td>
  </tr>
);

export default async function PrintVisitPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await getProfile(); // xác thực đăng nhập

  const supabase = await createClient();
  const { data } = await supabase
    .from("sales_visits")
    .select("*, customers(*), creator:profiles!created_by(full_name), needs:sales_visit_needs(*, device:devices(name, model), product:product_services(name, code))")
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();
  const v = data as unknown as VisitDetail & {
    customers: { name: string; code: string; address: string | null; phone: string | null } | null;
    needs: (VisitDetail["needs"][number] & {
      device: { name: string; model: string | null } | null;
      product: { name: string; code: string } | null;
    })[];
  };

  return (
    <>
      <div className="w-[210mm] max-w-full mx-auto my-3 flex items-center justify-between px-2 print:hidden">
        <Link
          href={`/di-vien/${v.id}`}
          className="text-sm text-muted hover:text-fg inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </Link>
        <PrintButton />
      </div>

      <article className="sheet relative w-[210mm] min-h-[297mm] mx-auto bg-white shadow-lg print:shadow-none px-[15mm] py-[14mm] print:w-auto print:min-h-0 text-[13.5px] leading-[1.45] text-black">
        <header className="flex items-center gap-5 border-b border-black/20 pb-4">
          <div className="shrink-0"><PrintLogo height={52} /></div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[17px] font-bold uppercase tracking-tight text-[#0891B2]">{brand.companyName}</h1>
            <p className="text-[12px] text-[#475569]">{brand.address}</p>
            <p className="text-[12px] text-[#475569]">Hotline: {brand.phone} · Email: {brand.email}</p>
          </div>
        </header>

        <div className="text-center my-5">
          <h2 className="text-[20px] font-bold uppercase tracking-wide">BÁO CÁO THĂM KHÁCH HÀNG (ĐI VIỆN)</h2>
          <p className="text-xs italic text-[#475569] mt-0.5">Mã số: <b>{v.code}</b> · Ngày lập: {fmtDate(v.visited_at)}</p>
        </div>

        {/* Thông tin cơ sở & người gặp */}
        <section className="mt-4">
          <h3 className="text-[13px] font-bold uppercase text-[#0891B2] border-b border-[#0891B2] pb-0.5 mb-2">1. Thông tin cơ sở y tế & người tiếp đón</h3>
          <table className="w-full text-xs">
            <tbody>
              <Row k="Đơn vị / Bệnh viện" v={<b className="text-[13px]">{v.customers?.name}</b>} />
              <Row k="Địa chỉ" v={v.customers?.address} />
              <Row k="Khoa / Phòng" v={v.department} />
              <Row k="Người tiếp đón" v={<b>{v.met_name} {v.met_title ? `(${v.met_title})` : ""}</b>} />
              <Row k="Số điện thoại" v={v.met_phone} />
              <Row k="Thời gian gặp" v={fmtDateTime(v.visited_at)} />
              <Row k="Vị trí Check-in GPS" v={v.checkin_lat && v.checkin_lng ? `${v.checkin_lat.toFixed(5)}, ${v.checkin_lng.toFixed(5)} (±${v.checkin_accuracy ?? 0}m)` : "Không ghi nhận"} />
            </tbody>
          </table>
        </section>

        {/* Nội dung trao đổi */}
        <section className="mt-4">
          <h3 className="text-[13px] font-bold uppercase text-[#0891B2] border-b border-[#0891B2] pb-0.5 mb-2">2. Nội dung trao đổi & Hiện trạng máy móc</h3>
          <table className="w-full text-xs mb-2">
            <tbody>
              <Row k="Mục đích buổi gặp" v={purposeLabel[v.purpose] ?? v.purpose} />
              <Row k="Mức tiềm năng" v={potentialLabel[v.potential] ?? v.potential} />
              <Row k="Dự kiến ngân sách" v={v.budget ? fmtVND(v.budget) : "Chưa rõ"} />
              <Row k="Thời điểm quyết định" v={v.decision_time} />
            </tbody>
          </table>
          <div className="bg-[#f8fafc] border border-black/10 rounded-lg p-2.5 text-xs mb-2">
            <span className="font-bold block mb-1">Tóm tắt nội dung:</span>
            <p className="whitespace-pre-line">{v.summary}</p>
          </div>
          {v.equipment_notes && (
            <div className="text-xs mb-1.5">
              <b>Hiện trạng thiết bị:</b> <span className="whitespace-pre-line">{v.equipment_notes}</span>
            </div>
          )}
          {v.competitor && (
            <div className="text-xs">
              <b>Thông tin đối thủ / máy hãng khác:</b> <span className="whitespace-pre-line">{v.competitor}</span>
            </div>
          )}
        </section>

        {/* Nhu cầu phát sinh */}
        <section className="mt-4">
          <h3 className="text-[13px] font-bold uppercase text-[#0891B2] border-b border-[#0891B2] pb-0.5 mb-2">3. Nhu cầu phát sinh tại viện</h3>
          {v.needs?.length ? (
            <table className="w-full border-collapse border border-black/20 text-xs text-left">
              <thead>
                <tr className="bg-[#f1f5f9]">
                  <th className="border border-black/20 px-2 py-1.5 w-8 text-center">STT</th>
                  <th className="border border-black/20 px-2 py-1.5">Phân loại</th>
                  <th className="border border-black/20 px-2 py-1.5">Mô tả chi tiết</th>
                  <th className="border border-black/20 px-2 py-1.5 w-12 text-center">SL</th>
                  <th className="border border-black/20 px-2 py-1.5 w-20 text-center">Mức ưu tiên</th>
                </tr>
              </thead>
              <tbody>
                {v.needs.map((n, i) => (
                  <tr key={n.id}>
                    <td className="border border-black/20 px-2 py-1.5 text-center">{i + 1}</td>
                    <td className="border border-black/20 px-2 py-1.5 font-medium">{needKindLabel[n.kind] ?? n.kind}</td>
                    <td className="border border-black/20 px-2 py-1.5">
                      {n.description || "—"}
                      {n.device && <span className="block text-[11px] text-muted">Thiết bị: {n.device.name}</span>}
                      {n.product && <span className="block text-[11px] text-muted">Danh mục: {n.product.name}</span>}
                    </td>
                    <td className="border border-black/20 px-2 py-1.5 text-center">{n.quantity}</td>
                    <td className="border border-black/20 px-2 py-1.5 text-center">{priorityLabel[n.priority] ?? n.priority}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="text-xs italic text-[#64748b]">Không ghi nhận nhu cầu mới.</p>
          )}
        </section>

        {/* Kế hoạch tiếp theo */}
        {(v.next_step || v.next_date) && (
          <section className="mt-4">
            <h3 className="text-[13px] font-bold uppercase text-[#0891B2] border-b border-[#0891B2] pb-0.5 mb-2">4. Việc cần làm tiếp theo</h3>
            <p className="text-xs">
              {v.next_step && <span className="block mb-1"><b>Nội dung việc:</b> {v.next_step}</span>}
              {v.next_date && <span><b>Hạn thực hiện / Ngày hẹn tiếp:</b> {fmtDate(v.next_date)}</span>}
            </p>
          </section>
        )}

        {/* Chữ ký */}
        <section className="mt-8 grid grid-cols-2 text-center break-inside-avoid">
          <div>
            <p className="font-bold uppercase text-xs">Người lập báo cáo</p>
            <p className="italic text-[11px] text-[#64748b]">(Ký, ghi rõ họ tên)</p>
            <p className="mt-16 font-bold text-xs">{v.creator?.full_name ?? ""}</p>
          </div>
          <div>
            <p className="font-bold uppercase text-xs">Trưởng bộ phận duyệt</p>
            <p className="italic text-[11px] text-[#64748b]">(Ký, ghi rõ họ tên)</p>
            <p className="mt-16 font-bold text-xs"> </p>
          </div>
        </section>
      </article>
    </>
  );
}

