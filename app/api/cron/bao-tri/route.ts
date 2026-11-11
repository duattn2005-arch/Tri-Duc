import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

// GitHub Actions (.github/workflows/cron-bao-tri.yml) gọi mỗi sáng: tạo phiếu cho kế hoạch bảo trì tới hạn (hàm DB gọi lại nhiều lần vẫn không tạo trùng)
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Không có quyền" }, { status: 401 });
  const { data, error } = await createServiceClient().rpc("generate_maintenance_tickets");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ created: data });
}
