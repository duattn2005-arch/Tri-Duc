import { BrandLogo } from "@/components/BrandLogo";
import { PrintButton } from "@/components/PrintButton";
import { QrImage } from "@/components/QrImage";
import { Empty } from "@/components/ui";
import { brand } from "@/config/brand";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Device } from "@/lib/types";

export default async function LabelsPage({ searchParams }: { searchParams: Promise<{ ids?: string | string[] }> }) {
  await requireRole("admin", "manager");
  const { ids } = await searchParams;
  const list = [...new Set([ids ?? []].flat())];
  const supabase = await createClient();
  const { data } = list.length ? await supabase.from("devices").select("*, customers(name)").in("id", list).order("code") : { data: [] };
  const devices = (data ?? []) as Device[];

  return (
    <>
      <div className="flex items-center justify-between mb-4 print:hidden">
        <h1 className="text-xl font-bold">In tem QR ({devices.length})</h1>
        {devices.length > 0 && <PrintButton />}
      </div>
      {!devices.length ? <Empty>Chưa chọn thiết bị nào. Quay lại danh sách và tích chọn thiết bị cần in.</Empty> : (
        <div className="grid sm:grid-cols-2 gap-4 print:grid-cols-2 print:gap-3">
          {devices.map((d) => (
            <div key={d.id} className="bg-white border-2 border-[#0e7c86] rounded-xl p-4 flex gap-4 break-inside-avoid">
              <QrImage token={d.qr_token} size={128} />
              <div className="min-w-0 flex flex-col">
                <div className="flex items-center gap-2">
                  <BrandLogo height={24} />
                  <span className="text-sm font-bold text-[#0e7c86]">{brand.shortName}</span>
                </div>
                <p className="font-mono text-sm font-bold mt-2">{d.code}</p>
                <p className="text-sm font-semibold leading-snug">{d.name}</p>
                {d.serial && <p className="text-[11px] font-mono text-[#505f76]">SN: {d.serial}</p>}
                {d.customers?.name && <p className="text-[11px] text-[#505f76]">{d.customers.name}</p>}
                <p className="text-[10px] text-[#64748b] mt-auto pt-1">Quét mã để check-in / check-out</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
