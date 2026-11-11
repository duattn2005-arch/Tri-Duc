// Nhãn cơ hội kinh doanh (khớp check trong schema.sql: sales_opportunities.stage / need)
export const stageLabel: Record<string, string> = {
  moi: "Mới", tiep_can: "Đang tiếp cận", bao_gia: "Đã báo giá", dam_phan: "Đàm phán", thang: "Thành công", thua: "Thất bại",
};
export const stageStyle: Record<string, string> = {
  moi: "bg-slate-100 text-slate-700 border-slate-200",
  tiep_can: "bg-blue-50 text-blue-700 border-blue-200",
  bao_gia: "bg-violet-50 text-violet-700 border-violet-200",
  dam_phan: "bg-amber-50 text-amber-800 border-amber-200",
  thang: "bg-emerald-50 text-emerald-700 border-emerald-200",
  thua: "bg-danger-soft text-danger border-danger/30",
};
export const needLabel: Record<string, string> = { mua_sam: "Mua sắm thiết bị", sua_chua: "Sửa chữa", bao_tri: "Bảo trì", khac: "Khác" };
