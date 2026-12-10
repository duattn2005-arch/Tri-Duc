import fs from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { BACKUP_DIR, listBackups, runBackup } from "@/lib/backup";
import { who } from "@/lib/fileStore";

// Bản sao lưu trên hosting (chỉ admin): GET ?f=<tên> tải về · POST sao lưu ngay
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const admin = async () => (await who())?.role === "admin";

export async function GET(req: NextRequest) {
  if (!(await admin())) return NextResponse.json({ error: "Chỉ admin" }, { status: 403 });
  const f = req.nextUrl.searchParams.get("f") ?? "";
  if (!(await listBackups()).some((b) => b.name === f)) return NextResponse.json({ error: "Không tìm thấy bản sao lưu" }, { status: 404 });
  const file = path.join(BACKUP_DIR, f);
  return new NextResponse(Readable.toWeb(fs.createReadStream(file)) as ReadableStream, {
    headers: { "Content-Type": "application/gzip", "Content-Length": String(fs.statSync(file).size), "Content-Disposition": `attachment; filename="${f}"`, "Cache-Control": "no-store" },
  });
}

export async function POST() {
  if (!(await admin())) return NextResponse.json({ error: "Chỉ admin" }, { status: 403 });
  try {
    return NextResponse.json({ name: await runBackup() });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Lỗi sao lưu" }, { status: 500 });
  }
}
