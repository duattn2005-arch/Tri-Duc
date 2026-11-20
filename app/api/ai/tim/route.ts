import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { jsonSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/json-schema";
import { createClient } from "@/lib/supabase/server";

// Trang có ô tìm ?q= (AI được phép thêm từ khóa vào các trang này)
const SEARCHABLE = ["/phieu", "/thiet-bi", "/khach-hang", "/co-hoi", "/bao-gia", "/cong-no", "/di-vien", "/hang-hoa", "/kho", "/kho/phieu", "/kho/ton-kho", "/kho/dat-hang", "/kho/nha-cung-cap", "/ky-thuat-vien"];

const format = jsonSchemaOutputFormat({
  type: "object",
  properties: {
    href: { type: "string", description: "Đường dẫn trang trong danh sách, có thể kèm ?q=<từ khóa>" },
    label: { type: "string", description: "Mô tả ngắn tiếng Việt sẽ làm gì" },
  },
  required: ["href", "label"],
  additionalProperties: false,
});

// Ctrl K "Hỏi AI": câu gõ tự nhiên → trang + từ khóa tìm. Chỉ chọn trong các trang người dùng được thấy.
export async function POST(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
  if (!process.env.ANTHROPIC_API_KEY) return NextResponse.json({ error: "Chưa cấu hình ANTHROPIC_API_KEY" }, { status: 503 });

  const body = await req.json().catch(() => null) as { q?: string; pages?: { label: string; href: string }[] } | null;
  const q = String(body?.q ?? "").trim().slice(0, 300);
  const pages = (Array.isArray(body?.pages) ? body.pages : []).filter((p) => typeof p?.href === "string" && p.href.startsWith("/")).slice(0, 80);
  if (!q || !pages.length) return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });

  const list = pages.map((p) => `${p.href} — ${p.label}${SEARCHABLE.includes(p.href) ? " (có ?q=)" : ""}`).join("\n");
  try {
    const res = await new Anthropic().messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      output_config: { effort: "low", format },
      system: `Bạn là trợ lý tìm nhanh trong app nội bộ quản lý sửa thiết bị y tế Trí Đức. Chọn ĐÚNG MỘT trang trong danh sách khớp nhất với câu người dùng. Nếu câu có tên/mã cụ thể (mã phiếu, tên khách, tên máy, tên hàng…) và trang có ?q= thì thêm ?q=<từ khóa ngắn, giữ nguyên dấu>. Không bịa trang ngoài danh sách.\n\nDanh sách trang:\n${list}`,
      messages: [{ role: "user", content: q }],
    });
    const out = res.parsed_output;
    const path = out?.href.split("?")[0];
    // Chỉ trả trang có trong danh sách người dùng được thấy
    if (!out || !pages.some((p) => p.href === path)) return NextResponse.json({ error: "AI không tìm được trang phù hợp" }, { status: 422 });
    return NextResponse.json(out);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "AI đang bận, thử lại sau" }, { status: 429 });
    if (e instanceof Anthropic.APIError) return NextResponse.json({ error: `Lỗi AI (${e.status})` }, { status: 502 });
    return NextResponse.json({ error: "Không gọi được AI" }, { status: 502 });
  }
}
