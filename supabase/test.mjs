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
// DB đã chạy schema cũ còn hàm quét 5/6 tham số: chạy lại schema vẫn phải được (lỗi "not unique" từng làm build hỏng)
await db.exec(`create function perform_scan(text, scan_action, double precision, double precision, double precision) returns json language sql as 'select null::json';
create function perform_scan_offline(text, scan_action, double precision, double precision, double precision, timestamptz) returns json language sql as 'select null::json';`);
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
assert.equal(p.length, 11);
console.log("profiles ok", p.map((r) => r.role).join(","));

// RLS: KTV1 chỉ thấy phiếu của mình
const t1 = (await as(KTV1, `select technician_id from tickets`)).rows;
assert.ok(t1.length === 2 && t1.every((r) => r.technician_id === KTV1));
const tq = (await as(QL, `select id from tickets`)).rows;
assert.equal(tq.length, 6);
console.log("rls tickets ok", t1.length, tq.length);

// KTV không được sửa tiêu đề, được đổi trạng thái
await assert.rejects(as(KTV1, `update tickets set title = 'x' where id = '30000000-0000-0000-0000-000000000002'`));
await assert.rejects(as(KTV1, `update tickets set status = 'in_progress' where id = '30000000-0000-0000-0000-000000000002'`), /check-in/);
await assert.rejects(as(KTV1, `update tickets set status = 'done' where id = '30000000-0000-0000-0000-000000000002'`), /chữ ký khách/);
// Linh kiện: KTV thêm vào phiếu mình thấy, không thêm vào phiếu người khác
await as(KTV1, `insert into ticket_parts (ticket_id, name, quantity) values ('30000000-0000-0000-0000-000000000002', 'Cáp SpO2', 1)`);
await assert.rejects(as(KTV1, `insert into ticket_parts (ticket_id, name) values ('30000000-0000-0000-0000-000000000003', 'x')`));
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
// Không cần GPS (đã bỏ kiểm vị trí)
r = await scan(KTV1, "20000000-0000-0000-0000-000000000002", "check_in", null, null);
assert.equal(r.allowed, true, JSON.stringify(r));
assert.equal((await db.query(`select status from tickets where id = '30000000-0000-0000-0000-000000000002'`)).rows[0].status, "in_progress");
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

// Các thao tác ghi mà server action thực hiện, theo từng vai trò
const ADMIN = "00000000-0000-0000-0000-0000000000a1", KTV2 = "00000000-0000-0000-0000-0000000000c2";
const rowsOf = async (uid, sql, params) => (await as(uid, sql, params)).rows;

// Thiết bị / khách hàng: quản lý được, KTV bị chặn (RLS lọc mất dòng hoặc báo lỗi)
await as(QL, `insert into customers (name) values ('KH test')`);
const dev = (await as(QL, `insert into devices (code, name) values ('TB-T1', 'Máy test') returning id, qr_token`)).rows[0];
assert.match(dev.qr_token, /^[a-f0-9]{36}$/);
await assert.rejects(as(KTV1, `insert into devices (code, name) values ('TB-T2', 'x')`));
await assert.rejects(as(KTV1, `insert into customers (name) values ('x')`));
assert.equal((await rowsOf(KTV1, `update devices set name = 'hack' where id = $1 returning id`, [dev.id])).length, 0);
assert.equal((await rowsOf(KTV1, `delete from devices where id = $1 returning id`, [dev.id])).length, 0);
await as(QL, `update devices set qr_token = 'abc123abc123abc123' where id = $1`, [dev.id]);
await as(QL, `delete from devices where id = $1`, [dev.id]);
console.log("devices/customers ok");

// Phiếu: quản lý tạo (mã tự sinh, tự chuyển 'assigned'), KTV không xóa được, không thấy phiếu người khác
const nt = (await as(QL, `insert into tickets (title, technician_id) values ('Phiếu test', $1) returning id, code, status, created_by`, [KTV2])).rows[0];
assert.match(nt.code, /^PSC-\d{4}-\d{4}$/); assert.equal(nt.status, "assigned"); assert.equal(nt.created_by, QL);
assert.equal((await rowsOf(KTV1, `delete from tickets where id = $1 returning id`, [nt.id])).length, 0);
assert.equal((await rowsOf(KTV1, `update tickets set status = 'done' where id = $1 returning id`, [nt.id])).length, 0);
await assert.rejects(as(KTV2, `update tickets set status = 'cancelled' where id = $1`, [nt.id]));
await as(KTV2, `update tickets set result_note = 'ok', signature_path = $2, signed_by = 'Khách', signed_at = now() where id = $1`, [nt.id, `${nt.id}/chu-ky.png`]);
// Ảnh: chỉ thêm vào phiếu mình thấy
await as(KTV2, `insert into ticket_photos (ticket_id, path) values ($1, $2)`, [nt.id, `${nt.id}/a.jpg`]);
await assert.rejects(as(KTV1, `insert into ticket_photos (ticket_id, path) values ($1, 'x')`, [nt.id]));
assert.equal((await rowsOf(KTV1, `select id from ticket_photos where ticket_id = $1`, [nt.id])).length, 0);
await as(QL, `delete from tickets where id = $1`, [nt.id]);
console.log("tickets/photos ok");

// Phân quyền quét: quản lý cấp, KTV chỉ thấy quyền của mình, không tự cấp được
await as(QL, `insert into scan_permissions (technician_id, scope, device_id, valid_to) values ($1, 'device', '20000000-0000-0000-0000-000000000006', now() + interval '1 day')`, [KTV3]);
await assert.rejects(as(KTV1, `insert into scan_permissions (technician_id, scope, device_id, valid_to) values ($1, 'device', '20000000-0000-0000-0000-000000000006', now() + interval '1 day')`, [KTV1]));
await assert.rejects(as(QL, `insert into scan_permissions (technician_id, scope, valid_to) values ($1, 'device', now() + interval '1 day')`, [KTV3]));
assert.ok((await rowsOf(KTV3, `select technician_id from scan_permissions`)).every((x) => x.technician_id === KTV3));
// TB-0006 đang thuộc phiếu của KTV1 -> KTV3 quét bị chặn "Quét nhầm máy"
r = await scan(KTV3, "20000000-0000-0000-0000-000000000006", "check_in");
assert.equal(r.allowed, false);
assert.match(r.reason, /kỹ thuật viên khác/);
// Chuyển giao phiếu cho KTV3 -> KTV3 check-in thành công
await as(QL, `update tickets set technician_id = $1 where id = '30000000-0000-0000-0000-000000000006'`, [KTV3]);
r = await scan(KTV3, "20000000-0000-0000-0000-000000000006", "check_in");
assert.equal(r.allowed, true, JSON.stringify(r));
// Thu hồi -> quét bị chặn ngay
await as(QL, `update scan_permissions set valid_to = now() where technician_id = $1 and device_id = '20000000-0000-0000-0000-000000000006'`, [KTV3]);
r = await scan(KTV3, "20000000-0000-0000-0000-000000000006", "check_out");
assert.equal(r.allowed, false);
console.log("permissions ok");

// Hồ sơ: chỉ admin sửa được
assert.equal((await rowsOf(QL, `update profiles set role = 'admin' where id = $1 returning id`, [QL])).length, 0);
assert.equal((await rowsOf(KTV1, `update profiles set role = 'admin' where id = $1 returning id`, [KTV1])).length, 0);
assert.equal((await rowsOf(ADMIN, `update profiles set phone = '0900' where id = $1 returning id`, [KTV1])).length, 1);
// Tài khoản bị khóa mất quyền: KTV1 bị khóa thì không check-in được
await as(ADMIN, `update profiles set active = false where id = $1`, [KTV1]);
r = await scan(KTV1, "20000000-0000-0000-0000-000000000002", "check_out");
assert.equal(r.allowed, false);
await as(ADMIN, `update profiles set active = true where id = $1`, [KTV1]);
console.log("profiles ok");

// Thông báo: chỉ đọc/đánh dấu của mình
const qlN = (await rowsOf(QL, `select id from notifications limit 1`))[0].id;
assert.equal((await rowsOf(KTV1, `update notifications set read_at = now() where id = $1 returning id`, [qlN])).length, 0);
assert.equal((await rowsOf(QL, `update notifications set read_at = now() where id = $1 returning id`, [qlN])).length, 1);
await assert.rejects(as(QL, `insert into notifications (user_id, title) values ($1, 'x')`, [KTV1]));
console.log("notifications ok");

// Đã bỏ GPS: khách có tọa độ nhưng quét ở xa (~8,5 km) vẫn được
await db.exec(`update customers set lat = 10.7553, lng = 106.6669, radius_m = 300 where id = '10000000-0000-0000-0000-000000000001'`);
r = (await as(KTV1, `select perform_scan($1, 'check_out', 10.8231, 106.6297, 10) as r`, [await tok("20000000-0000-0000-0000-000000000002")])).rows[0].r;
assert.equal(r.allowed, true, JSON.stringify(r));
// Đã check-out + có chữ ký khách -> KTV hoàn thành được
await as(KTV1, `update tickets set status = 'done', signature_path = 'x/chu-ky.png' where id = '30000000-0000-0000-0000-000000000002'`);
assert.ok((await db.query(`select completed_at from tickets where id = '30000000-0000-0000-0000-000000000002'`)).rows[0].completed_at);
assert.ok(Math.abs((await db.query(`select distance_m(10.7553, 106.6669, 10.8231, 106.6297) d`)).rows[0].d - 8530) < 200);
// Khách hàng chưa đặt tọa độ: không kiểm khoảng cách (KTV2 quét theo phiếu ở PK Minh Đức, cách xa vẫn được)
r = (await as(KTV2, `select perform_scan($1, 'check_in', 21.02, 105.85, 10) as r`, [await tok("20000000-0000-0000-0000-000000000003")])).rows[0].r;
assert.equal(r.allowed, true, JSON.stringify(r));
console.log("geofence ok");

// Chữ ký điện tử: không ai ký thay được
const T1 = "30000000-0000-0000-0000-000000000001"; // phiếu của KTV1
await as(KTV1, `update tickets set tech_signature_path = $2, tech_signed_at = now() where id = $1`, [T1, `${T1}/k.png`]);
await assert.rejects(as(QL, `update tickets set tech_signature_path = 'x' where id = $1`, [T1]));
await assert.rejects(as(KTV1, `update tickets set company_signature_path = 'x', company_signed_by = $2 where id = $1`, [T1, KTV1]));
await assert.rejects(as(QL, `update tickets set company_signature_path = 'x', company_signed_by = $2 where id = $1`, [T1, ADMIN]));
await as(QL, `update tickets set company_signature_path = $2, company_signed_by = $3, company_signed_name = 'Nguyễn Văn Quản', company_signed_at = now() where id = $1`, [T1, `${T1}/c.png`, QL]);
// Đổi KTV -> chữ ký KTV cũ bị xóa, chữ ký công ty giữ nguyên
await as(QL, `update tickets set technician_id = $2 where id = $1`, [T1, KTV2]);
const sigRow = (await db.query(`select tech_signature_path, company_signature_path from tickets where id = $1`, [T1])).rows[0];
assert.equal(sigRow.tech_signature_path, null); assert.ok(sigRow.company_signature_path);
console.log("signatures ok");

// Tự đăng ký: gửi role=admin trong user metadata vẫn chỉ thành KTV chờ duyệt
const NEW = "00000000-0000-0000-0000-0000000000d1";
await db.query(`insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values ($1, 'moi@gmail.com', '{"full_name":"KTV Mới","phone":"0911","role":"admin"}', '{"provider":"email"}')`, [NEW]);
const np = (await db.query(`select role, active, full_name, phone from profiles where id = $1`, [NEW])).rows[0];
assert.deepEqual(np, { role: "technician", active: false, full_name: "KTV Mới", phone: "0911" });
// Chờ duyệt: chỉ thấy hồ sơ của mình, không thấy khách hàng/thiết bị/hồ sơ khác, không quét được
assert.deepEqual((await rowsOf(NEW, `select id from profiles`)).map((x) => x.id), [NEW]);
assert.equal((await rowsOf(NEW, `select id from customers`)).length, 0);
assert.equal((await rowsOf(NEW, `select id from devices`)).length, 0);
r = (await as(NEW, `select perform_scan($1, 'check_in', 10.7553, 106.6669, 5) as r`, [await tok("20000000-0000-0000-0000-000000000002")])).rows[0].r;
assert.equal(r.allowed, false);
// Admin nhận thông báo; KTV bị khóa không còn thấy phiếu của mình
assert.ok((await rowsOf(ADMIN, `select title from notifications`)).some((x) => x.title === "Tài khoản mới chờ duyệt"));
await as(ADMIN, `update profiles set active = false where id = $1`, [KTV2]);
assert.equal((await rowsOf(KTV2, `select id from tickets`)).length, 0);
await as(ADMIN, `update profiles set active = true where id = $1`, [KTV2]);
// Admin duyệt -> dùng được
await as(ADMIN, `update profiles set active = true where id = $1`, [NEW]);
assert.ok((await rowsOf(NEW, `select id from devices`)).length > 0);
// Tài khoản do admin tạo (role trong app_metadata) kích hoạt ngay, không báo chờ duyệt
await db.query(`insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values ('00000000-0000-0000-0000-0000000000d2', 'ql2@triduc.vn', '{"full_name":"QL 2"}', '{"role":"manager"}')`);
assert.deepEqual((await db.query(`select role, active from profiles where id = '00000000-0000-0000-0000-0000000000d2'`)).rows[0], { role: "manager", active: true });
console.log("signup ok");

// Ngoại tuyến: phát lại hàng đợi như /api/sync (Tạo phiếu → Phân công → Check-in → Sửa → Check-out → Hoàn thành)
const OT = "30000000-0000-0000-0000-0000000000f1", OD = "20000000-0000-0000-0000-0000000000f1", OP = "40000000-0000-0000-0000-0000000000f1";
await as(QL, `insert into devices (id, code, name, customer_id) values ($1, 'TB-OFF1', 'Bơm tiêm điện', '10000000-0000-0000-0000-000000000001')`, [OD]);
await as(QL, `insert into sync_ops (id, kind) values ($1, 'ticket.create')`, [OP]);
await assert.rejects(as(QL, `insert into sync_ops (id, kind) values ($1, 'ticket.create')`, [OP])); // gửi lại -> không áp dụng 2 lần
await as(QL, `insert into tickets (id, title, device_id, customer_id, technician_id) values ($1, 'Phiếu tạo offline', $2, '10000000-0000-0000-0000-000000000001', $3)`, [OT, OD, KTV1]);
const offScan = async (action, minsAgo) => (await as(KTV1, `select perform_scan_offline($1, $2, 10.7553, 106.6669, 5, now() - make_interval(mins => $3)) as r`, [await tok(OD), action, minsAgo])).rows[0].r;
await assert.rejects(as(KTV1, `select perform_scan_offline($1, 'check_in', 10.7553, 106.6669, 5, now() + interval '1 hour')`, [await tok(OD)]), /Thời điểm/);
r = await offScan("check_in", 30);
assert.equal(r.allowed, true, JSON.stringify(r));
assert.equal((await db.query(`select status from tickets where id = $1`, [OT])).rows[0].status, "in_progress");
await as(KTV1, `update tickets set result_note = 'Thay pin' where id = $1`, [OT]);
await as(KTV1, `insert into ticket_parts (ticket_id, name, quantity) values ($1, 'Pin 9V', 1)`, [OT]);
await as(KTV1, `update tickets set signature_path = $1 where id = $2`, [`${OT}/sig.png`, OT]);
await assert.rejects(as(KTV1, `update tickets set status = 'done' where id = $1`, [OT]), /check-out/i);
r = await offScan("check_out", 10);
assert.equal(r.allowed, true, JSON.stringify(r));
await as(KTV1, `update tickets set status = 'done' where id = $1`, [OT]);
const ol = (await db.query(`select count(*)::int n from scan_logs where device_id = $1 and offline and allowed and created_at < now() - interval '5 minutes'`, [OD])).rows[0].n;
assert.equal(ol, 2);
console.log("offline flow ok");

// Bảo trì định kỳ: kế hoạch tới hạn -> 1 phiếu (giao KTV, có thông báo), dời ngày sang kỳ sau; gọi lại không tạo trùng; KTV không gọi được
const PLAN = "50000000-0000-0000-0000-0000000000a1";
await as(QL, `insert into maintenance_plans (id, customer_id, device_id, title, interval_months, next_due, lead_days, technician_id)
  values ($1, '10000000-0000-0000-0000-000000000001', $2, 'Máy thở ICU', 3, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 3, 7, $3)`, [PLAN, OD, KTV1]);
assert.equal((await as(QL, `select generate_maintenance_tickets() as n`)).rows[0].n, 1);
const mt = (await db.query(`select status, technician_id, title from tickets where maintenance_plan_id = $1`, [PLAN])).rows;
assert.equal(mt.length, 1); assert.equal(mt[0].status, "assigned"); assert.match(mt[0].title, /Bảo trì định kỳ/);
assert.ok((await rowsOf(KTV1, `select title from notifications`)).some((x) => x.title.startsWith("Bạn được giao phiếu")));
const due = (await db.query(`select next_due - (now() at time zone 'Asia/Ho_Chi_Minh')::date as d from maintenance_plans where id = $1`, [PLAN])).rows[0].d;
assert.ok(due > 80, `next_due phải sang kỳ sau, còn ${due} ngày`);
assert.equal((await as(QL, `select generate_maintenance_tickets() as n`)).rows[0].n, 0);
await assert.rejects(as(KTV1, `select generate_maintenance_tickets()`), /quyền/);
console.log("maintenance ok");

// Sản phẩm: 25 máy có sẵn; KTV chỉ xem, quản lý thêm được
assert.equal((await rowsOf(KTV1, `select id from products`)).length, 25);
await assert.rejects(as(KTV1, `insert into products (name) values ('x')`));
await as(QL, `insert into products (name, category) values ('Máy thử', 'khac')`);
// Kiểm thử phân quyền & bảo mật nâng cao: KTV A vs KTV B cách ly tuyệt đối
const T_KTV1 = "30000000-0000-0000-0000-000000000002"; // Phiếu của KTV1
const T_KTV2 = "30000000-0000-0000-0000-000000000003"; // Phiếu của KTV2

// 1. KTV1 không đọc được phiếu của KTV2
assert.equal((await rowsOf(KTV1, `select id from tickets where id = $1`, [T_KTV2])).length, 0);
// 2. KTV2 không đọc được phiếu của KTV1
assert.equal((await rowsOf(KTV2, `select id from tickets where id = $1`, [T_KTV1])).length, 0);
// 3. KTV1 không sửa được phiếu của KTV2 (RLS lọc 0 dòng)
assert.equal((await rowsOf(KTV1, `update tickets set result_note = 'hack' where id = $1 returning id`, [T_KTV2])).length, 0);
// 4. KTV2 không sửa được phiếu của KTV1
assert.equal((await rowsOf(KTV2, `update tickets set result_note = 'hack' where id = $1 returning id`, [T_KTV1])).length, 0);
// 5. KTV1 không thêm được linh kiện vào phiếu KTV2
await assert.rejects(as(KTV1, `insert into ticket_parts (ticket_id, name, quantity) values ($1, 'Linh kiện lậu', 1)`, [T_KTV2]));
// 6. KTV1 không thêm được ảnh vào phiếu KTV2
await assert.rejects(as(KTV1, `insert into ticket_photos (ticket_id, path) values ($1, '30000000-0000-0000-0000-000000000003/bad.jpg')`, [T_KTV2]));
// 7. KTV1 không ký thay KTV2 trên phiếu KTV2 (RLS lọc 0 dòng)
assert.equal((await rowsOf(KTV1, `update tickets set tech_signature_path = 'x', tech_signed_at = now() where id = $1 returning id`, [T_KTV2])).length, 0);
// 8. Admin và Quản lý xem được toàn bộ phiếu của cả 2 KTV
assert.equal((await rowsOf(ADMIN, `select id from tickets where id in ($1, $2)`, [T_KTV1, T_KTV2])).length, 2);
assert.equal((await rowsOf(QL, `select id from tickets where id in ($1, $2)`, [T_KTV1, T_KTV2])).length, 2);
console.log("ktv isolation ok");

// Kiểm thử Quét QR nâng cao: Quét nhầm máy khác phiếu
// Quét kèm p_ticket_id: thiết bị không khớp phiếu
r = (await as(KTV1, `select perform_scan($1, 'check_in', 10.7553, 106.6669, 5, $2) as r`, [await tok("20000000-0000-0000-0000-000000000002"), T_KTV1])).rows[0].r;
assert.equal(r.allowed, false);
assert.match(r.reason, /Quét nhầm máy/);

// Quét kèm p_ticket_id: phiếu thuộc KTV khác
r = (await as(KTV1, `select perform_scan($1, 'check_in', 10.7553, 106.6669, 5, $2) as r`, [await tok("20000000-0000-0000-0000-000000000003"), T_KTV2])).rows[0].r;
assert.equal(r.allowed, false);

// Quét không kèm p_ticket_id: KTV1 quét máy TB-0003 (thuộc phiếu KTV2)
r = (await as(KTV1, `select perform_scan($1, 'check_in', 10.7553, 106.6669, 5) as r`, [await tok("20000000-0000-0000-0000-000000000003")])).rows[0].r;
assert.equal(r.allowed, false);

console.log("qr wrong machine ok");

// ===== Kinh doanh: vai trò, RLS, báo giá =====
const TKD = "00000000-0000-0000-0000-0000000000e1", KD1 = "00000000-0000-0000-0000-0000000000e2", KD2 = "00000000-0000-0000-0000-0000000000e3";
const ADM = "00000000-0000-0000-0000-0000000000a1";
const PS_SC = "50000000-0000-0000-0000-000000000001", PS_LAMP = "50000000-0000-0000-0000-000000000003";
// Admin cho NVKD chiết khấu tối đa 10% (mặc định 0%)
await db.query(`insert into app_settings (key, value) values ('quote.max_discount_sales', '10')`);
// NVKD tạo khách hàng (mã KH tự sinh); KTV không thêm khách hàng, không thấy danh mục/báo giá
const cus = (await as(KD1, `insert into customers (name, kind, tax_code) values ('Phòng khám An Bình', 'phong_kham', '0312345678') returning id, code`)).rows[0];
assert.match(cus.code, /^KH-\d{4}$/);
await assert.rejects(as(KTV1, `insert into customers (name) values ('x')`));
assert.equal((await rowsOf(KTV1, `select id from product_services`)).length, 0);
// NVKD không sửa được giá danh mục (RLS lọc 0 dòng)
assert.equal((await rowsOf(KD1, `update product_services set price = 1 where id = $1 returning id`, [PS_SC])).length, 0);
// Báo giá: mã tự sinh, không nhận trạng thái/tổng tiền từ client
const q1 = (await as(KD1, `insert into quotations (customer_id, subject, status, total, owner_id) values ($1, 'Sửa máy sinh hóa', 'approved', 999, $2) returning id, code, status, total`, [cus.id, KD1])).rows[0];
assert.match(q1.code, /^BG-\d{4}-\d{4}$/);
assert.equal(q1.status, "draft");
assert.equal(Number(q1.total), 0);
const q2 = (await as(KD1, `insert into quotations (customer_id, subject, owner_id) values ($1, 'Báo giá 2', $2) returning code`, [cus.id, KD1])).rows[0];
assert.notEqual(q1.code, q2.code);
// NVKD không nhập mặt hàng ngoài danh mục; giá/thuế lấy theo danh mục dù gửi giá khác
await assert.rejects(as(KD1, `insert into quotation_items (quotation_id, name, quantity, unit_price) values ($1, 'Tự do', 1, 100)`, [q1.id]), /ngoài danh mục/);
await as(KD1, `insert into quotation_items (quotation_id, position, product_service_id, name, quantity, unit_price, discount_pct, vat_rate) values ($1, 1, $2, '', 2, 1, 10, 0)`, [q1.id, PS_SC]);
// 2 × 1.500.000 = 3.000.000; CK 10% = 300.000; VAT 8% trên 2.700.000 = 216.000; tổng 2.916.000
let qt = (await as(KD1, `select subtotal, discount_total, tax_total, total from quotations where id = $1`, [q1.id])).rows[0];
assert.deepEqual([qt.subtotal, qt.discount_total, qt.tax_total, qt.total].map(Number), [3000000, 300000, 216000, 2916000]);
// Trưởng bộ phận nhập dòng tự do, không chịu thuế (vat null), đơn giá lẻ làm tròn tới đồng
await as(TKD, `insert into quotation_items (quotation_id, position, name, unit, quantity, unit_price, vat_rate) values ($1, 2, 'Phí vận chuyển', 'Chuyến', 1, 333333.4, null)`, [q1.id]);
qt = (await as(KD1, `select total from quotations where id = $1`, [q1.id])).rows[0];
assert.equal(Number(qt.total), 2916000 + 333333);
// Sửa tổng tiền trực tiếp bị bỏ qua (tính lại từ dòng), đổi trạng thái trực tiếp bị chặn
await as(KD1, `update quotations set total = 1 where id = $1`, [q1.id]);
assert.equal(Number((await as(KD1, `select total from quotations where id = $1`, [q1.id])).rows[0].total), 3249333);
await assert.rejects(as(KD1, `update quotations set status = 'approved' where id = $1`, [q1.id]), /Gửi duyệt/);
// NVKD khác không thấy, KTV không thấy, trưởng bộ phận thấy
assert.equal((await rowsOf(KD2, `select id from quotations where id = $1`, [q1.id])).length, 0);
assert.equal((await rowsOf(KTV1, `select id from quotations`)).length, 0);
assert.equal((await rowsOf(TKD, `select id from quotations where id = $1`, [q1.id])).length, 1);
await assert.rejects(as(KD2, `select quotation_action($1, 'submit')`, [q1.id]));
await assert.rejects(as(KTV1, `select quotation_action($1, 'submit')`, [q1.id]), /quyền/);
// Quy trình: gửi duyệt -> khóa sửa -> NVKD không tự duyệt -> từ chối cần lý do -> duyệt -> gửi khách -> chấp nhận
await assert.rejects(as(KD1, `select quotation_action($1, 'send')`, [q1.id]), /trạng thái/);
await as(KD1, `select quotation_action($1, 'submit')`, [q1.id]);
await assert.rejects(as(KD1, `update quotations set subject = 'x' where id = $1`, [q1.id]), /phiên bản mới/);
await assert.rejects(as(KD1, `insert into quotation_items (quotation_id, product_service_id, name, quantity, unit_price) values ($1, $2, '', 1, 0)`, [q1.id, PS_LAMP]));
await assert.rejects(as(KD1, `select quotation_action($1, 'approve')`, [q1.id]), /trưởng bộ phận/);
await assert.rejects(as(TKD, `select quotation_action($1, 'reject', '  ')`, [q1.id]), /lý do/);
assert.ok((await db.query(`select 1 from notifications where user_id = $1 and link = $2`, [TKD, `/bao-gia/${q1.id}`])).rows.length);
await as(TKD, `select quotation_action($1, 'approve')`, [q1.id]);
const qs = (await db.query(`select status, approved_by from quotations where id = $1`, [q1.id])).rows[0];
assert.deepEqual([qs.status, qs.approved_by], ["approved", TKD]);
await as(KD1, `select quotation_action($1, 'send')`, [q1.id]);
await as(KD1, `select quotation_action($1, 'accept')`, [q1.id]);
// Liên kết: báo giá được chấp nhận → hóa đơn phải thu (công nợ khách)
assert.equal((await db.query(`select count(*)::int n from invoices i join quotations q on q.id = i.quotation_id where q.id = $1 and i.kind = 'thu' and i.amount = q.total and i.customer_id = q.customer_id`, [q1.id])).rows[0].n, 1);
assert.deepEqual((await db.query(`select action from quotation_approval_history where quotation_id = $1`, [q1.id])).rows.map((r) => r.action).sort(), ["accept", "approve", "create", "send", "submit"]);
// Trưởng bộ phận không tự duyệt báo giá mình lập; admin thì được
const q3 = (await as(TKD, `insert into quotations (customer_id, subject, owner_id) values ($1, 'Của trưởng KD', $2) returning id`, [cus.id, TKD])).rows[0];
await as(TKD, `insert into quotation_items (quotation_id, name, quantity, unit_price, vat_rate) values ($1, 'Dịch vụ', 1, 1000, 10)`, [q3.id]);
await as(TKD, `select quotation_action($1, 'submit')`, [q3.id]);
await assert.rejects(as(TKD, `select quotation_action($1, 'approve')`, [q3.id]), /tự duyệt/);
await as(ADM, `select quotation_action($1, 'approve')`, [q3.id]);
// Phiên bản mới: mã gốc -V2, chép đủ dòng và tổng tiền; nhân bản: mã mới
const v2 = (await as(KD1, `select quotation_copy($1, true) as id`, [q1.id])).rows[0].id;
const v2r = (await db.query(`select code, version, status, total from quotations where id = $1`, [v2])).rows[0];
assert.equal(v2r.code, `${q1.code}-V2`);
assert.deepEqual([v2r.version, v2r.status, Number(v2r.total)], [2, "draft", 3249333]);
const cl = (await as(KD1, `select quotation_copy($1, false) as id`, [q1.id])).rows[0].id;
assert.match((await db.query(`select code from quotations where id = $1`, [cl])).rows[0].code, /^BG-\d{4}-\d{4}$/);
// Nhật ký thay đổi: có ghi, chỉ trưởng bộ phận/admin đọc
assert.ok((await rowsOf(TKD, `select id from audit_logs where table_name = 'quotations' and row_id = $1`, [q1.id])).length > 0);
assert.equal((await rowsOf(KD1, `select id from audit_logs`)).length, 0);
// Cơ hội: NVKD chỉ thấy của mình, không tạo cơ hội gán cho người khác
const opp = (await as(KD1, `insert into sales_opportunities (name, customer_id, expected_value) values ('Mua máy nước tiểu', $1, 45000000) returning id`, [cus.id])).rows[0];
assert.equal((await rowsOf(KD2, `select id from sales_opportunities where id = $1`, [opp.id])).length, 0);
await assert.rejects(as(KD2, `insert into sales_opportunities (name, customer_id, owner_id) values ('x', $1, $2)`, [cus.id, KD1]));
// Cấu hình công ty: đọc được company.*, không đọc push_secret; chỉ admin ghi
await db.query(`insert into app_settings (key, value) values ('push_secret', 's'), ('company.bank', 'VCB') on conflict (key) do nothing`);
const visible = (await rowsOf(KD1, `select key from app_settings order by key`)).map((r) => r.key);
assert.ok(visible.includes("company.bank") && visible.every((k) => /^(company|quote)\./.test(k)), visible.join(","));
await assert.rejects(as(KD1, `insert into app_settings (key, value) values ('company.x', 'y')`));
await as(ADM, `insert into app_settings (key, value) values ('company.x', 'y')`);
// quotation_save: tạo + thay dòng trong 1 giao dịch; dòng lỗi thì không lưu gì; báo giá đã gửi duyệt không lưu được
const saveItems = JSON.stringify([{ product_service_id: PS_SC, quantity: 1, discount_pct: 0 }, { product_service_id: PS_LAMP, quantity: 3, discount_pct: 5 }]);
const qs1 = (await as(KD1, `select quotation_save(null, $1, $2) as id`, [JSON.stringify({ customer_id: cus.id, subject: "Thay đèn", price_terms: "Đã gồm VAT" }), saveItems])).rows[0].id;
// 1.500.000 + 8% = 1.620.000; 3 × 850.000 = 2.550.000, CK 5% = 127.500 -> 2.422.500, +10% = 242.250 -> 2.664.750; tổng 4.284.750
assert.equal(Number((await db.query(`select total from quotations where id = $1`, [qs1])).rows[0].total), 4284750);
await assert.rejects(as(KD1, `select quotation_save($1, $2, $3)`, [qs1, JSON.stringify({ customer_id: cus.id, subject: "Sửa" }), JSON.stringify([{ product_service_id: PS_SC, quantity: 0 }])]), /số lượng/);
assert.equal((await db.query(`select count(*)::int as n from quotation_items where quotation_id = $1`, [qs1])).rows[0].n, 2);
assert.equal((await db.query(`select subject from quotations where id = $1`, [qs1])).rows[0].subject, "Thay đèn");
await assert.rejects(as(KD2, `select quotation_save($1, $2, '[]')`, [qs1, JSON.stringify({ customer_id: cus.id, subject: "x" })]));
await assert.rejects(as(KD1, `select quotation_save($1, $2, '[]')`, [q1.id, JSON.stringify({ customer_id: cus.id, subject: "x" })]), /phiên bản mới/);
assert.ok((await rowsOf(KD1, `select * from customer_tickets('10000000-0000-0000-0000-000000000001')`)).length >= 2);
assert.equal((await rowsOf(KTV1, `select * from customer_tickets('10000000-0000-0000-0000-000000000001')`)).length, 0);
// Rà soát bảo mật kinh doanh: các lỗ đã vá
const PS_H100 = "50000000-0000-0000-0000-000000000005";
const qsec = (await as(KD1, `insert into quotations (customer_id, subject, owner_id) values ($1, 'Kiểm tra bảo mật', $2) returning id`, [cus.id, KD1])).rows[0].id;
// 1. NVKD không đổi tên/mã/ĐVT mặt hàng danh mục (bán máy với giá dịch vụ)
const renamed = (await as(KD1, `insert into quotation_items (quotation_id, product_service_id, name, code, unit, quantity, unit_price) values ($1, $2, 'Máy xét nghiệm nước tiểu DIRUI H-100', 'TB-H100', 'Bộ', 1, 0) returning name, code, unit, unit_price`, [qsec, PS_SC])).rows[0];
assert.deepEqual([renamed.name, renamed.code, renamed.unit, Number(renamed.unit_price)], ["Công sửa chữa thiết bị", "DV-SC", "Lần", 1500000]);
// 2. NVKD không chiết khấu quá mức cấu hình (mặc định 0%); trưởng bộ phận thì được; nâng mức thì NVKD được tới mức đó
await assert.rejects(as(KD1, `insert into quotation_items (quotation_id, product_service_id, name, quantity, unit_price, discount_pct) values ($1, $2, '', 1, 0, 100)`, [qsec, PS_H100]), /Chiết khấu vượt mức/);
await as(ADM, `insert into app_settings (key, value) values ('quote.max_discount_sales', '5') on conflict (key) do update set value = excluded.value`);
await as(KD1, `insert into quotation_items (quotation_id, product_service_id, name, quantity, unit_price, discount_pct) values ($1, $2, '', 1, 0, 5)`, [qsec, PS_H100]);
await assert.rejects(as(KD1, `insert into quotation_items (quotation_id, product_service_id, name, quantity, unit_price, discount_pct) values ($1, $2, '', 1, 0, 6)`, [qsec, PS_H100]), /Chiết khấu vượt mức/);
await as(TKD, `insert into quotation_items (quotation_id, product_service_id, name, quantity, unit_price, discount_pct) values ($1, $2, '', 1, 0, 30)`, [qsec, PS_H100]);
// 3. NVKD không đổi vùng check-in của khách hàng (tọa độ/bán kính), vẫn sửa được thông tin khác
const before = (await db.query(`select radius_m, lat from customers where id = '10000000-0000-0000-0000-000000000003'`)).rows[0];
await as(KD1, `update customers set radius_m = 99999, lat = 1, phone = '0909 000 111' where id = '10000000-0000-0000-0000-000000000003'`);
const after = (await db.query(`select radius_m, lat, phone from customers where id = '10000000-0000-0000-0000-000000000003'`)).rows[0];
assert.deepEqual([after.radius_m, after.lat, after.phone], [before.radius_m, before.lat, "0909 000 111"]);
// 4. Không gắn báo giá vào cơ hội của người khác
const opp2 = (await as(KD2, `insert into sales_opportunities (name, customer_id) values ('Của KD2', $1) returning id`, [cus.id])).rows[0].id;
await assert.rejects(as(KD1, `update quotations set opportunity_id = $1 where id = $2`, [opp2, qsec]));
// 5. Trưởng bộ phận KD không xóa khách hàng (kéo theo dữ liệu kỹ thuật); admin thì được
assert.equal((await rowsOf(TKD, `delete from customers where id = $1 returning id`, [cus.id])).length, 0);
// 6. Không gắn phiếu sửa chữa không thuộc khách hàng của báo giá
await assert.rejects(as(KD1, `update quotations set ticket_id = '30000000-0000-0000-0000-000000000001' where id = $1`, [qsec]));
const qcus1 = (await as(KD1, `insert into quotations (customer_id, subject, owner_id, ticket_id) values ('10000000-0000-0000-0000-000000000001', 'Theo phiếu', $1, '30000000-0000-0000-0000-000000000001') returning id`, [KD1])).rows[0].id;
assert.ok(qcus1);
console.log("sales security ok");
console.log("sales ok");

// 7. Đi viện (sales_visits, sales_visit_needs)
const vNeeds = JSON.stringify([
  { kind: "mua_moi", description: "Máy xét nghiệm nước tiểu", quantity: 1, priority: "cao" },
  { kind: "sua_chua", description: "Sửa đầu dò siêu âm", quantity: 1, priority: "khan_cap" }
]);
const v1 = (await as(KD1, `select visit_save(null, $1, $2) as id`, [JSON.stringify({ customer_id: cus.id, summary: "Gặp bác sĩ trưởng khoa", next_date: "2026-11-05", next_step: "Gửi báo giá" }), vNeeds])).rows[0].id;
assert.ok(v1);

// NVKD khác không thấy, KTV không thấy
assert.equal((await rowsOf(KD2, `select id from sales_visits where id = $1`, [v1])).length, 0);
assert.equal((await rowsOf(KTV1, `select id from sales_visits where id = $1`, [v1])).length, 0);
// Trưởng bộ phận thấy
assert.equal((await rowsOf(TKD, `select id from sales_visits where id = $1`, [v1])).length, 1);

// Lấy id 2 nhu cầu vừa tạo
const needs = await rowsOf(KD1, `select id, kind from sales_visit_needs where visit_id = $1 order by kind`, [v1]);
assert.equal(needs.length, 2);
const needOpp = needs.find(n => n.kind === "mua_moi");
const needRepair = needs.find(n => n.kind === "sua_chua");

// Hàm chuyển thành cơ hội
const oppId = (await as(KD1, `select visit_to_opportunity($1) as id`, [needOpp.id])).rows[0].id;
assert.ok(oppId);
const oppCheck = (await as(KD1, `select name, customer_id, need from sales_opportunities where id = $1`, [oppId])).rows[0];
assert.equal(oppCheck.need, "mua_sam");

// Hàm yêu cầu sửa chữa
const ticketId = (await as(KD1, `select visit_request_repair($1) as id`, [needRepair.id])).rows[0].id;
assert.ok(ticketId);
const ticketCheck = (await as(ADM, `select title, priority, status from tickets where id = $1`, [ticketId])).rows[0];
assert.equal(ticketCheck.priority, "urgent");
assert.equal(ticketCheck.status, "new");
// Quản lý kỹ thuật nhận thông báo
assert.ok((await rowsOf(QL, `select id from notifications where link = $1`, ['/phieu/' + ticketId])).length > 0);

// Chuyển hoàn tất
await as(KD1, `update sales_visits set status = 'hoan_tat' where id = $1`, [v1]);
// Đã hoàn tất: NVKD không sửa được nữa; Trưởng bộ phận thì sửa được
await assert.rejects(as(KD1, `update sales_visits set summary = 'Sửa lại' where id = $1`, [v1]), /hoàn tất/);
await as(TKD, `update sales_visits set summary = 'Trưởng bộ phận duyệt' where id = $1`, [v1]);
console.log("visits ok");


// Kho: thủ kho lập phiếu, xuất quá tồn bị chặn, KTV/NVKD không thấy kho
const KHO = "00000000-0000-0000-0000-0000000000f1", KDV = "00000000-0000-0000-0000-0000000000e2";
const LAMP = "50000000-0000-0000-0000-000000000003";
const qty = async () => Number((await db.query(`select stock_qty($1) q`, [LAMP])).rows[0].q);
const mk = async (uid, doc) => { const id = (await as(uid, `select stock_doc_create($1) id`, [JSON.stringify(doc)])).rows[0].id; return { rows: (await db.query(`select * from stock_docs where id = $1`, [id])).rows }; };
assert.equal(await qty(), 4);
const pn = (await mk(KHO, { kind: "in", supplier_id: "80000000-0000-0000-0000-000000000001", items: [{ item_id: LAMP, quantity: 6, unit_price: 720000 }] })).rows[0];
assert.match(pn.code, /^PN-\d{4}-\d{4}$/);
assert.equal(Number(pn.total), 4320000);
// Liên kết: phiếu nhập mua hàng → hóa đơn phải trả; số HĐ ghi ở kế toán quay về phiếu kho
const pnInv = (await db.query(`select id, kind, amount from invoices where stock_doc_id = $1`, [pn.id])).rows[0];
assert.deepEqual([pnInv.kind, Number(pnInv.amount)], ["tra", 4320000]);
await db.query(`update invoices set invoice_no = 'HD-NCC-01' where id = $1`, [pnInv.id]);
assert.equal((await db.query(`select invoice_no from stock_docs where id = $1`, [pn.id])).rows[0].invoice_no, "HD-NCC-01");
assert.equal(await qty(), 10);
await assert.rejects(mk(KHO, { kind: "out", items: [{ item_id: LAMP, quantity: 11 }] }), /Không đủ tồn kho/);
await assert.rejects(mk(KHO, { kind: "in", items: [{ item_id: LAMP, quantity: 1 }] }), /nhà cung cấp/);
await assert.rejects(mk(KHO, { kind: "out", items: [{ item_id: "50000000-0000-0000-0000-000000000001", quantity: 1 }] }), /dịch vụ/);
const px = (await mk(QL, { kind: "out", customer_id: "10000000-0000-0000-0000-000000000001", items: [{ item_id: LAMP, quantity: 7, unit_price: 700000 }] })).rows[0];
assert.equal(await qty(), 3);
// Liên kết: phiếu xuất cho khách → phiếu gửi hàng có sẵn địa chỉ; xóa phiếu xuất thì phiếu gửi chưa gửi cũng xóa
assert.equal((await db.query(`select count(*)::int n from shipments where stock_doc_id = $1 and customer_id is not null`, [px.id])).rows[0].n, 1);
await assert.rejects(as(KHO, `select stock_doc_delete($1)`, [pn.id]), /âm/); // xóa phiếu nhập làm tồn âm
await assert.rejects(as(QL, `select stock_doc_delete($1)`, [px.id]), /thủ kho/);
await as(KHO, `select stock_doc_delete($1)`, [px.id]);
assert.equal((await db.query(`select count(*)::int n from shipments where stock_doc_id = $1`, [px.id])).rows[0].n, 0);
assert.equal(await qty(), 10);
await assert.rejects(mk(KTV1, { kind: "out", items: [{ item_id: LAMP, quantity: 1 }] }), /quyền/);
assert.equal((await as(KTV1, `select id from stock_docs`)).rows.length, 0);
assert.equal((await as(KDV, `select id from suppliers`)).rows.length, 0);
await assert.rejects(as(KHO, `insert into stock_docs (code, kind) values ('X', 'out')`));
const rep = (await as(KHO, `select * from stock_report((now() at time zone 'Asia/Ho_Chi_Minh')::date - 30, (now() at time zone 'Asia/Ho_Chi_Minh')::date) where item_id = $1`, [LAMP])).rows[0];
assert.equal(Number(rep.closing), 10);
assert.equal(Number(rep.opening), 8);
await as(KHO, `update product_services set min_stock = 4 where id = $1`, [LAMP]);
assert.ok((await as(KHO, `select * from stock_monthly(current_date - 365)`)).rows.length >= 1);
console.log("warehouse ok");

// K2.1: kho, lô + HSD (FEFO), serial
const GLU = "50000000-0000-0000-0000-000000000009", BA88 = "50000000-0000-0000-0000-000000000011";
const KSH = "a0000000-0000-0000-0000-000000000003", KMM = "a0000000-0000-0000-0000-000000000002";
const lots = async (item) => (await as(KHO, `select lot_no, serial, qty::float8 q from stock_lots where item_id = $1 and qty <> 0 order by lot_no, serial`, [item])).rows;
assert.equal((await as(KHO, `select id from warehouses`)).rows.length, 4);
assert.equal((await as(KTV1, `select id from warehouses`)).rows.length, 0);
assert.equal((await as(KTV1, `select * from stock_lots`)).rows.length, 0);
assert.deepEqual((await lots(GLU)).map((r) => [r.lot_no, r.q]), [["GLU2312", 2], ["GLU2401", 4], ["GLU2409", 10]]);
await assert.rejects(mk(KHO, { kind: "in", supplier_id: "80000000-0000-0000-0000-000000000002", items: [{ item_id: GLU, quantity: 1 }] }), /số lô/);
// Xuất không chọn lô: lấy lô còn hạn hết hạn sớm nhất trước, bỏ qua lô đã hết hạn
const fefo = (await mk(KHO, { kind: "out", warehouse_id: KSH, items: [{ item_id: GLU, quantity: 6, unit_price: 650000 }] })).rows[0];
assert.deepEqual((await lots(GLU)).map((r) => [r.lot_no, r.q]), [["GLU2312", 2], ["GLU2409", 8]]);
assert.equal(Number(fefo.total), 3900000);
await assert.rejects(mk(KHO, { kind: "out", warehouse_id: KSH, items: [{ item_id: GLU, quantity: 9 }] }), /Không đủ tồn kho/); // 8 còn hạn, lô hết hạn không tự lấy
await assert.rejects(mk(KHO, { kind: "out", warehouse_id: KSH, items: [{ item_id: GLU, quantity: 3, lot_no: "GLU2312" }] }), /Không đủ tồn kho/);
await mk(KHO, { kind: "out", warehouse_id: KSH, items: [{ item_id: GLU, quantity: 2, lot_no: "GLU2312" }] }); // xuất hủy lô hết hạn: chọn đích danh
await assert.rejects(mk(KHO, { kind: "out", warehouse_id: KMM, items: [{ item_id: GLU, quantity: 1 }] }), /Không đủ tồn kho/); // kho khác không có
await as(KHO, `select stock_doc_delete($1)`, [fefo.id]);
assert.deepEqual((await lots(GLU)).map((r) => [r.lot_no, r.q]), [["GLU2401", 4], ["GLU2409", 10]]);
// Serial: mỗi dòng 1 chiếc, không nhập trùng serial còn trong kho, xuất đúng serial
await assert.rejects(mk(KHO, { kind: "in", supplier_id: "80000000-0000-0000-0000-000000000001", items: [{ item_id: BA88, quantity: 1, serial: "BA88-0001" }] }), /đang còn trong kho/);
await assert.rejects(mk(KHO, { kind: "out", items: [{ item_id: BA88, quantity: 1 }] }), /serial/);
await assert.rejects(mk(KHO, { kind: "out", items: [{ item_id: BA88, quantity: 2, serial: "BA88-0001" }] }), /mỗi dòng 1 chiếc/);
await mk(KHO, { kind: "out", items: [{ item_id: BA88, quantity: 1, serial: "BA88-0001" }] }); // kho mặc định của mặt hàng (máy móc)
await assert.rejects(mk(KHO, { kind: "out", items: [{ item_id: BA88, quantity: 1, serial: "BA88-0001" }] }), /Không đủ tồn kho/);
assert.deepEqual((await lots(BA88)).map((r) => r.serial), ["BA88-0002"]);
assert.equal(Number((await db.query(`select stock_qty($1) q`, [BA88])).rows[0].q), 1);
console.log("lots ok");

// TRÍ ĐỨC ONE: phân quyền phân hệ, công nợ, đề nghị cần duyệt, giao hàng
{
  const KHO1 = "00000000-0000-0000-0000-0000000000f1";
  const lv = async (uid) => (await as(uid, `select my_module_levels() m`)).rows[0].m;
  assert.equal((await lv(ADMIN)).ke_toan, 3);
  assert.equal((await lv(KTV1)).ke_toan, 0);
  assert.equal((await lv(KD1)).cong_no, 0); // mỗi bộ phận chỉ nghiệp vụ của mình
  assert.deepEqual((await db.query(`select module_default('accountant', 'ke_toan') a, module_default('accountant', 'kho') b, module_default('import_export', 'xnk') c, module_default('import_export', 'ke_toan') d, module_default('warehouse', 'xnk') e`)).rows[0], { a: 3, b: 0, c: 3, d: 0, e: 0 });
  await assert.rejects(as(KTV1, `insert into invoices (kind, customer_id, amount) select 'thu', id, 1 from customers limit 1`));
  assert.equal((await as(KTV1, `select id from invoices`)).rows.length, 0);
  // admin cấp kế toán cho KTV1 -> nhập được, không xóa được (mức 2)
  await as(ADMIN, `insert into user_perms (user_id, module, level) values ($1, 'ke_toan', 2)`, [KTV1]);
  await assert.rejects(as(KTV1, `insert into user_perms (user_id, module, level) values ($1, 'kho', 3)`, [KTV1]));
  const cus = (await db.query(`select id from customers order by code limit 1`)).rows[0].id;
  await as(ADMIN, `select set_opening_debt($1, 1000000)`, [cus]);
  const inv = (await as(KTV1, `insert into invoices (kind, customer_id, amount, issue_date) values ('thu', $1, 500000, current_date) returning id, code`, [cus])).rows[0];
  assert.match(inv.code, /^HD-\d{4}-\d{4}$/);
  const v = (await as(KTV1, `insert into cash_vouchers (kind, invoice_id, amount) values ('thu', $1, 200000) returning code, customer_id`, [inv.id])).rows[0];
  assert.match(v.code, /^PT-/);
  assert.equal(v.customer_id, cus);
  assert.equal(Number((await as(KTV1, `select remaining from invoice_balances where id = $1`, [inv.id])).rows[0].remaining), 300000);
  const ds = (await as(ADMIN, `select * from debt_summary(current_date - 1, current_date) where customer_id = $1`, [cus])).rows[0];
  assert.deepEqual([ds.opening, ds.increase, ds.paid, ds.closing].map(Number), [1000000, 500000, 200000, 1300000]);
  assert.equal((await as(ADMIN, `select * from debt_lines($1, current_date - 1, current_date)`, [cus])).rows.length, 2);
  await assert.rejects(as(KHO1, `select * from debt_summary(current_date, current_date)`), /quyền/);
  assert.equal((await as(KTV1, `delete from invoices where id = $1 returning id`, [inv.id])).rows.length, 0);
  assert.equal(await as(ADMIN, `select debt_import($1::jsonb, true, current_date)`, [JSON.stringify([{ code: "KH-9001", name: "BV Excel", opening: "250000", increase: "100000", paid: "" }])]).then((r) => r.rows[0].debt_import), 1);
  assert.equal(Number((await as(ADMIN, `select closing from debt_summary(current_date, current_date) where code = 'KH-9001'`)).rows[0].closing), 350000);
  await assert.rejects(as(ADMIN, `select debt_import($1::jsonb, false, current_date)`, [JSON.stringify([{ code: "KH-9001", name: "x" }])]), /đã có/);
  // Đề nghị chuyển khoản: mức 2 tạo chờ duyệt, không tự duyệt; admin lập thì tự duyệt
  const pr = (await as(KTV1, `insert into payment_requests (amount, beneficiary, status) values (1000, 'NCC A', 'approved') returning id, status`)).rows[0];
  assert.equal(pr.status, "pending");
  await assert.rejects(as(KTV1, `update payment_requests set status = 'approved' where id = $1`, [pr.id]), /quyền duyệt/);
  await as(ADMIN, `update payment_requests set status = 'approved' where id = $1`, [pr.id]);
  await assert.rejects(as(KTV1, `update payment_requests set amount = 5 where id = $1`, [pr.id]), /đã duyệt/);
  assert.equal((await as(ADMIN, `insert into payment_requests (amount, beneficiary) values (1, 'x') returning status`)).rows[0].status, "approved");
  // Đề nghị kỹ thuật: KTV tạo, quản lý duyệt
  const tr = (await as(KTV2, `insert into tech_requests (kind, content) values ('xuat_lk', 'Cần bóng đèn') returning id, status`)).rows[0];
  assert.equal(tr.status, "pending");
  await as(QL, `update tech_requests set status = 'approved' where id = $1`, [tr.id]);
  assert.equal((await as(KD1, `select id from tech_requests`)).rows.length, 0);
  // Giao hàng: thủ kho tạo từ phiếu xuất; KD chỉ xem
  const n = (await as(KHO1, `select shipments_from_stock() n`)).rows[0].n; // phiếu xuất mới đã tự sinh phiếu gửi
  assert.equal((await as(KHO1, `select shipments_from_stock() n`)).rows[0].n, 0);
  assert.ok((await as(ADMIN, `select id from shipments`)).rows.length >= n);
  assert.equal((await as(KD1, `select id from shipments`)).rows.length, 0);
  await assert.rejects(as(KD1, `insert into carriers (name) values ('x')`));
  // Hồ sơ: thư mục theo phân hệ
  await as(KHO1, `insert into storage.objects (bucket_id, name, owner) values ('ho-so', 'shipments/x/a.pdf', $1)`, [KHO1]);
  await assert.rejects(as(KD1, `insert into storage.objects (bucket_id, name, owner) values ('ho-so', 'shipments/x/b.pdf', $1)`, [KD1]));
  await as(ADMIN, `delete from user_perms where user_id = $1`, [KTV1]);
  // Tự điền theo trường liên quan: phiếu thu/chi gắn HĐ, đề nghị chi → phiếu chi, phiếu gửi, đề nghị kỹ thuật
  {
    const sup = "80000000-0000-0000-0000-000000000001";
    const inv2 = (await as(ADMIN, `insert into invoices (kind, supplier_id, amount) values ('tra', $1, 900000) returning id`, [sup])).rows[0].id;
    const cv = (await as(ADMIN, `insert into cash_vouchers (kind, invoice_id) values ('thu', $1) returning kind, amount, supplier_id`, [inv2])).rows[0];
    assert.deepEqual([cv.kind, Number(cv.amount), cv.supplier_id], ["chi", 900000, sup]);
    const inv3 = (await as(ADMIN, `insert into invoices (kind, supplier_id, amount) values ('tra', $1, 400000) returning id`, [sup])).rows[0].id;
    const pr2 = (await as(ADMIN, `insert into payment_requests (invoice_id) values ($1) returning id, amount, beneficiary`, [inv3])).rows[0];
    assert.equal(Number(pr2.amount), 400000);
    assert.ok(pr2.beneficiary.length > 0);
    await as(ADMIN, `update payment_requests set status = 'paid' where id = $1`, [pr2.id]);
    await as(ADMIN, `update payment_requests set status = 'paid' where id = $1`, [pr2.id]);
    assert.equal(Number((await as(ADMIN, `select remaining from invoice_balances where id = $1`, [inv3])).rows[0].remaining), 0);
    assert.equal((await db.query(`select count(*)::int n from cash_vouchers where payment_request_id = $1 and kind = 'chi'`, [pr2.id])).rows[0].n, 1);
    const sh = (await as(ADMIN, `insert into shipments (customer_id) values ($1) returning receiver, address`, [cus])).rows[0];
    assert.ok(sh.receiver);
    const tk = (await db.query(`select id, device_id, customer_id from tickets where device_id is not null and customer_id is not null limit 1`)).rows[0];
    if (tk) {
      const t2 = (await as(ADMIN, `insert into tech_requests (kind, content, ticket_id) values ('xuat_lk', 'x', $1) returning device_id, customer_id`, [tk.id])).rows[0];
      assert.deepEqual([t2.device_id, t2.customer_id], [tk.device_id, tk.customer_id]);
    }
  }
  console.log("one ok");

  // Nhập biểu mẫu MISA (/bieu-mau): tồn đầu kỳ (nhập lại thay phiếu cũ), số dư công nợ phải thu/phải trả, sổ bán hàng/nhân viên theo quyền
  const WH = "a0000000-0000-0000-0000-000000000002";
  const open = (rows) => as(KHO1, `select stock_opening_import($1, '2026-11-22', $2::jsonb) n`, [WH, JSON.stringify(rows)]);
  assert.equal((await open([{ code: "MISA-01", name: "Hàng MISA", unit: "Hộp", qty: 3, value: 300000 }, { code: "MISA-02", name: "Hết", qty: 0, value: 0 }])).rows[0].n, 1);
  await open([{ code: "MISA-01", name: "Hàng MISA", unit: "Hộp", qty: 5, value: 500000 }]);
  const m1 = (await db.query(`select id from product_services where code = 'MISA-01'`)).rows[0].id;
  assert.equal(Number((await db.query(`select stock_qty($1) q`, [m1])).rows[0].q), 5);
  assert.equal(Number((await db.query(`select total from stock_docs where code like 'TDK-MM-261122'`)).rows[0].total), 500000);
  await assert.rejects(as(KD1, `select stock_opening_import($1, '2026-11-22', '[]'::jsonb)`, [WH]), /thủ kho/);
  await as(ADMIN, `select debt_balance_import('thu', '2026-11-25', $1::jsonb)`, [JSON.stringify([{ code: "0105558779", name: "TRÍ VIỆT PHÁT", debit: 128313112, credit: 0 }])]);
  assert.equal(Number((await db.query(`select opening_debt from customers where code = '0105558779'`)).rows[0].opening_debt), 128313112);
  const tra = (amt) => as(ADMIN, `select debt_balance_import('tra', '2026-11-25', $1::jsonb)`, [JSON.stringify([{ code: "0101234974", name: "MEDLATEC", debit: 0, credit: amt }])]);
  await tra(3458500); await tra(4000000);
  assert.deepEqual((await db.query(`select kind, amount::int a from invoices where code = 'DK-0101234974'`)).rows, [{ kind: "tra", a: 4000000 }]);
  await tra(0);
  assert.equal((await db.query(`select 1 from invoices where code = 'DK-0101234974'`)).rows.length, 0);
  await assert.rejects(as(KTV1, `select debt_balance_import('thu', '2026-11-25', '[]'::jsonb)`), /quyền/);
  await as(KD1, `insert into sales_ledger (doc_date, doc_no, revenue) values ('2026-01-05', 'CTBH00568', 4419048)`);
  assert.equal((await as(KTV1, `select id from sales_ledger`)).rows.length, 0);
  await as(ADMIN, `insert into employees (code, name) values ('HTCHIN', 'Hoàng Thị Chín')`);
  await assert.rejects(as(KD1, `insert into employees (code, name) values ('X', 'Y')`));
  console.log("misa import ok");
}


// Hồ sơ – giấy tờ: nhắc hạn + trình ký nhiều cấp
{
  const g = (await as(ADMIN, `insert into legal_docs (title, kind, expiry_date, remind_days) values ('HĐ bảo trì test', 'hop_dong', (now() at time zone 'Asia/Ho_Chi_Minh')::date + 7, 30) returning id, code`)).rows[0];
  assert.equal((await as(ADMIN, `select state from legal_doc_status where id = $1`, [g.id])).rows[0].state, "sap_het");
  assert.ok((await db.query(`select remind_legal_docs() n`)).rows[0].n >= 1);
  assert.equal((await db.query(`select remind_legal_docs() n`)).rows[0].n, 0); // không báo trùng trong ngày
  assert.equal((await as(KTV1, `select count(*)::int n from legal_docs`)).rows[0].n >= 1, true); // KTV xem được
  await assert.rejects(as(KTV1, `insert into legal_docs (title) values ('x')`)); // KTV không thêm
  const s = (await as(KD1, `insert into sign_requests (title, approvers) values ('Trình HĐ', array[$1, $2]::uuid[]) returning id`, [QL, ADMIN])).rows[0];
  await assert.rejects(as(ADMIN, `select sign_action($1, 'approve')`, [s.id])); // chưa tới lượt
  assert.equal((await as(KTV1, `select count(*)::int n from sign_requests where id = $1`, [s.id])).rows[0].n, 0); // người ngoài không thấy
  assert.equal((await as(QL, `select sign_action($1, 'approve', 'ok') st`, [s.id])).rows[0].st, "pending");
  assert.equal((await as(ADMIN, `select sign_action($1, 'approve') st`, [s.id])).rows[0].st, "approved");
  assert.equal((await as(KD1, `select count(*)::int n from sign_steps where request_id = $1`, [s.id])).rows[0].n, 3);
  await assert.rejects(as(KD1, `update sign_requests set status = 'approved' where id = $1 returning id`, [s.id]).then((r) => { if (!r.rows.length) throw new Error("blocked"); }));
  console.log("ho so ok");
}
// Xóa tài khoản (nút Xóa ở /ky-thuat-vien → auth.admin.deleteUser): Auth xóa auth.users bằng phiên supabase_auth_admin,
// FK set null kích hoạt trigger của phiếu/báo giá/đi viện -> phải không chặn. Xóa mọi tài khoản có dữ liệu trừ 1 admin
{
  await db.exec(`do $$ begin if not exists (select from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin superuser; end if; end $$;`);
  const keep = (await db.query(`select id from profiles where role = 'admin' order by email limit 1`)).rows[0].id;
  // delete_auth_user: người đăng nhập (kể cả admin) không gọi trực tiếp được, chỉ server (service role)
  await assert.rejects(as(keep, `select delete_auth_user($1)`, [KTV1]), /permission denied/);
  await db.query(`select delete_auth_user($1)`, [KTV1]);
  assert.equal((await db.query(`select count(*)::int n from profiles where id = $1`, [KTV1])).rows[0].n, 0);
  const users = (await db.query(`select id, email from auth.users where id <> $1`, [keep])).rows;
  for (const u of users) {
    await db.exec(`set session authorization supabase_auth_admin`);
    try { await db.query(`delete from auth.users where id = $1`, [u.id]); }
    catch (e) { throw new Error(`Không xóa được ${u.email}: ${e.message}`); }
    finally { await db.exec(`reset session authorization`); }
  }
  assert.equal((await db.query(`select count(*)::int n from tickets where technician_id is not null`)).rows[0].n, 0);
  console.log("delete users ok", users.length);
}

console.log("ALL PASSED");
