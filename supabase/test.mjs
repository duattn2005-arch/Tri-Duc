import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import fs from "fs";
import assert from "assert";
import { fileURLToPath } from "url";

// Kiểm thử schema + RLS + perform_scan trên Postgres nhúng (PGlite): npm run test:db
const root = fileURLToPath(new URL("..", import.meta.url));
const db = new PGlite({ extensions: { pgcrypto } });

// Giả lập phần Supabase cung cấp sẵn
await db.exec(`
create role authenticated;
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
await db.exec(fs.readFileSync(`${root}/supabase/schema.sql`, "utf8")); // chạy lại được
await db.exec(`grant usage on schema public to authenticated; grant all on all tables in schema public to authenticated; grant usage on all sequences in schema public to authenticated;`);
await db.exec(fs.readFileSync(`${root}/supabase/seed.sql`, "utf8"));

const as = async (uid, sql, params) => {
  await db.exec(`set test.uid = '${uid}'; set role authenticated;`);
  try { return await db.query(sql, params); } finally { await db.exec(`reset role; set test.uid = '';`); }
};
const KTV1 = "00000000-0000-0000-0000-0000000000c1", KTV3 = "00000000-0000-0000-0000-0000000000c3", QL = "00000000-0000-0000-0000-0000000000b1";
const tok = async (id) => (await db.query(`select qr_token from devices where id = $1`, [id])).rows[0].qr_token;

const p = (await db.query(`select role, full_name from profiles order by role`)).rows;
assert.equal(p.length, 5);
console.log("profiles ok", p.map((r) => r.role).join(","));

// RLS: KTV1 chỉ thấy phiếu của mình
const t1 = (await as(KTV1, `select technician_id from tickets`)).rows;
assert.ok(t1.length === 2 && t1.every((r) => r.technician_id === KTV1));
const tq = (await as(QL, `select id from tickets`)).rows;
assert.equal(tq.length, 6);
console.log("rls tickets ok", t1.length, tq.length);

// KTV không được sửa tiêu đề, được đổi trạng thái
await assert.rejects(as(KTV1, `update tickets set title = 'x' where id = '30000000-0000-0000-0000-000000000002'`));
await as(KTV1, `update tickets set status = 'done' where id = '30000000-0000-0000-0000-000000000002'`);
assert.ok((await db.query(`select completed_at from tickets where id = '30000000-0000-0000-0000-000000000002'`)).rows[0].completed_at);
// KTV không được tạo phiếu
await assert.rejects(as(KTV1, `insert into tickets (title) values ('x')`));
console.log("ticket guards ok");

// Quét: KTV1 có quyền theo khách hàng Tâm An (TB-0001 đã check-in trong seed)
const scan = async (uid, dev, action, lat = 10.7, lng = 106.6) =>
  (await as(uid, `select perform_scan($1, $2, $3, $4, 5) as r`, [typeof dev === "string" && dev.length > 40 ? dev : await tok(dev), action, lat, lng])).rows[0].r;
let r = await scan(KTV1, "20000000-0000-0000-0000-000000000001", "check_in");
assert.equal(r.allowed, false); assert.match(r.reason, /Đã check-in/);
r = await scan(KTV1, "20000000-0000-0000-0000-000000000001", "check_out");
assert.equal(r.allowed, true, JSON.stringify(r));
r = await scan(KTV1, "20000000-0000-0000-0000-000000000002", "check_in", null, null);
assert.equal(r.allowed, false); assert.match(r.reason, /GPS/);
r = await scan(KTV1, "20000000-0000-0000-0000-000000000002", "check_in");
assert.equal(r.allowed, true);
// KTV1 không có quyền với thiết bị của khách khác
r = await scan(KTV1, "20000000-0000-0000-0000-000000000003", "check_in");
assert.equal(r.allowed, false); assert.match(r.reason, /quyền/);
// KTV3 quyền đã hết hạn
r = await scan(KTV3, "20000000-0000-0000-0000-000000000005", "check_in");
assert.equal(r.allowed, false);
// Quản lý không được check-in
r = await scan(QL, "20000000-0000-0000-0000-000000000001", "check_in");
assert.equal(r.allowed, false); assert.match(r.reason, /Chỉ kỹ thuật viên/);
// Token sai
r = (await as(KTV1, `select perform_scan('deadbeef', 'check_in', 1, 1, 1) as r`)).rows[0].r;
assert.equal(r.allowed, false);
console.log("perform_scan ok");

// KTV không ghi trực tiếp vào scan_logs
await assert.rejects(as(KTV1, `insert into scan_logs (action, allowed) values ('check_in', true)`));
// Log bị từ chối có ghi + thông báo cho quản lý
const denied = (await db.query(`select count(*)::int n from scan_logs where not allowed`)).rows[0].n;
assert.ok(denied >= 6, `denied=${denied}`);
const qlNotif = (await as(QL, `select count(*)::int n from notifications`)).rows[0].n;
assert.ok(qlNotif >= 6, `qlNotif=${qlNotif}`);
// KTV chỉ thấy thông báo của mình, có thông báo giao phiếu
const k1n = (await as(KTV1, `select title from notifications`)).rows;
assert.ok(k1n.some((n) => n.title.startsWith("Bạn được giao phiếu")));
// KTV chỉ thấy log của mình
const k1logs = (await as(KTV1, `select distinct technician_id from scan_logs`)).rows;
assert.ok(k1logs.every((x) => x.technician_id === KTV1));
console.log("logs/notifications ok", denied, qlNotif);

// Giao phiếu mới -> thông báo cho KTV
await as(QL, `update tickets set technician_id = $1 where id = '30000000-0000-0000-0000-000000000006'`, [KTV1]);
const st = (await db.query(`select status from tickets where id = '30000000-0000-0000-0000-000000000006'`)).rows[0].status;
assert.equal(st, "assigned");
assert.equal((await as(KTV1, `select count(*)::int n from notifications where link like '%30000000-0000-0000-0000-000000000006'`)).rows[0].n, 1);
console.log("assign notify ok");

// Storage: KTV chỉ upload vào thư mục phiếu mình thấy
await db.exec(`grant all on storage.objects to authenticated; grant usage on schema storage to authenticated; alter table storage.objects enable row level security;`);
await as(KTV1, `insert into storage.objects (bucket_id, name, owner) values ('ticket-files', '30000000-0000-0000-0000-000000000001/a.jpg', $1)`, [KTV1]);
await assert.rejects(as(KTV1, `insert into storage.objects (bucket_id, name, owner) values ('ticket-files', '30000000-0000-0000-0000-000000000003/a.jpg', $1)`, [KTV1]));
console.log("storage ok");
console.log("ALL PASSED");
