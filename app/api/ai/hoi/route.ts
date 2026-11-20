import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

// Bảng không cho AI đọc (dù RLS đã chặn)
const HIDDEN = new Set(["account_recovery", "push_subscriptions", "sync_ops", "user_perms"]);
const OPS = ["eq", "neq", "gt", "gte", "lt", "lte", "ilike", "is"] as const;

// Danh sách bảng + cột lấy từ OpenAPI của PostgREST (tự cập nhật khi schema đổi), lưu 1 giờ
let schemaCache: { at: number; text: string; tables: Set<string> } | null = null;
async function getSchema() {
  if (schemaCache && Date.now() - schemaCache.at < 3600_000) return schemaCache;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const j = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/`, { headers: { apikey: key, Authorization: `Bearer ${key}` } }).then((r) => r.json());
  const defs = (j?.definitions ?? {}) as Record<string, { properties?: Record<string, { enum?: string[] }> }>;
  const names = Object.keys(defs).filter((t) => !HIDDEN.has(t));
  const text = names.map((t) => `${t}(${Object.entries(defs[t].properties ?? {}).map(([c, p]) => (p.enum ? `${c}:${p.enum.join("|")}` : c)).join(",")})`).join("\n");
  schemaCache = { at: Date.now(), text, tables: new Set(names) };
  return schemaCache;
}

const tools: Anthropic.Tool[] = [
  {
    name: "doc_bang",
    description: "Đọc dữ liệu một bảng Postgres (chỉ những dòng người hỏi được phép xem). Trả về tổng số dòng khớp, tổng các cột số trong `tong` (tính trên TẤT CẢ dòng khớp, tối đa 20000) và tối đa `gioi_han` dòng mẫu.",
    input_schema: {
      type: "object",
      properties: {
        bang: { type: "string", description: "Tên bảng trong danh sách" },
        cot: { type: "string", description: "Cột cần lấy, cách nhau dấu phẩy; có thể nhúng bảng liên kết kiểu PostgREST: code,customers(name). Mặc định *" },
        loc: {
          type: "array",
          items: {
            type: "object",
            properties: { cot: { type: "string" }, phep: { type: "string", enum: [...OPS] }, gia_tri: { type: "string", description: "Giá trị; ilike dùng %chữ%; is dùng null" } },
            required: ["cot", "phep", "gia_tri"],
          },
        },
        tong: { type: "array", items: { type: "string" }, description: "Cột số cần cộng tổng (vd total, amount, qty)" },
        sap_xep: { type: "string", description: "Cột sắp xếp" },
        giam_dan: { type: "boolean" },
        gioi_han: { type: "integer", description: "Số dòng mẫu trả về, 0–100, mặc định 20" },
      },
      required: ["bang"],
    },
  },
  {
    name: "mo_trang",
    description: "Gợi ý trang trong app để người dùng bấm mở xem chi tiết (đường dẫn trong danh sách trang, có thể kèm ?q=từ khóa).",
    input_schema: { type: "object", properties: { href: { type: "string" } }, required: ["href"] },
  },
];

type Filter = { cot: string; phep: (typeof OPS)[number]; gia_tri: string };
type ReadInput = { bang: string; cot?: string; loc?: Filter[]; tong?: string[]; sap_xep?: string; giam_dan?: boolean; gioi_han?: number };

// Ctrl K "Hỏi AI": hỏi bằng câu tự nhiên, Claude tự đọc dữ liệu (theo quyền RLS của người hỏi) rồi trả lời
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Chưa cấu hình ANTHROPIC_API_KEY" }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { q?: string; pages?: { label: string; href: string }[] } | null;
  const q = String(body?.q ?? "").trim().slice(0, 500);
  const pages = (Array.isArray(body?.pages) ? body.pages : []).filter((p) => typeof p?.href === "string" && p.href.startsWith("/")).slice(0, 80);
  if (!q) return NextResponse.json({ error: "Chưa nhập câu hỏi" }, { status: 400 });

  const schema = await getSchema().catch(() => ({ text: "(không tải được danh sách bảng)", tables: null as Set<string> | null }));

  const read = async (i: ReadInput) => {
    if (schema.tables ? !schema.tables.has(i.bang) : HIDDEN.has(i.bang)) return { loi: `Không có bảng ${i.bang}` };
    const build = (cols: string, count = false) => {
      let x = supabase.from(i.bang).select(cols, count ? { count: "exact" } : undefined);
      for (const f of i.loc ?? []) {
        if (!OPS.includes(f.phep)) continue;
        x = f.phep === "is" ? x.is(f.cot, null) : x.filter(f.cot, f.phep, f.gia_tri);
      }
      return x;
    };
    const lim = Math.min(Math.max(i.gioi_han ?? 20, 0), 100);
    let rows = build(i.cot || "*", true).limit(Math.max(lim, 1));
    if (i.sap_xep) rows = rows.order(i.sap_xep, { ascending: !i.giam_dan });
    const { data, count, error } = await rows;
    if (error) return { loi: error.message };
    const out: Record<string, unknown> = { so_dong: count, dong: (data ?? []).slice(0, lim) };
    if (i.tong?.length) {
      const sums: Record<string, number> = Object.fromEntries(i.tong.map((c) => [c, 0]));
      // shortcut: cộng tổng phía app tối đa 20000 dòng; dữ liệu lớn hơn thì chuyển sang hàm SQL
      for (let from = 0; from < Math.min(count ?? 0, 20000); from += 1000) {
        const { data: part, error: e2 } = await build(i.tong.join(",")).range(from, from + 999);
        if (e2) return { loi: e2.message };
        for (const r of (part ?? []) as unknown as Record<string, unknown>[]) for (const c of i.tong) sums[c] += Number(r[c]) || 0;
      }
      out.tong = sums;
    }
    return out;
  };

  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" });
  const system = `Bạn là trợ lý dữ liệu của app nội bộ Công ty TNHH Thương mại Dịch vụ Trí Đức (sửa chữa, kinh doanh, kho thiết bị y tế). Trả lời tiếng Việt, ngắn gọn, có số liệu cụ thể (tiền định dạng 1.234.567 đ), nói rõ đã tính từ bảng nào và điều kiện gì. Luôn dùng công cụ doc_bang để lấy số liệu thật, không đoán. Nếu không có quyền xem hoặc không có dữ liệu thì nói thẳng. Có thể gọi mo_trang để gợi ý trang xem chi tiết.

Gợi ý nghiệp vụ: doanh thu = hóa đơn bán invoices kind='thu' (amount, issue_date); công nợ còn lại ở invoice_balances (remaining); phải trả = invoices kind='tra'; thu/chi tiền = cash_vouchers kind thu|chi (amount, voucher_date); báo giá quotations (total, status accepted = đã chốt); tồn kho = stock_lots (qty theo item_id×warehouse_id×lô), tên hàng ở product_services, định mức min_stock; phiếu nhập/xuất kho stock_docs kind in|out; phiếu sửa chữa tickets.

Danh sách bảng(cột):
${schema.text}

Trang trong app người dùng mở được:
${pages.map((p) => `${p.href} — ${p.label}`).join("\n")}

Hôm nay: ${today} (giờ Việt Nam).`;

  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: q }];
  let href: string | null = null;
  try {
    for (let turn = 0; turn < 8; turn++) {
      const res = await client.messages.create({ model: "claude-haiku-5-5", max_tokens: 8000, output_config: { effort: "medium" }, system, tools, messages });
      if (res.stop_reason === "refusal") return NextResponse.json({ error: "AI từ chối trả lời câu này" }, { status: 422 });
      const uses = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (res.stop_reason !== "tool_use" || !uses.length) {
        const answer = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
        return NextResponse.json({ answer: answer || "Không có câu trả lời", href });
      }
      messages.push({ role: "assistant", content: res.content });
      const results = await Promise.all(uses.map(async (u): Promise<Anthropic.ToolResultBlockParam> => {
        if (u.name === "mo_trang") {
          const h = String((u.input as { href?: string }).href ?? "");
          // Chỉ nhận trang có trong menu của người dùng
          if (pages.some((p) => p.href === h.split("?")[0])) href = h;
          return { type: "tool_result", tool_use_id: u.id, content: "ok" };
        }
        const r = await read(u.input as ReadInput).catch((e) => ({ loi: String(e) }));
        return { type: "tool_result", tool_use_id: u.id, content: JSON.stringify(r).slice(0, 40000), is_error: "loi" in r };
      }));
      messages.push({ role: "user", content: results });
    }
    return NextResponse.json({ error: "Câu hỏi phức tạp quá, hãy hỏi cụ thể hơn" }, { status: 422 });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "AI đang bận, thử lại sau" }, { status: 429 });
    if (e instanceof Anthropic.APIError) return NextResponse.json({ error: `Lỗi AI (${e.status})` }, { status: 502 });
    return NextResponse.json({ error: "Không gọi được AI" }, { status: 502 });
  }
}
