"use server";

import { revalidatePath } from "next/cache";
import { getLevels } from "@/lib/auth";
import { must, run } from "@/lib/action";
import { getRes, parseField, refs, type FieldDef, type ResourceDef } from "@/lib/records";
import { createClient } from "@/lib/supabase/server";

// Thêm/sửa/xóa/duyệt/nhập Excel cho mọi bảng khai báo trong lib/records.ts.
// Chỉ nhận cột có trong khai báo; RLS (module_level) + trigger trong DB là lớp kiểm cuối.

async function load(key: string, min: number) {
  const res = getRes(key);
  if (!res) throw new Error("Không tìm thấy danh mục");
  const lvl = (await getLevels())[res.mod] ?? 0;
  if (lvl < (min === 2 ? res.minWrite ?? 2 : min)) throw new Error("Bạn không có quyền thực hiện thao tác này");
  return res;
}
const editable = (res: ResourceDef) => res.fields.filter((f) => !f.readonly && !(f.name === "code" && !res.upsert));

function rowFrom(res: ResourceDef, get: (f: FieldDef) => unknown, creating: boolean) {
  const row: Record<string, unknown> = creating ? { ...res.fixed } : {};
  for (const f of editable(res)) {
    const v = parseField(f, get(f));
    if (f.required && (v === null || v === "")) throw new Error(`Thiếu ${f.label.toLowerCase()}`);
    // Để trống ô có giá trị mặc định trong DB (ngày, mã, trạng thái) khi thêm mới thì giữ mặc định
    if (v === null && creating) continue;
    row[f.name] = v;
  }
  return row;
}

export async function saveRecord(key: string, id: string | null, fd: FormData) {
  return run(async () => {
    const res = await load(key, 2);
    const row = rowFrom(res, (f) => (f.type === "bool" ? fd.get(f.name) === "on" : fd.get(f.name)), !id);
    const supabase = await createClient();
    if (id) must(await supabase.from(res.table).update(row).eq("id", id));
    else must(await supabase.from(res.table).insert(row));
    revalidatePath("/", "layout");
  });
}

export async function deleteRecord(key: string, id: string) {
  return run(async () => {
    const res = await load(key, 3);
    const supabase = await createClient();
    const data = must(await supabase.from(res.table).delete().eq("id", id).select("id"));
    if (!data?.length) throw new Error("Không xóa được (không có quyền hoặc đã bị xóa)");
    revalidatePath("/", "layout");
  });
}

export async function setRecordStatus(key: string, id: string, status: string) {
  return run(async () => {
    const res = await load(key, getRes(key)?.approve ? 3 : 2);
    if (!res.status || !(status in res.status.labels)) throw new Error("Trạng thái không hợp lệ");
    const supabase = await createClient();
    must(await supabase.from(res.table).update({ [res.status.field]: status }).eq("id", id));
    revalidatePath("/", "layout");
  });
}

const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().trim();

// rows: mỗi dòng Excel là { "<nhãn cột>": giá trị }. Tham chiếu (khách, NCC, mặt hàng…) khớp theo mã hoặc tên.
export async function importRecords(key: string, rows: Record<string, unknown>[]): Promise<{ error?: string; count?: number }> {
  try {
    const res = await load(key, 2);
    if (rows.length > 2000) throw new Error("Tối đa 2000 dòng mỗi lần");
    const supabase = await createClient();
    const lookups = new Map<string, Map<string, string>>();
    for (const f of res.fields.filter((x) => x.type === "ref" && x.ref)) {
      const r = refs[f.ref!];
      const { data } = await supabase.from(f.ref!).select(r.select).limit(5000);
      const m = new Map<string, string>();
      for (const d of (data ?? []) as unknown as Record<string, unknown>[]) {
        const vals = r.select.split(",").map((c) => c.trim()).filter((c) => c !== "id").map((c) => d[c]);
        [...vals, r.label(d)].forEach((v) => v && m.set(fold(String(v)), String(d.id)));
      }
      lookups.set(f.name, m);
    }
    const out = rows.map((src, i) => {
      const get = (f: FieldDef) => {
        const k = Object.keys(src).find((h) => fold(h).replace(/\s*\*$/, "") === fold(f.label));
        const v = k ? src[k] : undefined;
        if (f.type !== "ref" || v === undefined || v === null || String(v).trim() === "") return v;
        const id = lookups.get(f.name)?.get(fold(String(v)));
        if (!id) throw new Error(`Dòng ${i + 2}: không tìm thấy ${f.label.toLowerCase()} "${v}"`);
        return id;
      };
      try { return rowFrom(res, get, true); } catch (e) { throw new Error(String(e instanceof Error ? e.message : e).startsWith("Dòng") ? (e as Error).message : `Dòng ${i + 2}: ${(e as Error).message}`); }
    });
    if (!out.length) throw new Error("File không có dòng dữ liệu");
    if (res.upsert) must(await supabase.from(res.table).upsert(out, { onConflict: res.upsert, defaultToNull: false }));
    else must(await supabase.from(res.table).insert(out, { defaultToNull: false }));
    revalidatePath("/", "layout");
    return { count: out.length };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Không nhập được file" };
  }
}

// Lấy hóa đơn phải trả từ phiếu nhập kho / phiếu gửi hàng từ phiếu xuất kho (hàm DB tự kiểm quyền)
export async function fromStock(kind: "payables" | "shipments") {
  return run(async () => {
    const supabase = await createClient();
    const n = must(await supabase.rpc(kind === "payables" ? "payables_from_stock" : "shipments_from_stock")) as number;
    if (!n) throw new Error(kind === "payables" ? "Không có phiếu nhập kho mới cần lập hóa đơn" : "Không có phiếu xuất kho mới (60 ngày) cần gửi hàng");
    revalidatePath("/", "layout");
  });
}
