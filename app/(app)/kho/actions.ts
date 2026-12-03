"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { must, run, str } from "@/lib/action";
import { createClient } from "@/lib/supabase/server";
import { dayKey } from "@/lib/format";
import { LOSS_REASON } from "@/lib/stock-labels";

export type StockLine = { item_id: string; quantity: number; unit_price: number; lot_no?: string | null; expiry_date?: string | null; serial?: string | null };
export type StockDocInput = {
  kind: "in" | "out"; doc_date: string; warehouse_id: string; supplier_id: string | null; customer_id: string | null;
  reason: string | null; partner_name: string | null; invoice_no: string | null; note: string | null; items: StockLine[];
};

// Lập phiếu nhập/xuất; hàm stock_doc_create kiểm quyền + tồn không âm
export async function createStockDoc(input: StockDocInput): Promise<{ error?: string; id?: string }> {
  try {
    await requireRole("admin", "manager", "warehouse");
    if (input.kind !== "in" && input.kind !== "out") throw new Error("Loại phiếu không hợp lệ");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.doc_date)) throw new Error("Ngày phiếu không hợp lệ");
    const items = input.items.filter((l) => l.item_id && Number(l.quantity) > 0);
    if (!items.length) throw new Error("Phiếu chưa có dòng hàng hợp lệ");
    if (items.some((l) => !(Number(l.unit_price) >= 0 && Number(l.unit_price) < 1e12 && Number(l.quantity) < 1e9))) throw new Error("Số lượng hoặc đơn giá không hợp lệ");
    if (items.some((l) => (l.expiry_date && !/^\d{4}-\d{2}-\d{2}$/.test(l.expiry_date)) || (l.lot_no ?? "").length > 60 || (l.serial ?? "").length > 80)) throw new Error("Số lô, hạn dùng hoặc serial không hợp lệ");
    const supabase = await createClient();
    const id = must(await supabase.rpc("stock_doc_create", { p: { ...input, items } })) as string;
    // Phiếu xuất hủy hàng lệch: trừ dần số lệch chờ xử lý hủy của từng mặt hàng
    if (input.kind === "out" && input.reason === LOSS_REASON) {
      const ids = [...new Set(items.map((l) => l.item_id))];
      const { data } = await supabase.from("product_services").select("id, pending_loss").in("id", ids);
      for (const p of (data ?? []) as { id: string; pending_loss: number }[]) {
        const used = items.filter((l) => l.item_id === p.id).reduce((s, l) => s + Number(l.quantity), 0);
        if (Number(p.pending_loss) > 0) await supabase.from("product_services").update({ pending_loss: Math.max(Number(p.pending_loss) - used, 0) }).eq("id", p.id);
      }
    }
    revalidatePath("/kho", "layout");
    return { id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Có lỗi xảy ra" };
  }
}

export async function deleteStockDoc(id: string) {
  return run(async () => {
    await requireRole("admin", "warehouse");
    const supabase = await createClient();
    must(await supabase.rpc("stock_doc_delete", { p_id: id }));
    revalidatePath("/kho", "layout");
  });
}

export async function saveSupplier(id: string | null, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "warehouse");
    const name = str(fd, "name");
    if (!name) throw new Error("Nhập tên nhà cung cấp");
    const row = {
      name, tax_code: str(fd, "tax_code"), contact_name: str(fd, "contact_name"), phone: str(fd, "phone"),
      email: str(fd, "email"), address: str(fd, "address"), note: str(fd, "note"), active: fd.get("active") !== "off",
    };
    const supabase = await createClient();
    must(id ? await supabase.from("suppliers").update(row).eq("id", id) : await supabase.from("suppliers").insert(row));
    revalidatePath("/kho", "layout");
  });
}

// Định mức tồn tối thiểu, nhà cung cấp thường mua, kho mặc định, quản lý theo lô/serial của một mặt hàng
export async function saveStockSetting(id: string, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "warehouse");
    const min_stock = Number(String(fd.get("min_stock") ?? "0").replace(",", "."));
    if (!(min_stock >= 0 && min_stock < 1e9)) throw new Error("Tồn tối thiểu không hợp lệ");
    const supabase = await createClient();
    must(await supabase.from("product_services").update({
      min_stock, supplier_id: str(fd, "supplier_id"), warehouse_id: str(fd, "warehouse_id"),
      track_lot: fd.get("track_lot") === "on", track_serial: fd.get("track_serial") === "on", updated_at: new Date().toISOString(),
    }).eq("id", id));
    revalidatePath("/kho", "layout");
  });
}

// Kiểm kê: nhập tồn kho hiện tại (đếm thực tế) → lệch chờ xử lý hủy = tồn sổ kho kế toán hôm nay − tồn hiện tại
export async function saveStockCount(id: string, fd: FormData) {
  return run(async () => {
    await requireRole("admin", "warehouse");
    const raw = String(fd.get("actual") ?? "").trim().replace(",", ".");
    const actual = Number(raw);
    if (raw === "" || !(actual >= 0 && actual < 1e9)) throw new Error("Tồn kho hiện tại không hợp lệ");
    const supabase = await createClient();
    const today = dayKey(new Date());
    const rep = must(await supabase.rpc("stock_report", { p_from: today, p_to: today })) as { item_id: string; closing: number }[];
    const book = Number(rep.find((r) => r.item_id === id)?.closing ?? 0);
    must(await supabase.from("product_services").update({ pending_loss: Math.round((book - actual) * 100) / 100, counted_at: new Date().toISOString() }).eq("id", id));
    revalidatePath("/kho", "layout");
  });
}
