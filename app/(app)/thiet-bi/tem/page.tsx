import Link from "@/components/Link";
import { redirect } from "next/navigation";
import { BrandLogo } from "@/components/BrandLogo";
import { PrintButton } from "@/components/PrintButton";
import { QrImage } from "@/components/QrImage";
import { Empty } from "@/components/ui";
import { brand } from "@/config/brand";
import { requireTech, isStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Device } from "@/lib/types";

export default async function LabelsPage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  const profile = await requireTech();
  if (!isStaff(profile.role)) redirect("/thiet-bi");
  const { ids } = await searchParams;
  const list = [...new Set([ids ?? []].flat())];
  const supabase = await createClient();
  const { data } = list.length ? await supabase.from("devices").select("*, customers(name)").in("id", list).order("code") : { data: [] };
  const devices = (data ?? []) as Device[];

  return (
    <>
      <div className="flex items-center justify-between mb-4 print:hidden">
        <h1 className="text-xl font-bold">In tem QR ({devices.length})</h1>
        {devices.length > 0 && <PrintButton fileName={`Tem-QR-${devices.length}-thiet-bi`} target=".tem-sheet" word={false} />}
      </div>
      {!devices.length ? <Empty action={<Link href="/thiet-bi" className="btn-primary">Về danh sách thiết bị</Link>}>Chưa chọn thiết bị nào. Quay lại danh sách và tích chọn thiết bị cần in.</Empty> : (
        <div className="tem-sheet grid sm:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
          {devices.map((d) => (
            <div key={d.id} className="bg-surface border-2 border-primary rounded-xl p-4 flex gap-4 break-inside-avoid">
              <div className="shrink-0"><QrImage token={d.qr_token} size={128} /></div>
              <div className="min-w-0 flex flex-col">
                <div className="flex items-center gap-2">
                  <BrandLogo height={24} />
                  <span className="text-sm font-bold text-primary">{brand.shortName}</span>
                </div>
                <p className="font-mono text-sm font-bold mt-2 wrap-anywhere">{d.code}</p>
                <p className="text-sm font-semibold leading-snug wrap-break-word">{d.name}</p>
                {/* Màn hình ≥13px; khi in giữ cỡ chữ nhỏ cho vừa tem */}
                {d.serial && <p className="text-[13px] print:text-[11px] font-mono text-muted wrap-anywhere">SN: {d.serial}</p>}
                {d.customers?.name && <p className="text-[13px] print:text-[11px] text-muted wrap-break-word">{d.customers.name}</p>}
                <p className="text-[13px] print:text-[10px] text-muted mt-auto pt-1">Quét mã để check-in / check-out</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
