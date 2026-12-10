import fs from "node:fs";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { abs, allowed, BUCKETS, clean, exists, list, mkdir, move, migrateFromSupabase, PUBLIC_BUCKETS, pullFromSupabase, remove, search, tree, typeOf, who, writeChunk } from "@/lib/fileStore";

// API kho file trên hosting (lib/fileStore.ts). Mọi thao tác kiểm đăng nhập + quyền theo đường dẫn.
export const dynamic = "force-dynamic";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const fail = (e: unknown) => bad(e instanceof Error ? e.message : "Có lỗi xảy ra", 400);

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const op = sp.get("op") ?? "get";
  try {
    // Ảnh công khai (đại diện, sản phẩm, logo): không gọi Supabase kiểm quyền cho từng ảnh
    const pub = op === "get" && PUBLIC_BUCKETS.includes(String(sp.get("p") ?? "").split("/")[0]);
    const w = pub ? null : await who();
    if (!pub && !w) return bad("Chưa đăng nhập", 401);
    if (op === "search") return NextResponse.json(await search(w!, sp.get("q") ?? ""));
    const parts = clean(sp.get("p") ?? "");
    if (!pub && !(await allowed(w!, parts, "read"))) return bad("Bạn không có quyền xem", 403);
    if (op === "list") {
      let items = await list(parts);
      // Gốc ho-so: chỉ hiện thư mục được xem
      if (parts.length === 1) items = (await Promise.all(items.map(async (i) => ((await allowed(w!, [...parts, i.name], "read")) ? i : null)))).filter((i) => i !== null);
      return NextResponse.json(items);
    }
    if (op === "tree") return NextResponse.json(await tree(parts));
    // Tải / xem file (hỗ trợ Range cho video)
    const st = (await exists(parts)) ?? (parts.length > 1 ? await pullFromSupabase(parts).catch(() => null) : null);
    if (!st || !st.isFile()) return bad("Không tìm thấy file", 404);
    const name = parts[parts.length - 1];
    const type = typeOf(name);
    const headers: Record<string, string> = {
      "Content-Type": type, "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", "Cache-Control": pub ? "public, max-age=604800, immutable" : "private, max-age=300",
      "Content-Disposition": `${sp.get("dl") || type === "application/octet-stream" ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`,
    };
    if (/svg|xml|html/.test(type)) headers["Content-Security-Policy"] = "sandbox";
    const range = /bytes=(\d*)-(\d*)/.exec(req.headers.get("range") ?? "");
    let start = 0, end = st.size - 1, status = 200;
    if (range && st.size > 0) {
      start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
      end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
      if (start > end) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${st.size}` } });
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${st.size}`;
    }
    headers["Content-Length"] = String(st.size ? end - start + 1 : 0);
    const stream = st.size ? Readable.toWeb(fs.createReadStream(abs(parts), { start, end })) : new Blob([]).stream();
    return new NextResponse(stream as ReadableStream, { status, headers });
  } catch (e) { return fail(e); }
}

// Tải lên từng phần: PUT ?p=<đường dẫn>&offset=<byte>&done=1 (phần cuối), thân = dữ liệu thô
export async function PUT(req: NextRequest) {
  const w = await who();
  if (!w) return bad("Chưa đăng nhập", 401);
  try {
    const sp = req.nextUrl.searchParams;
    const parts = clean(sp.get("p") ?? "");
    if (parts.length < (parts[0] === "ca-nhan" || parts[0] === "ho-so" ? 3 : 2)) return bad("Đường dẫn không hợp lệ");
    if (!(await allowed(w, parts, "write"))) return bad("Bạn không có quyền tải lên", 403);
    const size = await writeChunk(parts, Number(sp.get("offset") ?? 0), req.body, sp.get("done") === "1");
    return NextResponse.json({ size });
  } catch (e) { return fail(e); }
}

// { op: "mkdir" | "delete", p } · { op: "move", from, to } · { op: "migrate" } (admin: chép file cũ từ Supabase Storage về hosting)
export async function POST(req: NextRequest) {
  const w = await who();
  if (!w) return bad("Chưa đăng nhập", 401);
  try {
    const body = await req.json() as { op: string; p?: string; from?: string; to?: string };
    if (body.op === "migrate") {
      if (w.role !== "admin") return bad("Chỉ admin", 403);
      return NextResponse.json(await migrateFromSupabase());
    }
    if (body.op === "move") {
      const from = clean(body.from ?? ""), to = clean(body.to ?? "");
      if (from[0] !== to[0] || from.length < 3 || !(await allowed(w, from, "delete")) || !(await allowed(w, to, "write"))) return bad("Bạn không có quyền", 403);
      await move(from, to);
      return NextResponse.json({ ok: true });
    }
    const parts = clean(body.p ?? "");
    if (parts.length < 3) return bad("Không thao tác được ở thư mục gốc");
    if (body.op === "mkdir") {
      if (!(await allowed(w, parts, "write"))) return bad("Bạn không có quyền", 403);
      await mkdir(parts);
    } else if (body.op === "delete") {
      if (!(await allowed(w, parts, "delete"))) return bad("Bạn không có quyền xóa", 403);
      await remove(parts);
    } else return bad("Thao tác không hợp lệ");
    return NextResponse.json({ ok: true });
  } catch (e) { return fail(e); }
}
