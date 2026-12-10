"use server";

import { revalidatePath } from "next/cache";
import { backupSoon } from "@/lib/backup";
import { must } from "@/lib/action";
import type { MisaKind } from "@/lib/misa";
import { createClient } from "@/lib/supabase/server";

// Nhập dữ liệu đã đọc từ biểu mẫu MISA (lib/misa.ts, đọc ở trình duyệt). Ghi bằng phiên người dùng: RLS + hàm DB tự kiểm quyền.
// Trình duyệt gửi từng phần ≤ 500 dòng (phần sổ bán hàng giữ trọn chứng từ trong 1 phần); tồn kho, công nợ, tiền vay gửi 1 lần.

type Row = Record<string, unknown>;
export type ImportResult = { error?: string; added?: number; updated?: number; count?: number };

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const isDate = (v: unknown) => /^\d{4}-\d{2}-\d{2}$/.test(s(v));
const fold = (v: string) => v.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/\s+/g, " ").trim();

// Loại khách theo tên (chỉ khi tạo mới)
function customerKind(name: string) {
  const f = fold(name);
  if (/benh vien|trung tam y te|ttyt|bv /.test(f)) return "benh_vien";
  if (/phong kham|nha khoa|phong xet nghiem/.test(f)) return "phong_kham";
  if (/cong ty|tap doan|ngan hang|chi nhanh|hop tac xa|doanh nghiep/.test(f)) return "doanh_nghiep";
  return "ca_nhan";
}

async function existingCodes(table: string, codes: string[]) {
  const supabase = await createClient();
  const found = new Set<string>();
  for (let i = 0; i < codes.length; i += 150) {
    const { data } = await supabase.from(table).select("code").in("code", codes.slice(i, i + 150));
    (data ?? []).forEach((r: { code: string }) => found.add(r.code));
  }
  return found;
}

// Danh mục: trùng mã thì cập nhật tên/địa chỉ…, mã mới thì thêm
async function importCatalog(kind: "hang_hoa" | "khach_hang" | "nha_cung_cap" | "nhan_vien", rows: Row[]) {
  const table = { hang_hoa: "product_services", khach_hang: "customers", nha_cung_cap: "suppliers", nhan_vien: "employees" }[kind];
  const seen = new Set<string>();
  const clean = rows.map((r): Row & { code: string; name: string } => ({ ...r, code: s(r.code), name: s(r.name) })).filter((r) => r.code && r.name && !seen.has(r.code) && seen.add(r.code));
  if (!clean.length) throw new Error("File không có dòng nào đủ mã và tên");
  const has = await existingCodes(table, clean.map((r) => r.code));
  const base = (r: Row) => {
    if (kind === "hang_hoa") return { code: r.code, name: r.name, unit: s(r.unit) || "Cái" };
    if (kind === "nhan_vien") return { code: r.code, name: r.name, tax_code: s(r.tax_code) || null, title: s(r.title) || null, department: s(r.department) || null, bank_account: s(r.bank_account) || null, bank_name: s(r.bank_name) || null };
    return { code: r.code, name: r.name, address: s(r.address) || null, tax_code: s(r.tax_code) || null };
  };
  const old = clean.filter((r) => has.has(r.code)).map(base);
  const fresh = clean.filter((r) => !has.has(r.code)).map((r) => ({
    ...base(r),
    ...(kind === "hang_hoa" ? { kind: r.kind === "dich_vu" ? "dich_vu" : "vat_tu" } : {}),
    ...(kind === "khach_hang" ? { kind: customerKind(r.name) } : {}),
  }));
  const supabase = await createClient();
  if (old.length) must(await supabase.from(table).upsert(old, { onConflict: "code", defaultToNull: false }));
  if (fresh.length) must(await supabase.from(table).insert(fresh, { defaultToNull: false }));
  return { added: fresh.length, updated: old.length };
}

// Sổ chi tiết bán hàng: thay toàn bộ dòng của các số chứng từ trong phần này; gắn khách theo tên
async function importSales(rows: Row[]) {
  const clean = rows.filter((r) => isDate(r.doc_date) && s(r.doc_no));
  if (!clean.length) throw new Error("File không có dòng bán hàng hợp lệ");
  const supabase = await createClient();
  const { data: cus } = await supabase.from("customers").select("id, name").limit(20000);
  const byName = new Map((cus ?? []).map((c: { id: string; name: string }) => [fold(c.name), c.id]));
  const docs = [...new Set(clean.map((r) => s(r.doc_no)))];
  for (let i = 0; i < docs.length; i += 150) must(await supabase.from("sales_ledger").delete().in("doc_no", docs.slice(i, i + 150)));
  must(await supabase.from("sales_ledger").insert(clean.map((r) => ({
    doc_date: r.doc_date, doc_no: s(r.doc_no), invoice_no: s(r.invoice_no) || null, customer_name: s(r.customer_name) || null,
    customer_id: byName.get(fold(s(r.customer_name))) ?? null, item_code: s(r.item_code) || null, item_name: s(r.item_name) || null, unit: s(r.unit) || null,
    quantity: n(r.quantity), unit_price: n(r.unit_price), revenue: Math.round(n(r.revenue)), return_qty: n(r.return_qty),
    return_amount: Math.round(n(r.return_amount)), vat: Math.round(n(r.vat)), note: s(r.note) || null,
  }))));
  return { count: clean.length };
}

// Sổ tiền gửi ngân hàng → phiếu thu/chi quỹ "Tiền gửi ngân hàng"; số chứng từ MISA làm mã phiếu (nhập lại không trùng)
async function importBank(rows: Row[]) {
  const seen = new Set<string>();
  const clean = rows.filter((r) => s(r.code) && isDate(r.date) && n(r.amount) > 0 && !seen.has(s(r.code)) && seen.add(s(r.code)));
  if (!clean.length) throw new Error("File không có giao dịch nào (cần Số chứng từ, ngày và số tiền Thu/Chi)");
  const supabase = await createClient();
  must(await supabase.from("cash_vouchers").upsert(clean.map((r) => ({
    code: s(r.code), kind: r.kind === "chi" ? "chi" : "thu", fund: "ngan_hang", voucher_date: r.date, amount: Math.round(n(r.amount)),
    reason: s(r.reason) || null, partner_name: s(r.account) ? `TK ${s(r.account)}` : null,
  })), { onConflict: "code", defaultToNull: false }));
  return { count: clean.length };
}

// Sổ chi tiết tiền vay: dòng Có (nhận tiền vay) → khoản vay; dòng Nợ (trả nợ) → phiếu chi tiền gửi; trả đủ thì khoản vay "Đã trả"
async function importLoans(rows: Row[], meta: Record<string, string>) {
  const loans = rows.filter((r) => n(r.credit) > 0 && isDate(r.date) && s(r.code));
  const pays = rows.filter((r) => n(r.debit) > 0 && isDate(r.date) && s(r.code));
  if (!loans.length && !pays.length) throw new Error("Sổ chưa có dòng phát sinh (cột Nợ/Có) nào");
  const supabase = await createClient();
  let lineId: string | null = null;
  const bank = s(meta.bank);
  if (bank) {
    const { data } = await supabase.from("bank_lines").select("id").eq("bank", bank).limit(1);
    lineId = data?.[0]?.id ?? (must(await supabase.from("bank_lines").insert({ bank }).select("id").single()) as { id: string }).id;
  }
  const rate = n(meta.rate);
  const paid = pays.reduce((a, r) => a + n(r.debit), 0);
  const borrowed = loans.reduce((a, r) => a + n(r.credit), 0);
  if (loans.length) must(await supabase.from("loans").upsert(loans.map((r) => {
    let due = s(r.due);
    if (!isDate(due) || due < s(r.date)) { const d = new Date(`${s(r.date)}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + 1); due = d.toISOString().slice(0, 10); }
    return {
      code: s(r.code), bank_line_id: lineId, disburse_date: r.date, due_date: due, amount: Math.round(n(r.credit)), rate,
      purpose: s(meta.purpose) || s(r.reason) || null, status: paid >= borrowed ? "da_tra" : "dang_vay",
      note: [s(meta.contract) && `Khế ước ${s(meta.contract)}`, s(r.reason)].filter(Boolean).join(" · ") || null,
    };
  }), { onConflict: "code", defaultToNull: false }));
  if (pays.length) must(await supabase.from("cash_vouchers").upsert(pays.map((r) => ({
    code: s(r.code), kind: "chi", fund: "ngan_hang", voucher_date: r.date, amount: Math.round(n(r.debit)),
    reason: `Trả nợ vay${bank ? ` ${bank}` : ""}: ${s(r.reason)}`, partner_name: bank || null,
  })), { onConflict: "code", defaultToNull: false }));
  return { added: loans.length, updated: pays.length };
}

export async function importMisa(kind: MisaKind, rows: Row[], opts: Record<string, string> = {}): Promise<ImportResult> {
  try {
    if (!Array.isArray(rows)) throw new Error("Dữ liệu không hợp lệ");
    if (rows.length > 20000) throw new Error("Tối đa 20.000 dòng mỗi lần");
    backupSoon();
    const supabase = await createClient();
    let res: ImportResult;
    switch (kind) {
      case "hang_hoa": case "khach_hang": case "nha_cung_cap": case "nhan_vien":
        res = await importCatalog(kind, rows); break;
      case "ban_hang": res = await importSales(rows); break;
      case "tien_gui": res = await importBank(rows); break;
      case "tien_vay": res = await importLoans(rows, opts); break;
      case "ton_kho": {
        if (!opts.warehouse) throw new Error("Chọn kho nhận tồn");
        if (!isDate(opts.date)) throw new Error("Chọn ngày tồn kho");
        const data = rows.map((r) => ({ code: s(r.code), name: s(r.name), unit: s(r.unit), qty: n(r.qty), value: n(r.value) }));
        res = { count: must(await supabase.rpc("stock_opening_import", { p_wh: opts.warehouse, p_date: opts.date, p_rows: data })) as number };
        break;
      }
      case "phai_thu": case "phai_tra": {
        if (!isDate(opts.date)) throw new Error("Chọn ngày chốt số dư");
        const data = rows.map((r) => ({ code: s(r.code), name: s(r.name), debit: n(r.debit), credit: n(r.credit) }));
        res = { count: must(await supabase.rpc("debt_balance_import", { p_kind: kind === "phai_thu" ? "thu" : "tra", p_date: opts.date, p_rows: data })) as number };
        break;
      }
      default: throw new Error("Biểu mẫu không hợp lệ");
    }
    revalidatePath("/", "layout");
    return res;
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Không nhập được file" };
  }
}
