import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

// GitHub Actions (.github/workflows/cron-bao-tri.yml) gọi mỗi sáng: tạo phiếu cho kế hoạch bảo trì tới hạn + nhắc giấy tờ sắp hết hạn
// (hàm DB gọi lại nhiều lần vẫn không tạo trùng)
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Không có quyền" }, { status: 401 });
  const db = createServiceClient();
  const [{ data, error }, reminded] = await Promise.all([db.rpc("generate_maintenance_tickets"), db.rpc("remind_legal_docs")]);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ created: data, reminded: reminded.data ?? 0 });
}
