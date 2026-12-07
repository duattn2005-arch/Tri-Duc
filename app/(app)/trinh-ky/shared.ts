// Nhãn dùng chung cho trang Trình ký
export const signKinds: Record<string, string> = { hop_dong: "Hợp đồng", thanh_toan: "Đề nghị thanh toán", mua_hang: "Mua hàng", cong_van: "Công văn / tờ trình", khac: "Khác" };
export const signStatus: Record<string, { label: string; tone: string }> = {
  pending: { label: "Đang trình", tone: "bg-amber-50 text-amber-800 border-amber-200" },
  approved: { label: "Đã duyệt", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "Từ chối", tone: "bg-rose-50 text-rose-700 border-rose-200" },
  cancelled: { label: "Đã rút", tone: "bg-slate-100 text-slate-700 border-slate-200" },
};
export type SignRow = { id: string; code: string; title: string; kind: string; content: string | null; amount: number | null; approvers: string[]; step: number; status: string; created_by: string | null; created_at: string; done_at: string | null };
