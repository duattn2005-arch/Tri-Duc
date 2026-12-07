import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { abs, allowed, BUCKETS, clean, exists, list, mkdir, move, remove, search, tree, typeOf, who, writeChunk } from "@/lib/fileStore";
import { createServiceClient } from "@/lib/supabase/server";

// API kho file trên hosting (lib/fileStore.ts). Mọi thao tác kiểm đăng nhập + quyền theo đường dẫn.
export const dynamic = "force-dynamic";

const bad = (msg: string, status = 400) => NextResponse.json({ error: msg }, { status });
const fail = (e: unknown) => bad(e instanceof Error ? e.message : "Có lỗi xảy ra", 400);

export async function GET(req: NextRequest) {
  const w = await who();
  if (!w) return bad("Chưa đăng nhập", 401);
  const sp = req.nextUrl.searchParams;
  const op = sp.get("op") ?? "get";
  try {
    if (op === "search") return NextResponse.json(await search(w, sp.get("q") ?? ""));
    const parts = clean(sp.get("p") ?? "");
    if (!(await allowed(w, parts, "read"))) return bad("Bạn không có quyền xem", 403);
    if (op === "list") {
      let items = await list(parts);
      // Gốc ho-so: chỉ hiện thư mục được xem
      if (parts.length === 1) items = (await Promise.all(items.map(async (i) => ((await allowed(w, [...parts, i.name], "read")) ? i : null)))).filter((i) => i !== null);
      return NextResponse.json(items);
    }
    if (op === "tree") return NextResponse.json(await tree(parts));
    // Tải / xem file (hỗ trợ Range cho video)
    const st = await exists(parts);
    if (!st || !st.isFile()) return bad("Không tìm thấy file", 404);
    const name = parts[parts.length - 1];
    const type = typeOf(name);
    const headers: Record<string, string> = {
      "Content-Type": type, "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300",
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
    if (parts.length < 3) return bad("Đường dẫn không hợp lệ");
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
      return NextResponse.json(await migrate());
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

// Chép file từ Supabase Storage (bucket ca-nhan, ho-so) về ổ hosting, mỗi lần tối đa 30 file; file đã có thì bỏ qua
async function migrate() {
  const storage = createServiceClient().storage;
  const all: { bucket: string; key: string; size: number }[] = [];
  const walk = async (bucket: string, dir: string) => {
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await storage.from(bucket).list(dir, { limit: 1000, offset });
      if (error || !data?.length) return;
      for (const f of data) {
        const key = dir ? `${dir}/${f.name}` : f.name;
        if (!f.id) await walk(bucket, key);
        else if (f.name !== ".keep") all.push({ bucket, key, size: Number(f.metadata?.size ?? 0) });
      }
      if (data.length < 1000) return;
    }
  };
  for (const b of BUCKETS) await walk(b, "");
  const todo: typeof all = [];
  for (const f of all) {
    const st = await exists(clean(`${f.bucket}/${f.key}`)).catch(() => null);
    if (!st || st.size !== f.size) todo.push(f);
  }
  let copied = 0;
  for (const f of todo.slice(0, 30)) {
    const { data } = await storage.from(f.bucket).download(f.key);
    if (!data) continue;
    const target = abs(clean(`${f.bucket}/${f.key}`));
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(target, Buffer.from(await data.arrayBuffer()));
    copied++;
  }
  return { total: all.length, copied, left: Math.max(0, todo.length - copied) };
}
