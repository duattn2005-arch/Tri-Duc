// Supabase giả lập để chạy app + E2E trên máy không có Docker: node scripts/mock-supabase.mjs (cổng 54321).
// Dữ liệu là supabase/schema.sql + seed.sql trong PGlite; mọi lệnh REST/RPC chạy THẬT trong Postgres với vai trò
// authenticated + auth.uid() của người đăng nhập, nên RLS, trigger, hàm (báo giá, quét QR...) được kiểm như bản thật.
// Không có: Realtime, Storage (trả 404), gửi email. Mật khẩu mọi tài khoản seed: TriDuc@123.
import http from "node:http";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
create role authenticated; create role anon; create role service_role;
create schema auth;
create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb, instance_id uuid, aud text, role text, encrypted_password text,
  email_confirmed_at timestamptz, raw_app_meta_data jsonb, created_at timestamptz, updated_at timestamptz,
  confirmation_token text, recovery_token text, email_change text, email_change_token_new text);
create table auth.identities(id uuid, user_id uuid, provider_id text, identity_data jsonb, provider text, last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean);
create table storage.objects(bucket_id text, name text, owner uuid);
create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
`);
await db.exec(fs.readFileSync(`${root}/supabase/schema.sql`, "utf8"));
await db.exec(`grant usage on schema public, auth to authenticated; grant all on all tables in schema public to authenticated;
  grant usage on all sequences in schema public to authenticated; grant execute on all functions in schema public to authenticated;`);
await db.exec(fs.readFileSync(`${root}/supabase/seed.sql`, "utf8"));
// DEMO=1 (npm run demo): thêm nhiều số liệu 12 tháng để xem dashboard; E2E không bật nên số liệu kiểm thử không đổi
if (process.env.DEMO) await db.exec(fs.readFileSync(`${root}/supabase/demo.sql`, "utf8"));

// Kiểu trả về giống PostgREST: date giữ chuỗi, numeric thành số, thời gian ISO
const parsers = { 1082: (v) => v, 1700: (v) => Number(v), 1184: (v) => new Date(v).toISOString(), 1114: (v) => v };
const fks = (await db.query(`
  select tc.table_name t, kcu.column_name c, ccu.table_name r from information_schema.table_constraints tc
  join information_schema.key_column_usage kcu on kcu.constraint_name = tc.constraint_name and kcu.table_schema = tc.table_schema
  join information_schema.constraint_column_usage ccu on ccu.constraint_name = tc.constraint_name
  where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'`)).rows;
const tables = new Set((await db.query(`select table_name from information_schema.tables where table_schema = 'public'`)).rows.map((r) => r.table_name));

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (u) => `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 86400, iat: Math.floor(Date.now() / 1000), app_metadata: u.raw_app_meta_data ?? {}, user_metadata: u.raw_user_meta_data ?? {} })}.sig`;
const userObj = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: u.raw_app_meta_data ?? {}, user_metadata: u.raw_user_meta_data ?? {}, created_at: "2026-01-01T00:00:00Z" });
const session = (u) => ({ access_token: jwt(u), token_type: "bearer", expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, refresh_token: `r-${u.id}`, user: userObj(u) });
const users = async () => (await db.query(`select id, email, encrypted_password, raw_app_meta_data, raw_user_meta_data from auth.users`)).rows;
// Người gọi: JWT của người dùng (sub) hoặc khóa service_role (bỏ qua RLS)
const caller = (req) => {
  try {
    const p = JSON.parse(Buffer.from((req.headers.authorization ?? "").split(" ")[1].split(".")[1], "base64url"));
    return p.sub ? { uid: p.sub } : p.role === "service_role" ? { service: true } : {};
  } catch { return {}; }
};

// Chạy fn trong 1 giao dịch với quyền người gọi (PGlite một kết nối nên các yêu cầu tự xếp hàng)
const asCaller = (who, fn) => db.transaction(async (tx) => {
  if (!who.service) {
    await tx.query(`select set_config('test.uid', $1, true)`, [who.uid ?? ""]);
    await tx.exec(`set local role ${who.uid ? "authenticated" : "anon"}`);
  }
  return fn((sql, params) => tx.query(sql, params, { parsers }).then((r) => r.rows));
});

const split = (s) => { const out = []; let d = 0, cur = ""; for (const c of s) { if (c === "(") d++; if (c === ")") d--; if (c === "," && !d) { out.push(cur.trim()); cur = ""; } else cur += c; } if (cur.trim()) out.push(cur.trim()); return out; };
const id = (s) => `"${s.replace(/"/g, "")}"`;

// Nhúng quan hệ kiểu PostgREST: alias:bang!goi_y(cot...) theo khóa ngoại thật
async function shape(q, table, rows, sel, cache) {
  const load = async (t) => { if (!cache.has(t)) cache.set(t, await q(`select * from public.${id(t)}`)); return cache.get(t); };
  const plain = split(sel).filter((p) => !p.includes("("));
  const out = rows.map((r) => (plain.includes("*") || !plain.length ? { ...r } : Object.fromEntries(plain.map((c) => { const [a, b] = c.split(":"); return [a, r[b ?? a]]; }))));
  for (const part of split(sel)) {
    const m = part.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\((.*)\)$/s);
    if (!m) continue;
    const [, alias, rel, hint, inner] = m;
    const key = alias || rel;
    const own = fks.filter((f) => f.t === table && f.r === rel && (!hint || hint === "inner" || f.c === hint));
    const back = fks.filter((f) => f.t === rel && f.r === table);
    const relRows = await load(rel);
    if (own.length) {
      const col = own.find((f) => f.c === `${rel.replace(/s$/, "")}_id`)?.c ?? own[0].c;
      for (let i = 0; i < rows.length; i++) {
        const hit = relRows.find((x) => x.id === rows[i][col]);
        out[i][key] = hit ? (await shape(q, rel, [hit], inner, cache))[0] : null;
      }
      if (hint === "inner") for (let i = out.length - 1; i >= 0; i--) if (!out[i][key]) { out.splice(i, 1); rows.splice(i, 1); }
    } else if (back.length) {
      for (let i = 0; i < rows.length; i++) {
        const kids = relRows.filter((x) => x[back[0].c] === rows[i].id);
        out[i][key] = inner.trim() === "count" ? [{ count: kids.length }] : await shape(q, rel, kids, inner, cache);
      }
    }
  }
  return out;
}

const cast = (v) => (v === "null" ? null : v === "true" ? true : v === "false" ? false : v);
function test(row, col, expr) {
  const neg = expr.startsWith("not."); if (neg) expr = expr.slice(4);
  const i = expr.indexOf("."); const op = expr.slice(0, i), val = expr.slice(i + 1);
  const v = row[col]; let ok = true;
  const cmp = (a, b) => (typeof a === "number" ? a - Number(b) : String(a) < b ? -1 : String(a) > b ? 1 : 0);
  if (op === "eq") ok = String(v) === val; else if (op === "neq") ok = String(v) !== val;
  else if (op === "is") ok = v === cast(val); else if (op === "in") ok = val.replace(/[()"]/g, "").split(",").includes(String(v));
  else if (op === "gte") ok = v != null && cmp(v, val) >= 0; else if (op === "lte") ok = v != null && cmp(v, val) <= 0;
  else if (op === "gt") ok = v != null && cmp(v, val) > 0; else if (op === "lt") ok = v != null && cmp(v, val) < 0;
  else if (op === "ilike" || op === "like") ok = v != null && new RegExp("^" + val.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/[*%]/g, ".*").replace(/_/g, ".") + "$", op === "ilike" ? "i" : "").test(String(v));
  return neg ? !ok : ok;
}
const orTest = (row, s) => split(s.replace(/^\(|\)$/g, "")).some((c) => { const [col, ...rest] = c.split("."); return test(row, col, rest.join(".")); });
const skip = new Set(["select", "order", "limit", "offset", "columns", "on_conflict"]);
// Điều kiện WHERE cho sửa/xóa (eq/neq/is/in/so sánh)
function where(params, vals) {
  const conds = [];
  for (const [k, v] of params) {
    if (skip.has(k)) continue;
    const neg = v.startsWith("not."); const e = neg ? v.slice(4) : v; const i = e.indexOf(".");
    const op = e.slice(0, i), val = e.slice(i + 1);
    let c;
    if (op === "is") c = `${id(k)} is ${val === "null" ? "null" : val}`;
    else if (op === "in") { const xs = val.replace(/^\(|\)$/g, "").split(",").map((x) => x.replace(/"/g, "")); c = `${id(k)}::text in (${xs.map((x) => { vals.push(x); return `$${vals.length}`; }).join(",")})`; }
    else { const sym = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=" }[op]; if (!sym) continue; vals.push(val); c = `${id(k)}::text ${sym} $${vals.length}`; if (op !== "eq" && op !== "neq") c = `${id(k)} ${sym} $${vals.length}`; }
    conds.push(neg ? `not (${c})` : c);
  }
  return conds.length ? ` where ${conds.join(" and ")}` : "";
}
const val = (v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v);
const pgError = (e) => ({ code: e.code ?? "", message: e.message, details: e.detail ?? null, hint: e.hint ?? null });

process.on("uncaughtException", (e) => console.error("ERR", e.message)); process.on("unhandledRejection", (e) => console.error("ERR", e?.message));
http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  let body = ""; for await (const c of req) body += c;
  const send = (code, data, headers = {}) => { res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "content-range", ...headers }); res.end(data === undefined ? "" : JSON.stringify(data)); };
  if (req.method === "OPTIONS") return send(204);
  const p = url.pathname;
  const j = body ? JSON.parse(body) : {};
  try {
    // ===== Auth =====
    if (p === "/auth/v1/token") {
      const all = await users();
      let u = url.searchParams.get("grant_type") === "refresh_token" ? all.find((x) => `r-${x.id}` === j.refresh_token) : all.find((x) => x.email === j.email);
      if (u && url.searchParams.get("grant_type") !== "refresh_token") {
        const ok = (await db.query(`select encrypted_password = crypt($1, encrypted_password) as ok from auth.users where id = $2`, [j.password ?? "", u.id])).rows[0]?.ok;
        if (!ok) u = null;
      }
      return u ? send(200, session(u)) : send(400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials" });
    }
    if (p === "/auth/v1/user") {
      const who = caller(req), u = (await users()).find((x) => x.id === who.uid);
      if (req.method === "PUT" && u && j.password) await db.query(`update auth.users set encrypted_password = crypt($1, gen_salt('bf')) where id = $2`, [j.password, u.id]);
      return u ? send(200, userObj(u)) : send(401, { msg: "no user" });
    }
    // Admin API (service role): tạo / sửa tài khoản -> trigger handle_new_user tạo hồ sơ như thật
    if (p === "/auth/v1/admin/users" && req.method === "POST") {
      if ((await users()).some((x) => x.email === j.email)) return send(422, { code: "email_exists", msg: "A user with this email address has already been registered" });
      const r = (await db.query(`insert into auth.users (id, email, encrypted_password, raw_app_meta_data, raw_user_meta_data, aud, role, email_confirmed_at, created_at, updated_at)
        values (gen_random_uuid(), $1, crypt($2, gen_salt('bf')), $3, $4, 'authenticated', 'authenticated', now(), now(), now()) returning id, email, raw_app_meta_data, raw_user_meta_data`,
        [j.email, j.password ?? "", JSON.stringify({ provider: "email", ...(j.app_metadata ?? {}) }), JSON.stringify(j.user_metadata ?? {})])).rows[0];
      return send(200, userObj(r));
    }
    const am = p.match(/^\/auth\/v1\/admin\/users\/([0-9a-f-]{36})$/);
    if (am) {
      if (req.method === "DELETE") { await db.query(`delete from auth.users where id = $1`, [am[1]]); await db.query(`delete from public.profiles where id = $1`, [am[1]]); return send(200, {}); }
      if (j.password) await db.query(`update auth.users set encrypted_password = crypt($1, gen_salt('bf')) where id = $2`, [j.password, am[1]]);
      if (j.email) await db.query(`update auth.users set email = $1 where id = $2`, [j.email, am[1]]);
      if (j.app_metadata) await db.query(`update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || $1::jsonb where id = $2`, [JSON.stringify(j.app_metadata), am[1]]);
      const u = (await users()).find((x) => x.id === am[1]);
      return u ? send(200, userObj(u)) : send(404, { msg: "not found" });
    }
    if (p.startsWith("/auth/v1/")) return send(204);
    if (p.startsWith("/storage/v1/")) return send(404, { error: "mock: không có Storage" });

    const who = caller(req);
    // ===== RPC =====
    if (p.startsWith("/rest/v1/rpc/")) {
      const fn = p.slice("/rest/v1/rpc/".length);
      const meta = (await db.query(`select proretset from pg_proc where proname = $1 and pronamespace = 'public'::regnamespace`, [fn])).rows[0];
      if (!meta) return send(404, { code: "PGRST202", message: `Không có hàm ${fn}` });
      const keys = Object.keys(j), args = keys.map((k, i) => `${id(k)} => $${i + 1}`).join(", ");
      const rows = await asCaller(who, (q) => q(meta.proretset ? `select * from public.${id(fn)}(${args})` : `select public.${id(fn)}(${args}) as r`, keys.map((k) => val(j[k]))));
      return send(200, meta.proretset ? rows : rows[0]?.r ?? null);
    }

    // ===== Bảng =====
    const table = p.replace("/rest/v1/", "");
    if (!tables.has(table)) return send(404, { message: `no table ${table}` });
    const sel = url.searchParams.get("select") ?? "*";
    const prefer = req.headers.prefer ?? "";
    const result = await asCaller(who, async (q) => {
      if (req.method === "POST") {
        const list = Array.isArray(j) ? j : [j];
        const out = [];
        for (const r of list) {
          const cols = Object.keys(r), vals = cols.map((c) => val(r[c]));
          const conflict = url.searchParams.get("on_conflict");
          const up = conflict && prefer.includes("merge-duplicates") ? ` on conflict (${conflict.split(",").map(id).join(",")}) do update set ${cols.map((c) => `${id(c)} = excluded.${id(c)}`).join(", ")}` : "";
          out.push(...(await q(`insert into public.${id(table)} (${cols.map(id).join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")})${up} returning *`, vals)));
        }
        return { rows: out, status: 201 };
      }
      if (req.method === "PATCH") {
        const cols = Object.keys(j), vals = cols.map((c) => val(j[c]));
        return { rows: await q(`update public.${id(table)} set ${cols.map((c, i) => `${id(c)} = $${i + 1}`).join(", ")}${where(url.searchParams, vals)} returning *`, vals) };
      }
      if (req.method === "DELETE") { const vals = []; return { rows: await q(`delete from public.${id(table)}${where(url.searchParams, vals)} returning *`, vals) }; }
      // Đọc: RLS lọc ở Postgres, điều kiện/sắp xếp/phân trang ở đây
      let rows = await q(`select * from public.${id(table)}`);
      for (const [k, v] of url.searchParams) {
        if (skip.has(k) || k.includes(".")) continue;
        rows = k === "or" ? rows.filter((r) => orTest(r, v)) : rows.filter((r) => test(r, k, v));
      }
      const order = url.searchParams.get("order");
      if (order) for (const o of order.split(",").reverse()) {
        const [c, dir] = o.split(".");
        rows = [...rows].sort((a, b) => { const x = a[c] ?? "", y = b[c] ?? ""; const d = typeof x === "number" && typeof y === "number" ? x - y : String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0; return dir === "desc" ? -d : d; });
      }
      return { rows };
    });
    const cache = new Map();
    let rows = result.rows;
    const write = req.method !== "GET" && req.method !== "HEAD";
    if (write && !prefer.includes("return=representation")) return send(result.status ?? 204, result.status ? undefined : undefined);
    const shaped = await asCaller(who, (q) => shape(q, table, rows, sel, cache));
    let total = shaped.length, out = shaped;
    if (!write) {
      const off = +(url.searchParams.get("offset") ?? 0), lim = url.searchParams.get("limit");
      out = shaped.slice(off, lim ? off + +lim : undefined);
      const headers = { "content-range": `${off}-${off + out.length - 1}/${total}` };
      if (req.method === "HEAD") return send(200, undefined, headers);
      if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) return out.length === 1 ? send(200, out[0], headers) : send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${out.length} rows`, hint: null });
      return send(200, out, headers);
    }
    if ((req.headers.accept ?? "").includes("vnd.pgrst.object")) return out.length === 1 ? send(result.status ?? 200, out[0]) : send(406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${out.length} rows`, hint: null });
    return send(result.status ?? 200, out);
  } catch (e) {
    return send(e.code === "42501" ? 403 : 400, pgError(e));
  }
}).listen(Number(process.env.MOCK_PORT || 54321), "127.0.0.1", () => console.log(`mock supabase (PGlite + RLS) on ${process.env.MOCK_PORT || 54321}`));
