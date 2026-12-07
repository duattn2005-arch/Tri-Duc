import { AlertTriangle, CheckCircle2, ClipboardList, MonitorCheck } from "lucide-react";
import type { Product } from "@/lib/catalog";
import type { DashData } from "./data";
import { KpiCard, Topbar } from "./Client";
import { ChartBox, DailyLine, DevicePie, MonthBars, PriorityPie, RankBars, StatusPie, TechTable } from "./Charts";

// Tổng quan dạng bảng biểu đồ (theo mẫu báo cáo người dùng gửi 07/12/2026): 4 ô số + toàn biểu đồ, ít chữ
export function DashboardView({ data, staff }: { data: DashData; staff: boolean; products?: Product[] }) {
  const { kpi } = data;
  return (
    <div className="animate-page-in max-w-[1600px] mx-auto">
      <Topbar summary={data.summary} staff={staff} />

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-4">
        <KpiCard label="Phiếu đang mở" kpi={kpi.open} icon={<ClipboardList />} tone="bg-primary-soft text-primary" href="/phieu?trang_thai=mo" goodUp={false} />
        <KpiCard label="Quá hạn" kpi={kpi.overdue} icon={<AlertTriangle />} tone="bg-danger-soft text-danger" href="/phieu?trang_thai=qua_han" goodUp={false} alert />
        <KpiCard label={`Hoàn thành T${kpi.month}`} kpi={kpi.done} icon={<CheckCircle2 />} tone="bg-emerald-50 text-emerald-700" href="/phieu?trang_thai=done" goodUp />
        <KpiCard label="Thiết bị đang hoạt động" kpi={kpi.devicesOk} icon={<MonitorCheck />} tone="bg-medical/10 text-medical" href="/thiet-bi" goodUp />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <ChartBox title="Biến động phiếu theo ngày · 60 ngày" className="lg:col-span-7"><DailyLine daily={data.daily} /></ChartBox>
        <ChartBox title="Phiếu theo trạng thái · 90 ngày" className="lg:col-span-5"><StatusPie data={data.byStatus} /></ChartBox>

        <ChartBox title="Thiết bị theo tình trạng" className="lg:col-span-5"><DevicePie devices={data.devices} /></ChartBox>
        {data.techs
          ? <ChartBox title="Kỹ thuật viên" className="lg:col-span-7"><TechTable techs={data.techs} /></ChartBox>
          : <ChartBox title="Phiếu theo tháng" className="lg:col-span-7"><MonthBars months={data.months} /></ChartBox>}

        <ChartBox title="Số phiếu theo khách hàng · 90 ngày" className="lg:col-span-12"><RankBars data={data.byCustomer} /></ChartBox>

        <ChartBox title="Phiếu đang mở theo mức độ" className="lg:col-span-5"><PriorityPie data={data.byPriority} /></ChartBox>
        {data.techs
          ? <ChartBox title="Phiếu theo tháng" className="lg:col-span-7"><MonthBars months={data.months} /></ChartBox>
          : <ChartBox title="Thiết bị sửa nhiều nhất · 90 ngày" className="lg:col-span-7"><RankBars data={data.topDevices} /></ChartBox>}

        {data.techs && <ChartBox title="Thiết bị sửa nhiều nhất · 90 ngày" className="lg:col-span-12"><RankBars data={data.topDevices} /></ChartBox>}
      </div>
    </div>
  );
}
