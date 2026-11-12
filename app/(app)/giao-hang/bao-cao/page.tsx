import { Bus, CircleDollarSign, Package, Truck } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { PeriodTabs, readPeriod } from "@/components/PeriodTabs";
import { PrintPreview } from "@/components/PrintPreview";
import { MiniStat } from "@/components/StatTiles";
import { Card, DataTable } from "@/components/ui";
import { requireModule } from "@/lib/auth";
import { fmtVND } from "@/lib/sales";
import { createClient } from "@/lib/supabase/server";
import { ExportExcel } from "../../bao-cao-kinh-doanh/ExportExcel";
import { BarList } from "../../kho/Charts";

type S = { id: string; status: string; cod_amount: number; fee: number; packages: number | null; carrier_id: string | null; carriers: { name: string } | null };

// Báo cáo gửi hàng theo ngày/tuần/tháng: số phiếu, kiện, COD, cước theo nhà xe
export default async function ShipReport({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  await requireModule("giao_hang");
  const p = readPeriod(params, ["ngay", "tuan", "thang"], "thang");
  const supabase = await createClient();
  const { data } = await supabase.from("shipments").select("id, status, cod_amount, fee, packages, carrier_id, carriers(name)").gte("ship_date", p.from).lte("ship_date", p.to).limit(10000);
  const rows = (data ?? []) as unknown as S[];
  const by = new Map<string, { id: string; name: string; n: number; packages: number; cod: number; fee: number; delivered: number; returned: number }>();
  for (const s of rows) {
    const k = s.carrier_id ?? "";
    const g = by.get(k) ?? { id: k || "none", name: s.carriers?.name ?? "Chưa chọn nhà xe", n: 0, packages: 0, cod: 0, fee: 0, delivered: 0, returned: 0 };
    g.n++; g.packages += s.packages ?? 0; g.cod += Number(s.cod_amount); g.fee += Number(s.fee);
    if (s.status === "da_giao") g.delivered++;
    if (s.status === "hoan") g.returned++;
    by.set(k, g);
  }
  const groups = [...by.values()].sort((a, b) => b.n - a.n);
  const tot = (k: "n" | "packages" | "cod" | "fee" | "delivered") => groups.reduce((a, g) => a + g[k], 0);
  const header = ["Nhà xe", "Số phiếu", "Số kiện", "Đã giao", "Hoàn", "Thu hộ (COD)", "Cước phí"];
  const table = [...groups.map((g) => [g.name, g.n, g.packages, g.delivered, g.returned, g.cod, g.fee]), ["Tổng cộng", tot("n"), tot("packages"), tot("delivered"), groups.reduce((a, g) => a + g.returned, 0), tot("cod"), tot("fee")]];

  return (
    <>
      <PageHeader title="Báo cáo gửi hàng" subtitle="Tổng hợp phiếu gửi theo kỳ và theo nhà xe"
        actions={<>
          <PrintPreview title={`Báo cáo gửi hàng ${p.label}`} header={header} rows={table} fileName={`Bao-cao-gui-hang-${p.from}`} />
          <ExportExcel fileName={`Bao-cao-gui-hang-${p.from}.xlsx`} header={header} rows={table} />
        </>} />
      <PeriodTabs path="/giao-hang/bao-cao" params={params} kinds={["ngay", "tuan", "thang"]} {...p} />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <MiniStat label="Phiếu gửi" value={tot("n")} note={`${tot("delivered")} đã giao`} icon={Truck} tone="primary" />
        <MiniStat label="Số kiện" value={tot("packages")} icon={Package} tone="violet" />
        <MiniStat label="Thu hộ (COD)" value={fmtVND(tot("cod"))} icon={CircleDollarSign} tone="emerald" />
        <MiniStat label="Cước phí" value={fmtVND(tot("fee"))} icon={Bus} tone="amber" />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <Card title="Số phiếu theo nhà xe" icon={Bus}><BarList data={groups.map((g) => ({ label: g.name, value: g.n, sub: fmtVND(g.fee) }))} count empty="Chưa có phiếu gửi trong kỳ" /></Card>
        <DataTable rows={groups} empty="Chưa có phiếu gửi trong kỳ"
          columns={[
            { header: "Nhà xe", cell: (g) => g.name },
            { header: "Số phiếu", label: true, className: "text-right tabular-nums", cell: (g) => g.n },
            { header: "COD", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (g) => fmtVND(g.cod) },
            { header: "Cước", label: true, className: "text-right tabular-nums whitespace-nowrap", cell: (g) => fmtVND(g.fee) },
          ]} />
      </div>
    </>
  );
}
