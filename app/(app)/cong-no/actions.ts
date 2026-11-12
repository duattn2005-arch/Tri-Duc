"use server";

import { revalidatePath } from "next/cache";
import { must, run } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";

export async function setOpeningDebt(customerId: string, fd: FormData) {
  return run(async () => {
    const amount = Number(String(fd.get("opening") ?? "0").replace(/[^\d-]/g, ""));
    if (!Number.isFinite(amount)) throw new Error("Số tiền không hợp lệ");
    const supabase = await createClient();
    must(await supabase.rpc("set_opening_debt", { p_customer: customerId, p_amount: amount }));
    revalidatePath("/cong-no");
  });
}

const num = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(typeof v === "number" ? v : Number(String(v).replace(/[^\d,-]/g, "").replace(",", "."))));
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();
// Cột Excel (bỏ dấu cũng được) -> khóa của debt_import()
const cols: Record<string, string> = {
  "ma kh": "code", "ten khach hang": "name", "dia chi": "address", mst: "tax_code", "dai dien": "representative",
  "du dau ky": "opening", "phat sinh": "increase", "thanh toan": "paid",
};

export async function importDebt(rows: Record<string, unknown>[], merge: boolean, date: string): Promise<{ error?: string; count?: number }> {
  try {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Chọn ngày ghi nhận phát sinh/thanh toán");
    if (rows.length > 3000) throw new Error("Tối đa 3000 dòng mỗi lần");
    const data = rows.map((r) => {
      const o: Record<string, string> = {};
      for (const [k, v] of Object.entries(r)) {
        const key = cols[fold(k).replace(/\s*\*$/, "")];
        if (key) o[key] = ["opening", "increase", "paid"].includes(key) ? num(v) : String(v ?? "").trim();
      }
      return o;
    });
    if (!data.some((d) => d.code || d.name)) throw new Error("Không thấy cột Mã KH / Tên khách hàng trong file");
    const supabase = await createClient();
    const count = must(await supabase.rpc("debt_import", { p_rows: data, p_merge: merge, p_date: date })) as number;
    revalidatePath("/cong-no");
    return { count };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Không nhập được file" };
  }
}
