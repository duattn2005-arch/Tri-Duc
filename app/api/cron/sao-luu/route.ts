import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { runBackup } from "@/lib/backup";
import { migrateFromSupabase } from "@/lib/fileStore";

// GitHub Actions (cron-bao-tri.yml) gọi mỗi sáng: chép nốt file cũ từ Supabase Storage về hosting + sao lưu toàn bộ dữ liệu
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(req: Request) {
  // Mã = sha256("<service role key>:sao-luu"), workflow tự tính từ secret SUPABASE_SERVICE_ROLE_KEY (không cần thêm secret)
  const token = createHash("sha256").update(`${process.env.SUPABASE_SERVICE_ROLE_KEY}:sao-luu`).digest("hex");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || req.headers.get("authorization") !== `Bearer ${token}`) return NextResponse.json({ error: "Không có quyền" }, { status: 401 });
  try {
    let moved = 0, left = 0;
    for (let i = 0; i < 20; i++) { // tối đa 20 lượt × 30 file mỗi sáng
      const r = await migrateFromSupabase(30);
      moved += r.copied; left = r.left;
      if (!r.left || !r.copied) break;
    }
    return NextResponse.json({ backup: await runBackup(), moved, left });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Lỗi sao lưu" }, { status: 500 });
  }
}
