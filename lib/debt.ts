import { createClient } from "./supabase/server";

export type DebtRow = { id: string; customer_id: string; code: string; name: string; tax_code: string | null; address: string | null; representative: string | null; owner_id: string | null; opening: number; increase: number; paid: number; closing: number; opening_debt: number };

// Sổ công nợ phải thu theo khách trong khoảng ngày (hàm debt_summary tự kiểm quyền)
export async function loadDebt(from: string, to: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("debt_summary", { p_from: from, p_to: to });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Omit<DebtRow, "id">[]).map((r) => ({ ...r, id: r.customer_id, opening: Number(r.opening), increase: Number(r.increase), paid: Number(r.paid), closing: Number(r.closing), opening_debt: Number(r.opening_debt) }));
}

