-- TriDuc KTV: schema + RLS. Chạy trong Supabase SQL Editor (chạy lại được).
create extension if not exists pgcrypto;

do $$ begin
  create type user_role as enum ('admin', 'manager', 'technician');
exception when duplicate_object then null; end $$;
do $$ begin
  create type ticket_status as enum ('new', 'assigned', 'in_progress', 'waiting_parts', 'done', 'cancelled');
exception when duplicate_object then null; end $$;
do $$ begin
  create type ticket_priority as enum ('low', 'normal', 'high', 'urgent');
exception when duplicate_object then null; end $$;
do $$ begin
  create type scan_scope as enum ('device', 'customer', 'ticket');
exception when duplicate_object then null; end $$;
do $$ begin
  create type scan_action as enum ('check_in', 'check_out');
exception when duplicate_object then null; end $$;

-- ===== Bảng =====
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  role user_role not null default 'technician',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Quên mật khẩu (miễn phí, không SMS): yêu cầu admin cấp lại + mã khôi phục do người dùng tự giữ
alter table profiles add column if not exists reset_requested_at timestamptz;
-- Chỉ lưu hash của mã. RLS bật, KHÔNG có policy -> chỉ server (service role) đọc/ghi được
create table if not exists account_recovery (
  user_id uuid primary key references profiles on delete cascade,
  code_hash text not null,
  failed integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table account_recovery enable row level security;

create table if not exists customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  contact_name text,
  phone text,
  created_at timestamptz not null default now()
);

-- Vị trí khách hàng: KTV chỉ check-in/check-out được trong bán kính này (chưa đặt tọa độ thì không kiểm)
alter table customers add column if not exists lat double precision;
alter table customers add column if not exists lng double precision;
alter table customers add column if not exists radius_m integer not null default 600;
alter table customers alter column radius_m set default 600;
-- Khách hàng chưa đặt tọa độ nhận bán kính mặc định mới
update customers set radius_m = 600 where lat is null and radius_m = 300;

create table if not exists devices (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  model text,
  serial text,
  customer_id uuid references customers on delete set null,
  location text,
  qr_token text not null unique default encode(gen_random_bytes(18), 'hex'),
  created_at timestamptz not null default now()
);

create sequence if not exists ticket_seq;
create table if not exists tickets (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('PSC-' || to_char(now(), 'YYMM') || '-' || lpad(nextval('ticket_seq')::text, 4, '0')),
  title text not null,
  description text,
  device_id uuid references devices on delete set null,
  customer_id uuid references customers on delete set null,
  technician_id uuid references profiles on delete set null,
  status ticket_status not null default 'new',
  priority ticket_priority not null default 'normal',
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  result_note text,
  signature_path text,
  signed_by text,
  signed_at timestamptz,
  completed_at timestamptz,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Chữ ký điện tử của KTV và đại diện công ty (chữ ký khách: signature_path/signed_by/signed_at)
alter table tickets add column if not exists tech_signature_path text;
alter table tickets add column if not exists tech_signed_at timestamptz;
alter table tickets add column if not exists company_signature_path text;
alter table tickets add column if not exists company_signed_by uuid references profiles on delete set null;
alter table tickets add column if not exists company_signed_name text;
alter table tickets add column if not exists company_signed_at timestamptz;
create index if not exists tickets_technician_idx on tickets (technician_id);
create index if not exists tickets_scheduled_idx on tickets (scheduled_start);

-- Linh kiện đã thay/sử dụng cho phiếu
create table if not exists ticket_parts (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references tickets on delete cascade,
  name text not null check (length(trim(name)) > 0),
  quantity numeric not null default 1 check (quantity > 0),
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists ticket_photos (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references tickets on delete cascade,
  path text not null,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists scan_permissions (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid not null references profiles on delete cascade,
  scope scan_scope not null,
  device_id uuid references devices on delete cascade,
  customer_id uuid references customers on delete cascade,
  ticket_id uuid references tickets on delete cascade,
  valid_from timestamptz not null default now(),
  valid_to timestamptz not null,
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (valid_to > valid_from),
  check (
    (scope = 'device' and device_id is not null) or
    (scope = 'customer' and customer_id is not null) or
    (scope = 'ticket' and ticket_id is not null)
  )
);

create table if not exists scan_logs (
  id uuid primary key default gen_random_uuid(),
  technician_id uuid references profiles on delete set null,
  device_id uuid references devices on delete set null,
  ticket_id uuid references tickets on delete set null,
  action scan_action not null,
  allowed boolean not null,
  reason text,
  lat double precision,
  lng double precision,
  accuracy double precision,
  created_at timestamptz not null default now()
);
create index if not exists scan_logs_created_idx on scan_logs (created_at desc);

create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);

-- ===== Hàm tiện ích =====
create or replace function my_role() returns user_role
language sql stable security definer set search_path = public as $$
  select role from profiles where id = auth.uid() and active
$$;

-- Supabase Auth / delete_auth_user đang xóa tài khoản (FK set null cập nhật phiếu/báo giá…): trigger kiểm quyền bỏ qua
create or replace function auth_system() returns boolean
language sql stable as $$ select session_user = 'supabase_auth_admin' or coalesce(current_setting('app.deleting_user', true), '') = '1' $$;

create or replace function is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role() in ('admin', 'manager'), false)
$$;

-- Tạo profile khi có user mới.
-- Vai trò CHỈ lấy từ raw_app_meta_data (chỉ server/admin ghi được); raw_user_meta_data do người đăng ký tự gửi nên không tin.
-- Tài khoản admin tạo: kích hoạt ngay. Tự đăng ký: KTV chờ duyệt + báo admin.
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_self boolean := new.raw_app_meta_data ->> 'role' is null;
  -- Tự đăng ký: bộ phận xin vào (user_metadata.dept, chỉ vai trò nhân viên, không có vai trò quản lý); tài khoản khóa tới khi admin duyệt
  v_dept text := case when new.raw_user_meta_data ->> 'dept' in ('technician', 'sales', 'warehouse', 'accountant', 'import_export') then new.raw_user_meta_data ->> 'dept' else 'technician' end;
  v_role user_role := coalesce(new.raw_app_meta_data ->> 'role', v_dept)::user_role;
  v_name text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
begin
  insert into profiles (id, email, full_name, phone, role, active)
  values (new.id, new.email, left(v_name, 100), left(nullif(trim(new.raw_user_meta_data ->> 'phone'), ''), 20), v_role, not v_self)
  on conflict (id) do nothing;
  if v_self then
    insert into notifications (user_id, title, body, link)
    select id, 'Tài khoản mới chờ duyệt', v_name || ' (' || coalesce(nullif(trim(new.raw_user_meta_data ->> 'phone'), ''), new.email) || ') đăng ký bộ phận ' ||
      case v_dept when 'sales' then 'Kinh doanh' when 'warehouse' then 'Kho' when 'accountant' then 'Kế toán' when 'import_export' then 'Xuất nhập khẩu' else 'Kỹ thuật' end, '/ky-thuat-vien?vai_tro=cho_duyet'
    from profiles where role = 'admin' and active;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- Phiếu đang ở trạng thái check-in (lượt quét hợp lệ gần nhất của phiếu là check-in)
create or replace function ticket_checked_in(p_ticket uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select action = 'check_in' from scan_logs where ticket_id = p_ticket and allowed order by created_at desc limit 1), false)
$$;

-- Phiếu: cập nhật updated_at/completed_at, KTV chỉ sửa cột được phép, thông báo khi giao phiếu
create or replace function tickets_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth_system() then return new; end if;
  if not is_staff() then
    if new.title is distinct from old.title or new.description is distinct from old.description
      or new.device_id is distinct from old.device_id or new.customer_id is distinct from old.customer_id
      or new.technician_id is distinct from old.technician_id or new.priority is distinct from old.priority
      or new.scheduled_start is distinct from old.scheduled_start or new.scheduled_end is distinct from old.scheduled_end then
      raise exception 'Kỹ thuật viên chỉ được cập nhật trạng thái, kết quả, ảnh và chữ ký';
    end if;
    if new.status in ('new', 'assigned', 'cancelled') and new.status is distinct from old.status then
      raise exception 'Kỹ thuật viên không được chuyển phiếu về trạng thái này';
    end if;
    if new.status = 'in_progress' and old.status is distinct from 'in_progress' and not ticket_checked_in(new.id) then
      raise exception 'Cần quét QR check-in tại thiết bị trước khi bắt đầu sửa';
    end if;
    if new.status = 'done' and old.status is distinct from 'done' then
      if new.signature_path is null then
        raise exception 'Cần chữ ký khách hàng trước khi hoàn thành phiếu';
      end if;
      if ticket_checked_in(new.id) or not exists (select 1 from scan_logs where ticket_id = new.id and allowed and action = 'check_out') then
        raise exception 'Cần quét QR check-out trước khi hoàn thành phiếu';
      end if;
    end if;
  end if;
  -- Không ai ký thay: chữ ký KTV chỉ do KTV được giao, chữ ký công ty chỉ do admin/quản lý
  if (new.tech_signature_path is distinct from old.tech_signature_path or new.tech_signed_at is distinct from old.tech_signed_at)
    and auth.uid() is distinct from new.technician_id then
    raise exception 'Chỉ kỹ thuật viên được giao mới ký phần kỹ thuật viên';
  end if;
  if (new.company_signature_path is distinct from old.company_signature_path or new.company_signed_by is distinct from old.company_signed_by
    or new.company_signed_name is distinct from old.company_signed_name or new.company_signed_at is distinct from old.company_signed_at)
    and not (is_staff() and new.company_signed_by is not distinct from auth.uid()) then
    raise exception 'Chỉ quản lý/admin được ký thay mặt công ty, và chỉ ký bằng tên mình';
  end if;
  -- Đổi KTV thì chữ ký của KTV cũ không còn giá trị
  if new.technician_id is distinct from old.technician_id then
    new.tech_signature_path := null;
    new.tech_signed_at := null;
  end if;
  new.updated_at := now();
  if new.status = 'done' and old.status is distinct from 'done' then new.completed_at := now(); end if;
  if new.status <> 'done' then new.completed_at := null; end if;
  if new.technician_id is not null and old.technician_id is null and new.status = 'new' then new.status := 'assigned'; end if;
  return new;
end $$;
drop trigger if exists tickets_before_update on tickets;
create trigger tickets_before_update before update on tickets
  for each row execute function tickets_before_update();

create or replace function tickets_before_insert() returns trigger
language plpgsql as $$
begin
  if new.technician_id is not null and new.status = 'new' then new.status := 'assigned'; end if;
  return new;
end $$;
drop trigger if exists tickets_before_insert on tickets;
create trigger tickets_before_insert before insert on tickets
  for each row execute function tickets_before_insert();

create or replace function notify_ticket_assigned() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.technician_id is not null and (tg_op = 'INSERT' or new.technician_id is distinct from old.technician_id) then
    insert into notifications (user_id, title, body, link)
    values (new.technician_id, 'Bạn được giao phiếu ' || new.code, new.title, '/phieu/' || new.id);
  end if;
  return new;
end $$;
drop trigger if exists tickets_notify_assigned on tickets;
create trigger tickets_notify_assigned after insert or update of technician_id on tickets
  for each row execute function notify_ticket_assigned();

-- Khoảng cách (mét) giữa 2 tọa độ, công thức haversine
create or replace function distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))
$$;

-- Quét QR: kiểm quyền + ghi log (cả khi bị từ chối) + thông báo khi từ chối.
-- Đã bỏ kiểm GPS/bán kính (18/11/2026): p_lat/p_lng/p_accuracy giữ lại để không đổi chữ ký hàm, app gửi null
-- Bỏ bản cũ 5 tham số (DB đã chạy schema trước): nếu còn thì thành 2 hàm trùng tên, lệnh grant bên dưới lỗi "not unique"
drop function if exists perform_scan(text, scan_action, double precision, double precision, double precision);
create or replace function perform_scan(p_token text, p_action scan_action, p_lat double precision, p_lng double precision, p_accuracy double precision, p_ticket_id uuid default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role user_role := my_role();
  v_device devices%rowtype;
  v_ticket uuid;
  v_reason text;
  v_last scan_action;
  v_name text;
  v_cust customers%rowtype;
  v_dist double precision;
begin
  if v_uid is null then raise exception 'Chưa đăng nhập'; end if;
  select * into v_device from devices where qr_token = p_token;
  select * into v_cust from customers where id = v_device.customer_id;

  if v_device.id is null then
    v_reason := 'Mã QR không hợp lệ hoặc đã bị thay';
  elsif v_role is distinct from 'technician' then
    v_reason := 'Chỉ kỹ thuật viên được check-in/check-out';
  elsif not exists (
    select 1 from scan_permissions sp
    left join tickets t on t.id = sp.ticket_id
    where sp.technician_id = v_uid
      and now() between sp.valid_from and sp.valid_to
      and ((sp.scope = 'device' and sp.device_id = v_device.id)
        or (sp.scope = 'customer' and sp.customer_id = v_device.customer_id)
        or (sp.scope = 'ticket' and t.device_id = v_device.id and t.status not in ('done', 'cancelled')))
  ) then
    v_reason := 'Không có quyền quét còn hạn cho thiết bị này';
  elsif p_ticket_id is not null and exists (select 1 from tickets where id = p_ticket_id and device_id is distinct from v_device.id) then
    v_reason := 'Quét nhầm máy: mã QR không khớp với thiết bị của phiếu đang xử lý';
  elsif p_ticket_id is not null and exists (select 1 from tickets where id = p_ticket_id and technician_id is distinct from v_uid) then
    v_reason := 'Quét nhầm máy: phiếu này được giao cho kỹ thuật viên khác';
  else
    if p_ticket_id is not null then
      select id into v_ticket from tickets where id = p_ticket_id and device_id = v_device.id and technician_id = v_uid and status not in ('done', 'cancelled');
    elsif v_device.id is not null then
      select id into v_ticket from tickets
        where device_id = v_device.id and technician_id = v_uid and status not in ('done', 'cancelled')
        order by created_at desc limit 1;
    end if;

    if v_ticket is null and exists (select 1 from tickets where device_id = v_device.id and technician_id is not null and technician_id is distinct from v_uid and status not in ('done', 'cancelled')) then
      v_reason := 'Quét nhầm máy: thiết bị này thuộc phiếu của kỹ thuật viên khác';
    elsif v_ticket is null and exists (select 1 from tickets where customer_id = v_device.customer_id and technician_id = v_uid and status not in ('done', 'cancelled')) then
      v_reason := 'Quét nhầm máy: bạn có phiếu khác tại khách hàng này nhưng không phải thiết bị này';
    else
      select action into v_last from scan_logs
        where technician_id = v_uid and device_id = v_device.id and allowed
        order by created_at desc limit 1;
      if p_action = 'check_out' and v_last is distinct from 'check_in' then
        v_reason := 'Chưa check-in thiết bị này';
      elsif p_action = 'check_in' and v_last = 'check_in' then
        v_reason := 'Đã check-in, cần check-out trước';
      end if;
    end if;
  end if;

  if v_device.id is not null and v_ticket is null and p_ticket_id is null then
    select id into v_ticket from tickets
      where device_id = v_device.id and technician_id = v_uid and status not in ('done', 'cancelled')
      order by created_at desc limit 1;
  end if;

  insert into scan_logs (technician_id, device_id, ticket_id, action, allowed, reason, lat, lng, accuracy)
  values (v_uid, v_device.id, v_ticket, p_action, v_reason is null, v_reason, p_lat, p_lng, p_accuracy);

  -- Check-in hợp lệ: phiếu của thiết bị tự chuyển sang "Đang sửa"
  if v_reason is null and p_action = 'check_in' and v_ticket is not null then
    update tickets set status = 'in_progress' where id = v_ticket and status in ('new', 'assigned', 'waiting_parts');
  end if;

  if v_reason is not null then
    select full_name into v_name from profiles where id = v_uid;
    insert into notifications (user_id, title, body, link)
    select id, 'Lượt quét bị từ chối',
      coalesce(v_name, 'Người dùng') || ' – ' || coalesce(v_device.name, 'mã không xác định') || ': ' || v_reason,
      '/lich-su-quet?ket_qua=tu_choi'
    from profiles where role in ('admin', 'manager') and active;
  end if;

  return json_build_object('allowed', v_reason is null, 'reason', v_reason, 'distance_m', round(v_dist),
    'device', v_device.name, 'device_code', v_device.code, 'ticket_id', v_ticket);
end $$;
grant execute on function perform_scan to authenticated;

-- ===== RLS =====
alter table profiles enable row level security;
alter table customers enable row level security;
alter table devices enable row level security;
alter table tickets enable row level security;
alter table ticket_photos enable row level security;
alter table ticket_parts enable row level security;
alter table scan_permissions enable row level security;
alter table scan_logs enable row level security;
alter table notifications enable row level security;

drop policy if exists profiles_select on profiles;
-- Tài khoản chờ duyệt/bị khóa (my_role() null) chỉ đọc được hồ sơ của chính mình, không thấy dữ liệu khác
create policy profiles_select on profiles for select to authenticated using (my_role() is not null or id = auth.uid());
drop policy if exists profiles_update on profiles;
create policy profiles_update on profiles for update to authenticated
  using (my_role() = 'admin') with check (my_role() = 'admin');

drop policy if exists customers_select on customers;
create policy customers_select on customers for select to authenticated using (my_role() is not null);
-- Ghi khách hàng: policy customers_insert/update/delete ở phần Kinh doanh (cần hàm can_sell)
drop policy if exists customers_write on customers;

drop policy if exists devices_select on devices;
create policy devices_select on devices for select to authenticated using (my_role() is not null);
drop policy if exists devices_write on devices;
create policy devices_write on devices for all to authenticated using (is_staff()) with check (is_staff());

drop policy if exists tickets_select on tickets;
create policy tickets_select on tickets for select to authenticated
  using (is_staff() or (technician_id = auth.uid() and my_role() is not null));
drop policy if exists tickets_insert on tickets;
create policy tickets_insert on tickets for insert to authenticated with check (is_staff());
drop policy if exists tickets_update on tickets;
create policy tickets_update on tickets for update to authenticated
  using (is_staff() or (technician_id = auth.uid() and my_role() is not null))
  with check (is_staff() or (technician_id = auth.uid() and my_role() is not null));
drop policy if exists tickets_delete on tickets;
create policy tickets_delete on tickets for delete to authenticated using (is_staff());

drop policy if exists photos_select on ticket_photos;
create policy photos_select on ticket_photos for select to authenticated
  using (exists (select 1 from tickets t where t.id = ticket_id));
drop policy if exists photos_insert on ticket_photos;
create policy photos_insert on ticket_photos for insert to authenticated
  with check (exists (select 1 from tickets t where t.id = ticket_id));
drop policy if exists photos_delete on ticket_photos;
create policy photos_delete on ticket_photos for delete to authenticated
  using (is_staff() or created_by = auth.uid());

drop policy if exists parts_select on ticket_parts;
create policy parts_select on ticket_parts for select to authenticated
  using (exists (select 1 from tickets t where t.id = ticket_id));
drop policy if exists parts_insert on ticket_parts;
create policy parts_insert on ticket_parts for insert to authenticated
  with check (exists (select 1 from tickets t where t.id = ticket_id and t.status not in ('done', 'cancelled')));
drop policy if exists parts_delete on ticket_parts;
create policy parts_delete on ticket_parts for delete to authenticated
  using (is_staff() or created_by = auth.uid());

drop policy if exists perms_select on scan_permissions;
create policy perms_select on scan_permissions for select to authenticated
  using (is_staff() or technician_id = auth.uid());
drop policy if exists perms_write on scan_permissions;
create policy perms_write on scan_permissions for all to authenticated using (is_staff()) with check (is_staff());

-- scan_logs chỉ ghi qua perform_scan
drop policy if exists logs_select on scan_logs;
create policy logs_select on scan_logs for select to authenticated
  using (is_staff() or technician_id = auth.uid());

drop policy if exists notif_select on notifications;
create policy notif_select on notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notif_update on notifications;
create policy notif_update on notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ===== Storage: ảnh phiếu + chữ ký, thư mục đầu = id phiếu =====
insert into storage.buckets (id, name, public) values ('ticket-files', 'ticket-files', false)
  on conflict (id) do nothing;

drop policy if exists ticket_files_select on storage.objects;
create policy ticket_files_select on storage.objects for select to authenticated
  using (bucket_id = 'ticket-files' and exists (select 1 from public.tickets t where t.id::text = (storage.foldername(name))[1]));
drop policy if exists ticket_files_insert on storage.objects;
create policy ticket_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'ticket-files' and exists (select 1 from public.tickets t where t.id::text = (storage.foldername(name))[1]));
drop policy if exists ticket_files_delete on storage.objects;
create policy ticket_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'ticket-files' and (public.is_staff() or owner = auth.uid()));

-- ===== Ảnh đại diện: bucket công khai, thư mục đầu = id người dùng; chính chủ hoặc admin được tải lên/xóa =====
alter table profiles add column if not exists avatar_path text;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true)
  on conflict (id) do nothing;
drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() = 'admin'));
drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.my_role() = 'admin'));

-- Realtime: app tự làm mới khi phiếu/thông báo thay đổi
do $$ begin
  alter publication supabase_realtime add table tickets;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table notifications;
exception when others then null; end $$;

-- ===== Ngoại tuyến: chống trùng đồng bộ + quét QR offline =====
-- Chống áp dụng trùng thao tác ngoại tuyến (/api/sync)
create table if not exists sync_ops (
  id uuid primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  kind text not null,
  result jsonb,
  created_at timestamptz not null default now()
);
alter table sync_ops enable row level security;
drop policy if exists "sync_ops chọn của mình" on sync_ops;
create policy "sync_ops chọn của mình" on sync_ops for select using (user_id = auth.uid());
drop policy if exists "sync_ops thêm của mình" on sync_ops;
create policy "sync_ops thêm của mình" on sync_ops for insert with check (user_id = auth.uid());
drop policy if exists "sync_ops sửa của mình" on sync_ops;
create policy "sync_ops sửa của mình" on sync_ops for update using (user_id = auth.uid());
drop policy if exists "sync_ops xóa của mình" on sync_ops;
create policy "sync_ops xóa của mình" on sync_ops for delete using (user_id = auth.uid());

alter table scan_logs add column if not exists offline boolean not null default false;

-- Như perform_scan nhưng kiểm tra tại thời điểm p_at và ghi created_at = p_at
drop function if exists perform_scan_offline(text, scan_action, double precision, double precision, double precision, timestamptz);
create or replace function perform_scan_offline(p_token text, p_action scan_action, p_lat double precision, p_lng double precision, p_accuracy double precision, p_at timestamptz, p_ticket_id uuid default null)
returns json
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_role user_role := my_role();
  v_device devices%rowtype;
  v_ticket uuid;
  v_reason text;
  v_last scan_action;
  v_name text;
  v_cust customers%rowtype;
  v_dist double precision;
begin
  if v_uid is null then raise exception 'Chưa đăng nhập'; end if;
  if p_at > now() + interval '5 minutes' or p_at < now() - interval '7 days' then
    raise exception 'Thời điểm quét không hợp lệ';
  end if;
  select * into v_device from devices where qr_token = p_token;
  select * into v_cust from customers where id = v_device.customer_id;

  if v_device.id is null then
    v_reason := 'Mã QR không hợp lệ hoặc đã bị thay';
  elsif v_role is distinct from 'technician' then
    v_reason := 'Chỉ kỹ thuật viên được check-in/check-out';
  elsif not exists (
    select 1 from scan_permissions sp
    left join tickets t on t.id = sp.ticket_id
    where sp.technician_id = v_uid
      and p_at between sp.valid_from and sp.valid_to
      and ((sp.scope = 'device' and sp.device_id = v_device.id)
        or (sp.scope = 'customer' and sp.customer_id = v_device.customer_id)
        or (sp.scope = 'ticket' and t.device_id = v_device.id and t.status not in ('done', 'cancelled')))
  ) then
    v_reason := 'Không có quyền quét còn hạn cho thiết bị này';
  elsif p_ticket_id is not null and exists (select 1 from tickets where id = p_ticket_id and device_id is distinct from v_device.id) then
    v_reason := 'Quét nhầm máy: mã QR không khớp với thiết bị của phiếu đang xử lý';
  elsif p_ticket_id is not null and exists (select 1 from tickets where id = p_ticket_id and technician_id is distinct from v_uid) then
    v_reason := 'Quét nhầm máy: phiếu này được giao cho kỹ thuật viên khác';
  else
    if p_ticket_id is not null then
      select id into v_ticket from tickets where id = p_ticket_id and device_id = v_device.id and technician_id = v_uid and status not in ('done', 'cancelled');
    elsif v_device.id is not null then
      select id into v_ticket from tickets
        where device_id = v_device.id and technician_id = v_uid and status not in ('done', 'cancelled')
        order by created_at desc limit 1;
    end if;

    if v_ticket is null and exists (select 1 from tickets where device_id = v_device.id and technician_id is not null and technician_id is distinct from v_uid and status not in ('done', 'cancelled')) then
      v_reason := 'Quét nhầm máy: thiết bị này thuộc phiếu của kỹ thuật viên khác';
    elsif v_ticket is null and exists (select 1 from tickets where customer_id = v_device.customer_id and technician_id = v_uid and status not in ('done', 'cancelled')) then
      v_reason := 'Quét nhầm máy: bạn có phiếu khác tại khách hàng này nhưng không phải thiết bị này';
    else
      select action into v_last from scan_logs
        where technician_id = v_uid and device_id = v_device.id and allowed and created_at <= p_at
        order by created_at desc limit 1;
      if p_action = 'check_out' and v_last is distinct from 'check_in' then
        v_reason := 'Chưa check-in thiết bị này';
      elsif p_action = 'check_in' and v_last = 'check_in' then
        v_reason := 'Đã check-in, cần check-out trước';
      end if;
    end if;
  end if;

  if v_device.id is not null and v_ticket is null and p_ticket_id is null then
    select id into v_ticket from tickets
      where device_id = v_device.id and technician_id = v_uid and status not in ('done', 'cancelled')
      order by created_at desc limit 1;
  end if;

  insert into scan_logs (technician_id, device_id, ticket_id, action, allowed, reason, lat, lng, accuracy, created_at, offline)
  values (v_uid, v_device.id, v_ticket, p_action, v_reason is null, v_reason, p_lat, p_lng, p_accuracy, p_at, true);

  if v_reason is null and p_action = 'check_in' and v_ticket is not null then
    update tickets set status = 'in_progress' where id = v_ticket and status in ('new', 'assigned', 'waiting_parts');
  end if;

  if v_reason is not null then
    select full_name into v_name from profiles where id = v_uid;
    insert into notifications (user_id, title, body, link)
    select id, 'Lượt quét bị từ chối',
      coalesce(v_name, 'Người dùng') || ' – ' || coalesce(v_device.name, 'mã không xác định') || ': ' || v_reason,
      '/lich-su-quet?ket_qua=tu_choi'
    from profiles where role in ('admin', 'manager') and active;
  end if;

  return json_build_object('allowed', v_reason is null, 'reason', v_reason, 'distance_m', round(v_dist),
    'device', v_device.name, 'device_code', v_device.code, 'ticket_id', v_ticket);
end $$;
grant execute on function perform_scan_offline to authenticated;

-- ===== Thông báo đẩy (Web Push): mỗi thông báo mới -> gọi /api/push/send qua pg_net =====
create table if not exists push_subscriptions (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references profiles on delete cascade,
  p256dh text,
  auth text,
  platform text default 'web',
  fcm_token text,
  created_at timestamptz not null default now()
);
alter table push_subscriptions add column if not exists platform text default 'web';
alter table push_subscriptions add column if not exists fcm_token text;
do $$ begin
  alter table push_subscriptions alter column p256dh drop not null;
  alter table push_subscriptions alter column auth drop not null;
exception when others then null; end $$;
alter table push_subscriptions enable row level security;
drop policy if exists push_own on push_subscriptions;
create policy push_own on push_subscriptions for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cấu hình nội bộ (địa chỉ + khóa gọi gửi đẩy), do scripts/db-setup.mjs ghi lúc build. RLS không policy: chỉ server đọc
create table if not exists app_settings (key text primary key, value text not null);
alter table app_settings enable row level security;
do $$ begin create extension if not exists pg_net; exception when others then null; end $$;

create or replace function notify_push() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select value into v_url from app_settings where key = 'push_url';
  select value into v_secret from app_settings where key = 'push_secret';
  if v_url is not null and exists (select 1 from pg_extension where extname = 'pg_net') then
    execute 'select net.http_post(url := $1, body := $2, headers := $3)'
      using v_url, jsonb_build_object('id', new.id), jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret);
  end if;
  return new;
exception when others then return new; -- lỗi gửi đẩy không được chặn việc tạo thông báo
end $$;
drop trigger if exists notifications_push on notifications;
create trigger notifications_push after insert on notifications for each row execute function notify_push();

-- ===== Bảo trì định kỳ cho bệnh viện: kế hoạch theo khách hàng (cả viện) hoặc từng thiết bị =====
create table if not exists maintenance_plans (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references customers on delete cascade,
  device_id uuid references devices on delete cascade,
  title text not null,
  interval_months int not null check (interval_months between 1 and 60),
  next_due date not null,
  lead_days int not null default 7 check (lead_days between 0 and 60),
  technician_id uuid references profiles on delete set null,
  active boolean not null default true,
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table tickets add column if not exists maintenance_plan_id uuid references maintenance_plans on delete set null;
create index if not exists tickets_plan_idx on tickets (maintenance_plan_id);
alter table maintenance_plans enable row level security;
drop policy if exists plans_select on maintenance_plans;
create policy plans_select on maintenance_plans for select to authenticated using (my_role() is not null);
drop policy if exists plans_write on maintenance_plans;
create policy plans_write on maintenance_plans for all to authenticated using (is_staff()) with check (is_staff());

-- Tạo phiếu cho kế hoạch tới hạn (trước lead_days ngày), mỗi kế hoạch chỉ 1 phiếu bảo trì đang mở;
-- rồi dời ngày tới hạn sang kỳ sau (bỏ qua các kỳ đã trôi qua). Gọi lại nhiều lần vẫn an toàn.
create or replace function generate_maintenance_tickets() returns int
language plpgsql security definer set search_path = public as $$
declare p maintenance_plans%rowtype; n int := 0; v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_next date;
begin
  if auth.uid() is not null and not is_staff() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  for p in select * from maintenance_plans where active and next_due - lead_days <= v_today for update skip locked loop
    if not exists (select 1 from tickets where maintenance_plan_id = p.id and status not in ('done', 'cancelled')) then
      insert into tickets (title, description, customer_id, device_id, technician_id, priority, scheduled_start, scheduled_end, maintenance_plan_id, created_by)
      values ('Bảo trì định kỳ: ' || p.title, p.note, p.customer_id, p.device_id, p.technician_id, 'normal',
        (p.next_due + time '08:00') at time zone 'Asia/Ho_Chi_Minh', (p.next_due + time '10:00') at time zone 'Asia/Ho_Chi_Minh', p.id, p.created_by);
      n := n + 1;
    end if;
    v_next := p.next_due;
    loop
      v_next := (v_next + make_interval(months => p.interval_months))::date;
      exit when v_next - p.lead_days > v_today;
    end loop;
    update maintenance_plans set next_due = v_next where id = p.id;
  end loop;
  return n;
end $$;
grant execute on function generate_maintenance_tickets to authenticated;

-- Dòng máy theo danh mục lib/catalog.ts (ảnh + mẫu bảo dưỡng); để trống thì app đoán theo mã máy trong tên/model
alter table devices add column if not exists catalog_id text;

-- ===== Sản phẩm (danh mục máy): quản lý trong app, tab Sản phẩm ở /thiet-bi; devices.catalog_id trỏ tới products.id =====
create table if not exists products (
  id text primary key default gen_random_uuid()::text,
  name text not null,
  title text not null default '',
  code text not null default '',
  category text not null default 'khac',
  brand text not null default '',
  origin text not null default '',
  summary text not null default '',
  url text,
  image text,
  sort int not null default 1000,
  created_at timestamptz not null default now()
);
alter table products enable row level security;
drop policy if exists products_select on products;
create policy products_select on products for select to authenticated using (my_role() is not null);
drop policy if exists products_write on products;
create policy products_write on products for all to authenticated using (is_staff()) with check (is_staff());

-- Ảnh sản phẩm tải lên: bucket công khai, chỉ quản lý/admin được ghi
insert into storage.buckets (id, name, public) values ('products', 'products', true) on conflict (id) do nothing;
drop policy if exists products_img_insert on storage.objects;
create policy products_img_insert on storage.objects for insert to authenticated with check (bucket_id = 'products' and public.is_staff());
drop policy if exists products_img_delete on storage.objects;
create policy products_img_delete on storage.objects for delete to authenticated using (bucket_id = 'products' and public.is_staff());

-- 25 máy xét nghiệm có sẵn (tên + ảnh theo thietbiytegroup.com); chạy lại không ghi đè chỗ đã sửa trong app
insert into products (id, name, title, code, category, brand, origin, summary, url, image, sort) values
  ('cs-t180', 'DIRUI CS-T180', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-T180', 'CS-T180', 'sinh-hoa', 'Dirui', 'Trung Quốc', '180 test/h, 80 vị trí mẫu & thuốc thử, 12 bước sóng', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-t180', '/devices/cs-t180.webp', 0),
  ('cs-680', 'DIRUI CS-680', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-680', 'CS-680', 'sinh-hoa', 'Dirui', 'Trung Quốc', '600 test/h (1.000 với ISE), 112 vị trí thuốc thử, 12 bước sóng', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-680', '/devices/cs-680.webp', 1),
  ('cs-600b', 'DIRUI CS-600B', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-600B', 'CS-600B', 'sinh-hoa', 'Dirui', 'Trung Quốc', '600 test/h, 88 test so màu đồng thời, 3 kim hút ceramic', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-600b', '/devices/cs-600b.webp', 2),
  ('cs-480', 'DIRUI CS-480', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-480', 'CS-480', 'sinh-hoa', 'Dirui', 'Trung Quốc', '400 test/h, 115 vị trí mẫu, 112 vị trí thuốc thử, dải 3.6 Abs', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-480', '/devices/cs-480.webp', 3),
  ('cs-400', 'DIRUI CS-400', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-400', 'CS-400', 'sinh-hoa', 'Dirui', 'Trung Quốc', '400 test/h, 3 kim hút riêng, cảm biến phát hiện cục đông', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-400', '/devices/cs-400.webp', 4),
  ('cs-300b', 'DIRUI CS-300B', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-300B', 'CS-300B', 'sinh-hoa', 'Dirui', 'Trung Quốc', '300 test/h (450 với ISE), 115 vị trí mẫu, 20 vị trí STAT', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-300b', '/devices/cs-300b.webp', 5),
  ('cs-1600', 'DIRUI CS-1600', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-1600', 'CS-1600', 'sinh-hoa', 'Dirui', 'Trung Quốc', 'tới 7.040 test/h, nạp mẫu đường ray tự động', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-1600', '/devices/cs-1600.webp', 6),
  ('cs-t240', 'DIRUI CS-T240', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-T240', 'CS-T240', 'sinh-hoa', 'Dirui', 'Trung Quốc', '240 test/h, khay làm mát 67 vị trí, kim hút nano chống va chạm', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-t240', '/devices/cs-t240.webp', 7),
  ('cs-t300', 'DIRUI CS-T300', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-T300', 'CS-T300', 'sinh-hoa', 'Dirui', 'Trung Quốc', '300 test/h, 67 vị trí mẫu & thuốc thử làm mát 24/24, kết nối LIS', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-t300', '/devices/cs-t300.webp', 8),
  ('cs-1200', 'DIRUI CS-1200', 'Máy xét nghiệm sinh hóa tự động DIRUI CS-1200', 'CS-1200', 'sinh-hoa', 'Dirui', 'Trung Quốc', '800 test/h sinh hóa, 160 cuvette phản ứng, 140 vị trí mẫu', 'https://thietbiytegroup.com/san-pham/chi-tiet/cs-1200', '/devices/cs-1200.webp', 9),
  ('bf-6900', 'DIRUI BF-6900', 'Máy xét nghiệm huyết học tự động Dirui BF-6900', 'BF-6900', 'huyet-hoc', 'Dirui', 'Trung Quốc', '35 thông số, 60 test/h, 25 µL mẫu', 'https://thietbiytegroup.com/san-pham/chi-tiet/bf-6900', '/devices/bf-6900.webp', 10),
  ('bcc-3900', 'DIRUI BCC-3900', 'Máy xét nghiệm huyết học Dirui BCC-3900', 'BCC-3900', 'huyet-hoc', 'Dirui', 'Trung Quốc', '21 thông số, 70 test/h, chỉ 6 µL máu, lưu 500.000 kết quả', 'https://thietbiytegroup.com/san-pham/chi-tiet/bcc-3900', '/devices/bcc-3900.webp', 11),
  ('hc-300', 'DIRUI HC-300', 'Máy xét nghiệm nước tiểu DIRUI HC-300', 'HC-300', 'nuoc-tieu', 'Dirui', 'Trung Quốc', 'màn hình cảm ứng màu, 120 test/h, 14 thông số, lưu 10.000 kết quả qua thẻ SD', 'https://thietbiytegroup.com/san-pham/chi-tiet/hc-300', '/devices/hc-300.webp', 12),
  ('h-1600', 'DIRUI H-1600', 'Máy xét nghiệm nước tiểu tự động DIRUI H-1600', 'H-1600', 'nuoc-tieu', 'Dirui', 'Trung Quốc', '240 test/h, 14 thông số sinh hóa + 4 thông số vật lý, kết nối LIS 2 chiều', 'https://thietbiytegroup.com/san-pham/chi-tiet/h-1600', '/devices/h-1600.webp', 13),
  ('h-800', 'DIRUI H-800', 'Máy xét nghiệm nước tiểu tự động DIRUI H-800', 'H-800', 'nuoc-tieu', 'Dirui', 'Trung Quốc', '240 mẫu/h, công nghệ nhỏ giọt chống nhiễm chéo, màn hình cảm ứng, đọc mã vạch', 'https://thietbiytegroup.com/san-pham/chi-tiet/h-800', '/devices/h-800.webp', 14),
  ('h-500', 'DIRUI H-500', 'Máy xét nghiệm nước tiểu DIRUI H-500', 'H-500', 'nuoc-tieu', 'Dirui', 'Trung Quốc', '514 test/giờ, 11 thông số, in kết quả ngay', 'https://thietbiytegroup.com/san-pham/chi-tiet/may-xet-nghiem-nuoc-tieu-dirui-h-500', '/devices/h-500.webp', 15),
  ('h-100', 'DIRUI H-100', 'Máy xét nghiệm nước tiểu DIRUI H-100', 'H-100', 'nuoc-tieu', 'Dirui', 'Trung Quốc', '60/120 que/giờ, nguồn sáng lạnh 4 bước sóng, xử lý que thải tự động, in kết quả ngay', 'https://thietbiytegroup.com/san-pham/chi-tiet/h-100', '/devices/h-100.webp', 16),
  ('dus-r-720', 'DFI DUS R-720', 'Máy xét nghiệm nước tiểu DFI DUS R-720', 'DUS R-720', 'nuoc-tieu', 'DFI', 'Hàn Quốc', '720 test/giờ, tự phân tích sau khi đặt que, kết nối LIS', 'https://thietbiytegroup.com/san-pham/chi-tiet/dus-r-720', '/devices/dus-r-720.webp', 17),
  ('dus-r-300', 'DFI DUS R-300', 'Máy xét nghiệm nước tiểu DFI DUS R-300', 'DUS R-300', 'nuoc-tieu', 'DFI', 'Hàn Quốc', '300 test/giờ, tối đa 1.000 test/giờ, khay nhiều que, kết nối LIS', 'https://thietbiytegroup.com/san-pham/chi-tiet/dus-r-300', '/devices/dus-r-300.webp', 18),
  ('dus-r-50s', 'DFI DUS R-50S', 'Máy xét nghiệm nước tiểu DFI DUS R-50S', 'DUS R-50S', 'nuoc-tieu', 'DFI', 'Hàn Quốc', 'kết quả sau 60 giây, tối đa 120 test/giờ, đo Microalbumin', 'https://thietbiytegroup.com/san-pham/chi-tiet/dus-r-50s', '/devices/dus-r-50s.webp', 19),
  ('ac9803', 'Audicom AC9803', 'Máy xét nghiệm điện giải Audicom AC9803 gồm các chất NA, K, CL, CA/LI', 'AC9803', 'dien-giai', 'Audicom', 'Trung Quốc', 'Máy xét nghiệm điện giải Audicom AC9803 đo K, Na, Cl, Ca hoặc Li, pH trong ≤90 giây, 26 vị trí mẫu, đọc mã vạch', 'https://thietbiytegroup.com/san-pham/chi-tiet/ac9803', '/devices/ac9803.webp', 20),
  ('ac9203', 'Audicom AC9203', 'Máy xét nghiệm điện giải Audicom AC9203', 'AC9203', 'dien-giai', 'Audicom', 'Trung Quốc', 'Máy xét nghiệm điện giải Audicom AC9203 đo K, Na, Cl, Ca, pH trong ≤45 giây với 160 µL mẫu, màn hình cảm ứng', 'https://thietbiytegroup.com/san-pham/chi-tiet/ac9203', '/devices/ac9203.webp', 21),
  ('quo-test', 'EKF Quo-Test HbA1c', 'Máy xét nghiệm HbA1c EKF', 'Quo-Test', 'hba1c', 'EKF', 'Đức', '4 µL máu đầu ngón tay, kết quả theo %, mmol/mol và eAG, lưu 7.000 kết quả', 'https://thietbiytegroup.com/san-pham/chi-tiet/hba1c', '/devices/quo-test.webp', 22),
  ('istar-500', 'YHLO iStar 500', 'Máy xét nghiệm miễn dịch hóa phát quang - iStar 500 YHLO', 'iStar 500', 'mien-dich', 'YHLO', 'Trung Quốc', 'đơn test, 36 test/giờ, kết quả đầu tiên sau 11 phút, 5 vị trí mẫu', 'https://thietbiytegroup.com/san-pham/chi-tiet/istar-500', '/devices/istar-500.webp', 23),
  ('ocg-102', 'Wondfo OCG-102', 'Máy xét nghiệm đông máu Wondfo OCG-102', 'OCG-102', 'dong-mau', 'Wondfo', 'Trung Quốc', 'que khô PT/INR, APTT, FIB, nặng 850 g, pin sạc, kết nối LIS', 'https://thietbiytegroup.com/san-pham/chi-tiet/ocg-102', '/devices/ocg-102.webp', 24)
on conflict (id) do nothing;

-- ===== Kinh doanh: khách hàng, cơ hội, báo giá, danh mục hàng hóa & dịch vụ =====
-- Vai trò mới. Trong cùng lần chạy, giá trị enum mới chưa dùng được dạng hằng (lỗi "unsafe use of new value")
-- nên mọi so sánh vai trò bên dưới đều ép sang text.
alter type user_role add value if not exists 'sales';
alter type user_role add value if not exists 'sales_manager';

-- Được dùng phân hệ kinh doanh: admin, trưởng bộ phận KD, nhân viên KD
create or replace function can_sell() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('admin', 'sales_manager', 'sales'), false)
$$;
-- Xem toàn bộ, duyệt báo giá, sửa danh mục, nhập giá tự do: admin + trưởng bộ phận KD
create or replace function is_sales_lead() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('admin', 'sales_manager'), false)
$$;

-- Khách hàng: thêm thông tin kinh doanh (mã tự sinh, MST, email, địa chỉ xuất hóa đơn/giao hàng, người phụ trách)
create sequence if not exists customer_seq;
alter table customers add column if not exists code text;
update customers set code = 'KH-' || lpad(nextval('customer_seq')::text, 4, '0') where code is null;
alter table customers alter column code set default ('KH-' || lpad(nextval('customer_seq')::text, 4, '0'));
alter table customers alter column code set not null;
create unique index if not exists customers_code_key on customers (code);
alter table customers add column if not exists kind text not null default 'benh_vien' check (kind in ('benh_vien', 'phong_kham', 'doanh_nghiep', 'ca_nhan'));
alter table customers add column if not exists tax_code text;
alter table customers add column if not exists email text;
alter table customers add column if not exists billing_address text;
alter table customers add column if not exists shipping_address text;
alter table customers add column if not exists note text;
alter table customers add column if not exists owner_id uuid references profiles on delete set null;
alter table customers add column if not exists created_by uuid references profiles on delete set null default auth.uid();
alter table customers add column if not exists updated_at timestamptz not null default now();

drop policy if exists customers_insert on customers;
create policy customers_insert on customers for insert to authenticated with check (is_staff() or can_sell());
drop policy if exists customers_update on customers;
create policy customers_update on customers for update to authenticated using (is_staff() or can_sell()) with check (is_staff() or can_sell());
drop policy if exists customers_delete on customers;
-- Xóa khách hàng kéo theo kế hoạch bảo trì/phân quyền quét nên chỉ admin + quản lý kỹ thuật
create policy customers_delete on customers for delete to authenticated using (is_staff());
-- Bộ phận kinh doanh sửa được thông tin khách hàng nhưng không đổi vùng check-in (tọa độ/bán kính) của KTV
create or replace function customers_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_staff() then new.lat := old.lat; new.lng := old.lng; new.radius_m := old.radius_m; end if;
  return new;
end $$;
drop trigger if exists customers_guard on customers;
create trigger customers_guard before update on customers for each row execute function customers_guard();

-- Danh mục hàng hóa & dịch vụ dùng cho báo giá. vat_rate null = không chịu thuế (KCT)
create table if not exists product_services (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) > 0),
  name text not null check (length(trim(name)) > 0),
  kind text not null default 'linh_kien' check (kind in ('thiet_bi', 'linh_kien', 'vat_tu', 'dich_vu')),
  unit text not null default 'Cái' check (length(trim(unit)) > 0),
  description text,
  price numeric(18, 0) not null default 0 check (price >= 0),
  vat_rate numeric(5, 2) check (vat_rate is null or vat_rate between 0 and 100),
  product_id text references products on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table product_services enable row level security;
drop policy if exists ps_select on product_services;
create policy ps_select on product_services for select to authenticated using (can_sell() or is_staff());
drop policy if exists ps_write on product_services;
create policy ps_write on product_services for all to authenticated using (is_sales_lead()) with check (is_sales_lead());

-- Cơ hội kinh doanh
create sequence if not exists opportunity_seq;
create table if not exists sales_opportunities (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('CH-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('opportunity_seq')::text, 4, '0')),
  name text not null check (length(trim(name)) > 0),
  customer_id uuid not null references customers on delete restrict,
  owner_id uuid references profiles on delete set null default auth.uid(),
  need text not null default 'mua_sam' check (need in ('mua_sam', 'sua_chua', 'bao_tri', 'khac')),
  expected_value numeric(18, 0) not null default 0 check (expected_value >= 0),
  expected_close date,
  stage text not null default 'moi' check (stage in ('moi', 'tiep_can', 'bao_gia', 'dam_phan', 'thang', 'thua')),
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists opp_customer_idx on sales_opportunities (customer_id);
alter table sales_opportunities enable row level security;
drop policy if exists opp_select on sales_opportunities;
create policy opp_select on sales_opportunities for select to authenticated
  using (is_sales_lead() or (can_sell() and (owner_id = auth.uid() or created_by = auth.uid())));
drop policy if exists opp_insert on sales_opportunities;
create policy opp_insert on sales_opportunities for insert to authenticated
  with check (can_sell() and created_by = auth.uid() and (is_sales_lead() or owner_id = auth.uid()));
drop policy if exists opp_update on sales_opportunities;
create policy opp_update on sales_opportunities for update to authenticated
  using (is_sales_lead() or (can_sell() and (owner_id = auth.uid() or created_by = auth.uid())))
  with check (is_sales_lead() or (can_sell() and owner_id = auth.uid()));
drop policy if exists opp_delete on sales_opportunities;
create policy opp_delete on sales_opportunities for delete to authenticated
  using (is_sales_lead() or (can_sell() and created_by = auth.uid() and stage = 'moi'));

-- Lịch sử liên hệ / hoạt động kinh doanh (theo khách hàng và/hoặc cơ hội)
create table if not exists sales_activities (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers on delete cascade,
  opportunity_id uuid references sales_opportunities on delete cascade,
  kind text not null default 'ghi_chu' check (kind in ('goi_dien', 'gap_mat', 'email', 'ghi_chu', 'cap_nhat')),
  content text not null check (length(trim(content)) > 0),
  at timestamptz not null default now(),
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (customer_id is not null or opportunity_id is not null)
);
create index if not exists act_customer_idx on sales_activities (customer_id, at desc);
create index if not exists act_opp_idx on sales_activities (opportunity_id, at desc);
alter table sales_activities enable row level security;
drop policy if exists act_select on sales_activities;
create policy act_select on sales_activities for select to authenticated using (can_sell());
drop policy if exists act_insert on sales_activities;
create policy act_insert on sales_activities for insert to authenticated with check (can_sell() and created_by = auth.uid());
drop policy if exists act_delete on sales_activities;
create policy act_delete on sales_activities for delete to authenticated using (is_sales_lead() or created_by = auth.uid());

-- Báo giá. Tiền: numeric làm tròn tới đồng; tổng tiền do database tính lại từ các dòng (không nhận từ trình duyệt)
create sequence if not exists quotation_seq;
create table if not exists quotations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  root_id uuid references quotations on delete set null,
  version int not null default 1 check (version >= 1),
  customer_id uuid not null references customers on delete restrict,
  opportunity_id uuid references sales_opportunities on delete set null,
  ticket_id uuid references tickets on delete set null,
  device_id uuid references devices on delete set null,
  contact_name text,
  address text,
  phone text,
  email text,
  subject text not null check (length(trim(subject)) > 0),
  issue_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  valid_until date,
  currency text not null default 'VND' check (currency = 'VND'),
  delivery_terms text,
  warranty_terms text,
  payment_terms text,
  validity_terms text,
  note text,
  status text not null default 'draft' check (status in ('draft', 'pending', 'approved', 'rejected', 'sent', 'accepted', 'declined', 'cancelled')),
  subtotal numeric(18, 0) not null default 0,
  discount_total numeric(18, 0) not null default 0,
  tax_total numeric(18, 0) not null default 0,
  total numeric(18, 0) not null default 0,
  owner_id uuid references profiles on delete set null default auth.uid(),
  created_by uuid references profiles on delete set null default auth.uid(),
  approved_by uuid references profiles on delete set null,
  approved_at timestamptz,
  sent_at timestamptz,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (valid_until is null or valid_until >= issue_date)
);
-- Điều khoản theo mẫu báo giá Trí Đức: giá cả (VAT/vận chuyển), địa điểm giao hàng
alter table quotations add column if not exists price_terms text;
alter table quotations add column if not exists delivery_place text;
create index if not exists quotations_customer_idx on quotations (customer_id);
create index if not exists quotations_status_idx on quotations (status, issue_date desc);

create table if not exists quotation_items (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references quotations on delete cascade,
  position int not null default 0,
  product_service_id uuid references product_services on delete set null,
  code text,
  name text not null check (length(trim(name)) > 0),
  description text,
  unit text not null default 'Cái' check (length(trim(unit)) > 0),
  quantity numeric(14, 3) not null check (quantity > 0 and quantity <= 1000000),
  unit_price numeric(18, 0) not null check (unit_price >= 0 and unit_price < 1000000000000),
  discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  vat_rate numeric(5, 2) check (vat_rate is null or vat_rate between 0 and 100),
  -- Thành tiền = SL × đơn giá; chiết khấu theo %; thuế trên số sau chiết khấu; mỗi bước làm tròn tới đồng (khớp lib/money.ts)
  amount numeric(18, 0) generated always as (round(quantity * unit_price, 0)) stored,
  discount numeric(18, 0) generated always as (round(round(quantity * unit_price, 0) * discount_pct / 100, 0)) stored,
  tax numeric(18, 0) generated always as (round((round(quantity * unit_price, 0) - round(round(quantity * unit_price, 0) * discount_pct / 100, 0)) * coalesce(vat_rate, 0) / 100, 0)) stored,
  created_at timestamptz not null default now()
);
create index if not exists qitems_quotation_idx on quotation_items (quotation_id, position);

create table if not exists quotation_approval_history (
  id uuid primary key default gen_random_uuid(),
  quotation_id uuid not null references quotations on delete cascade,
  action text not null,
  from_status text,
  to_status text,
  note text,
  actor_id uuid references profiles on delete set null default auth.uid(),
  at timestamptz not null default now()
);
create index if not exists qhist_quotation_idx on quotation_approval_history (quotation_id, at);

-- Nhật ký thay đổi chung (chỉ ghi qua trigger)
create table if not exists audit_logs (
  id bigserial primary key,
  table_name text not null,
  row_id text,
  action text not null,
  actor_id uuid,
  at timestamptz not null default now(),
  old_data jsonb,
  new_data jsonb
);
create index if not exists audit_row_idx on audit_logs (table_name, row_id, at desc);
alter table audit_logs enable row level security;
drop policy if exists audit_select on audit_logs;
create policy audit_select on audit_logs for select to authenticated using (is_sales_lead());

create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into audit_logs (table_name, row_id, action, actor_id, old_data, new_data)
  values (tg_table_name, (case when tg_op = 'DELETE' then old.id else new.id end)::text, lower(tg_op), auth.uid(),
    case when tg_op <> 'INSERT' then to_jsonb(old) end, case when tg_op <> 'DELETE' then to_jsonb(new) end);
  return null;
end $$;
drop trigger if exists audit_customers on customers;
create trigger audit_customers after insert or update or delete on customers for each row execute function audit_row();
drop trigger if exists audit_product_services on product_services;
create trigger audit_product_services after insert or update or delete on product_services for each row execute function audit_row();
drop trigger if exists audit_opportunities on sales_opportunities;
create trigger audit_opportunities after insert or update or delete on sales_opportunities for each row execute function audit_row();
drop trigger if exists audit_quotations on quotations;
create trigger audit_quotations after insert or update or delete on quotations for each row execute function audit_row();
drop trigger if exists audit_quotation_items on quotation_items;
create trigger audit_quotation_items after insert or update or delete on quotation_items for each row execute function audit_row();

-- Mã báo giá: <tiền tố>-YYMM-0001 từ sequence (không trùng khi tạo đồng thời); phiên bản sau: <mã gốc>-V2...
-- Tiền tố đổi được ở app_settings key 'quote.prefix'
create or replace function quotations_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- root_id/version chỉ đặt được qua quotation_copy()
  if coalesce(current_setting('app.quote_copy', true), '') <> '1' then new.root_id := null; end if;
  new.status := 'draft';
  new.approved_by := null; new.approved_at := null; new.sent_at := null; new.decided_at := null;
  new.subtotal := 0; new.discount_total := 0; new.tax_total := 0; new.total := 0;
  if new.root_id is not null then
    new.code := (select code from quotations where id = new.root_id) || '-V' || new.version;
  else
    new.version := 1;
    new.code := coalesce((select nullif(trim(value), '') from app_settings where key = 'quote.prefix'), 'BG')
      || '-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('quotation_seq')::text, 4, '0');
  end if;
  return new;
end $$;
drop trigger if exists quotations_insert on quotations;
create trigger quotations_insert before insert on quotations for each row execute function quotations_before_insert();

-- Sửa báo giá: tổng tiền luôn tính lại từ dòng; trạng thái/duyệt chỉ đổi qua quotation_action();
-- đã gửi duyệt trở đi thì không sửa nội dung (tạo phiên bản mới)
create or replace function quotations_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare via_action boolean := coalesce(current_setting('app.quote_action', true), '') = '1';
  skip text[] := array['updated_at', 'subtotal', 'discount_total', 'tax_total', 'total'];
begin
  if auth_system() then return new; end if;
  new.code := old.code; new.root_id := old.root_id; new.version := old.version; new.created_by := old.created_by; new.created_at := old.created_at;
  if not via_action then
    if new.status is distinct from old.status then raise exception 'Đổi trạng thái báo giá phải dùng các nút Gửi duyệt / Duyệt / Từ chối / Đã gửi khách'; end if;
    new.approved_by := old.approved_by; new.approved_at := old.approved_at; new.sent_at := old.sent_at; new.decided_at := old.decided_at;
    if old.status not in ('draft', 'rejected') and (to_jsonb(new) - skip) is distinct from (to_jsonb(old) - skip) then
      raise exception 'Báo giá đã gửi duyệt, không sửa được nữa. Hãy tạo phiên bản mới';
    end if;
  end if;
  select coalesce(sum(amount), 0), coalesce(sum(discount), 0), coalesce(sum(tax), 0)
    into new.subtotal, new.discount_total, new.tax_total from quotation_items where quotation_id = new.id;
  new.total := new.subtotal - new.discount_total + new.tax_total;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists quotations_update on quotations;
create trigger quotations_update before update on quotations for each row execute function quotations_before_update();

-- Dòng báo giá: nhân viên KD chỉ chọn từ danh mục và dùng đúng giá/thuế danh mục; trưởng bộ phận/admin được nhập tự do
create or replace function quotation_items_before() returns trigger
language plpgsql security definer set search_path = public as $$
declare ps product_services%rowtype;
begin
  if new.product_service_id is not null then
    select * into ps from product_services where id = new.product_service_id;
    if not found then raise exception 'Mặt hàng không có trong danh mục'; end if;
    new.code := coalesce(nullif(trim(new.code), ''), ps.code);
    new.name := coalesce(nullif(trim(new.name), ''), ps.name);
    new.unit := coalesce(nullif(trim(new.unit), ''), ps.unit);
  end if;
  if not is_sales_lead() and coalesce(current_setting('app.quote_copy', true), '') <> '1' then
    if new.product_service_id is null then raise exception 'Chỉ trưởng bộ phận kinh doanh được nhập mặt hàng ngoài danh mục'; end if;
    if not ps.active then raise exception 'Mặt hàng đã ngừng kinh doanh'; end if;
    new.unit_price := ps.price;
    new.vat_rate := ps.vat_rate;
    -- Không đổi tên/mã/ĐVT của mặt hàng danh mục (tránh bán hàng đắt với giá hàng rẻ)
    new.code := ps.code; new.name := ps.name; new.unit := ps.unit;
    if new.discount_pct > coalesce((select nullif(trim(value), '')::numeric from app_settings where key = 'quote.max_discount_sales'), 0) then
      raise exception 'Chiết khấu vượt mức cho phép của nhân viên kinh doanh, nhờ trưởng bộ phận kinh doanh';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists quotation_items_check on quotation_items;
create trigger quotation_items_check before insert or update on quotation_items for each row execute function quotation_items_before();

-- Dòng đổi -> tính lại tổng của báo giá
create or replace function quotation_items_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update quotations set updated_at = now() where id = coalesce(new.quotation_id, old.quotation_id);
  return null;
end $$;
drop trigger if exists quotation_items_total on quotation_items;
create trigger quotation_items_total after insert or update or delete on quotation_items for each row execute function quotation_items_after();

-- Ghi lịch sử khi tạo báo giá
create or replace function quotations_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Bản sao/phiên bản mới: quotation_copy() tự ghi lịch sử
  if coalesce(current_setting('app.quote_copy', true), '') <> '1' then
    insert into quotation_approval_history (quotation_id, action, to_status, actor_id) values (new.id, 'create', new.status, auth.uid());
  end if;
  return null;
end $$;
drop trigger if exists quotations_created on quotations;
create trigger quotations_created after insert on quotations for each row execute function quotations_after_insert();

-- Phiếu sửa chữa có thuộc khách hàng không (NVKD không đọc bảng tickets nên kiểm bằng hàm quyền định nghĩa)
create or replace function ticket_of_customer(p_ticket uuid, p_customer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from tickets where id = p_ticket and customer_id = p_customer)
$$;

alter table quotations enable row level security;
alter table quotation_items enable row level security;
alter table quotation_approval_history enable row level security;
-- Nhân viên KD: báo giá mình lập/phụ trách; trưởng bộ phận + admin: tất cả
drop policy if exists q_select on quotations;
create policy q_select on quotations for select to authenticated
  using (is_sales_lead() or (can_sell() and (owner_id = auth.uid() or created_by = auth.uid())));
drop policy if exists q_insert on quotations;
create policy q_insert on quotations for insert to authenticated
  with check (can_sell() and created_by = auth.uid() and (is_sales_lead() or owner_id = auth.uid()) and (opportunity_id is null or exists (select 1 from sales_opportunities o where o.id = opportunity_id))
    and (ticket_id is null or ticket_of_customer(ticket_id, customer_id)));
drop policy if exists q_update on quotations;
create policy q_update on quotations for update to authenticated
  using (is_sales_lead() or (can_sell() and (owner_id = auth.uid() or created_by = auth.uid())))
  with check ((is_sales_lead() or (can_sell() and (owner_id = auth.uid() or created_by = auth.uid()))) and (opportunity_id is null or exists (select 1 from sales_opportunities o where o.id = opportunity_id))
    and (ticket_id is null or ticket_of_customer(ticket_id, customer_id)));
drop policy if exists q_delete on quotations;
create policy q_delete on quotations for delete to authenticated
  using (status = 'draft' and (is_sales_lead() or (can_sell() and created_by = auth.uid())));

drop policy if exists qi_select on quotation_items;
create policy qi_select on quotation_items for select to authenticated
  using (exists (select 1 from quotations q where q.id = quotation_id));
drop policy if exists qi_write on quotation_items;
create policy qi_write on quotation_items for all to authenticated
  using (exists (select 1 from quotations q where q.id = quotation_id and q.status in ('draft', 'rejected')))
  with check (exists (select 1 from quotations q where q.id = quotation_id and q.status in ('draft', 'rejected')));

drop policy if exists qh_select on quotation_approval_history;
create policy qh_select on quotation_approval_history for select to authenticated
  using (exists (select 1 from quotations q where q.id = quotation_id));

-- Chuyển trạng thái báo giá (một nơi duy nhất), ghi lịch sử + báo cho người liên quan
create or replace function quotation_action(p_id uuid, p_action text, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare q quotations%rowtype; v_uid uuid := auth.uid(); v_lead boolean := is_sales_lead(); v_to text;
begin
  if not can_sell() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  select * into q from quotations where id = p_id for update;
  if not found then raise exception 'Không tìm thấy báo giá'; end if;
  if not v_lead and q.owner_id is distinct from v_uid and q.created_by is distinct from v_uid then
    raise exception 'Bạn không có quyền với báo giá này';
  end if;
  v_to := case p_action
    when 'submit' then case when q.status in ('draft', 'rejected') then 'pending' end
    when 'approve' then case when q.status = 'pending' then 'approved' end
    when 'reject' then case when q.status = 'pending' then 'rejected' end
    when 'send' then case when q.status = 'approved' then 'sent' end
    when 'accept' then case when q.status = 'sent' then 'accepted' end
    when 'decline' then case when q.status = 'sent' then 'declined' end
    when 'cancel' then case when q.status not in ('accepted', 'declined', 'cancelled') then 'cancelled' end
  end;
  if v_to is null then raise exception 'Không thể thực hiện thao tác này ở trạng thái hiện tại'; end if;
  if p_action in ('approve', 'reject') and not v_lead then raise exception 'Chỉ trưởng bộ phận kinh doanh hoặc quản trị viên được duyệt báo giá'; end if;
  if p_action = 'approve' and q.created_by = v_uid and my_role()::text <> 'admin' then raise exception 'Không được tự duyệt báo giá do mình lập'; end if;
  if p_action = 'reject' and coalesce(trim(p_note), '') = '' then raise exception 'Nhập lý do từ chối'; end if;
  if p_action = 'submit' and not exists (select 1 from quotation_items where quotation_id = p_id) then raise exception 'Báo giá chưa có dòng hàng nào'; end if;

  perform set_config('app.quote_action', '1', true);
  update quotations set status = v_to,
    approved_by = case when p_action = 'approve' then v_uid when p_action = 'submit' then null else approved_by end,
    approved_at = case when p_action = 'approve' then now() when p_action = 'submit' then null else approved_at end,
    sent_at = case when p_action = 'send' then now() else sent_at end,
    decided_at = case when p_action in ('accept', 'decline') then now() else decided_at end
  where id = p_id;
  perform set_config('app.quote_action', '', true);
  insert into quotation_approval_history (quotation_id, action, from_status, to_status, note, actor_id)
  values (p_id, p_action, q.status, v_to, nullif(trim(p_note), ''), v_uid);

  if p_action = 'accept' and q.opportunity_id is not null then
    update sales_opportunities set stage = 'thang', updated_at = now()
    where id = q.opportunity_id and (v_lead or owner_id = v_uid or created_by = v_uid);
  end if;
  if p_action = 'submit' then
    insert into notifications (user_id, title, body, link)
    select id, 'Báo giá chờ duyệt', q.code || ' – ' || q.subject, '/bao-gia/' || p_id
    from profiles where active and role::text in ('admin', 'sales_manager') and id <> v_uid;
  elsif p_action in ('approve', 'reject') and q.owner_id is not null and q.owner_id <> v_uid then
    insert into notifications (user_id, title, body, link)
    values (q.owner_id, case when p_action = 'approve' then 'Báo giá đã được duyệt' else 'Báo giá bị từ chối' end,
      q.code || ' – ' || q.subject || coalesce(': ' || nullif(trim(p_note), ''), ''), '/bao-gia/' || p_id);
  end if;
  return v_to;
end $$;
grant execute on function quotation_action(uuid, text, text) to authenticated;

-- Nhân bản (báo giá mới, mã mới) hoặc tạo phiên bản mới (cùng mã gốc, -V2...) kèm toàn bộ dòng
create or replace function quotation_copy(p_id uuid, p_new_version boolean default false) returns uuid
language plpgsql security definer set search_path = public as $$
declare q quotations%rowtype; v_uid uuid := auth.uid(); v_id uuid; v_root uuid; v_ver int := 1;
begin
  if not can_sell() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  select * into q from quotations where id = p_id;
  if not found or not (is_sales_lead() or q.owner_id = v_uid or q.created_by = v_uid) then raise exception 'Không tìm thấy báo giá'; end if;
  if p_new_version then
    v_root := coalesce(q.root_id, q.id);
    select max(version) + 1 into v_ver from quotations where id = v_root or root_id = v_root;
  end if;
  perform set_config('app.quote_copy', '1', true);
  insert into quotations (root_id, version, customer_id, opportunity_id, ticket_id, device_id, contact_name, address, phone, email, subject,
    valid_until, price_terms, delivery_terms, delivery_place, warranty_terms, payment_terms, validity_terms, note, owner_id, created_by)
  values (v_root, v_ver, q.customer_id, q.opportunity_id, q.ticket_id, q.device_id, q.contact_name, q.address, q.phone, q.email, q.subject,
    case when q.valid_until is null then null else (now() at time zone 'Asia/Ho_Chi_Minh')::date + (q.valid_until - q.issue_date) end,
    q.price_terms, q.delivery_terms, q.delivery_place, q.warranty_terms, q.payment_terms, q.validity_terms, q.note,
    case when is_sales_lead() then coalesce(q.owner_id, v_uid) else v_uid end, v_uid)
  returning id into v_id;
  -- Chép nguyên dòng đã báo (giá đã qua kiểm tra lúc lập), cờ chỉ có hiệu lực trong giao dịch này
  perform set_config('app.quote_copy', '1', true);
  insert into quotation_items (quotation_id, position, product_service_id, code, name, description, unit, quantity, unit_price, discount_pct, vat_rate)
  select v_id, position, product_service_id, code, name, description, unit, quantity, unit_price, discount_pct, vat_rate from quotation_items where quotation_id = p_id;
  perform set_config('app.quote_copy', '', true);
  insert into quotation_approval_history (quotation_id, action, note, actor_id)
  values (v_id, case when p_new_version then 'new_version' else 'clone' end, 'Từ ' || q.code, v_uid);
  return v_id;
end $$;
grant execute on function quotation_copy(uuid, boolean) to authenticated;

-- Lưu báo giá (tạo mới khi p_id null) và thay toàn bộ dòng, tất cả trong một giao dịch.
-- security invoker: RLS + trigger kiểm giá/tính tiền vẫn áp dụng như gọi trực tiếp
create or replace function quotation_save(p_id uuid, p_data jsonb, p_items jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare v_id uuid := p_id; v_status text; it jsonb; n int := 0;
begin
  if not can_sell() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) > 300 then raise exception 'Danh sách hàng hóa không hợp lệ'; end if;
  if nullif(trim(p_data ->> 'subject'), '') is null then raise exception 'Nhập nội dung báo giá'; end if;
  if nullif(p_data ->> 'customer_id', '') is null then raise exception 'Chọn khách hàng'; end if;
  if v_id is null then
    insert into quotations (customer_id, subject) values ((p_data ->> 'customer_id')::uuid, trim(p_data ->> 'subject')) returning id into v_id; -- owner_id/created_by = auth.uid() theo mặc định cột
  else
    select status into v_status from quotations where id = v_id;
    if not found then raise exception 'Không tìm thấy báo giá'; end if;
    if v_status not in ('draft', 'rejected') then raise exception 'Báo giá đã gửi duyệt, không sửa được nữa. Hãy tạo phiên bản mới'; end if;
  end if;
  update quotations set
    customer_id = (p_data ->> 'customer_id')::uuid,
    subject = trim(p_data ->> 'subject'),
    contact_name = nullif(trim(p_data ->> 'contact_name'), ''),
    address = nullif(trim(p_data ->> 'address'), ''),
    phone = nullif(trim(p_data ->> 'phone'), ''),
    email = nullif(trim(p_data ->> 'email'), ''),
    ticket_id = nullif(p_data ->> 'ticket_id', '')::uuid,
    device_id = nullif(p_data ->> 'device_id', '')::uuid,
    opportunity_id = nullif(p_data ->> 'opportunity_id', '')::uuid,
    issue_date = coalesce(nullif(p_data ->> 'issue_date', '')::date, issue_date),
    valid_until = nullif(p_data ->> 'valid_until', '')::date,
    price_terms = nullif(trim(p_data ->> 'price_terms'), ''),
    delivery_terms = nullif(trim(p_data ->> 'delivery_terms'), ''),
    delivery_place = nullif(trim(p_data ->> 'delivery_place'), ''),
    warranty_terms = nullif(trim(p_data ->> 'warranty_terms'), ''),
    payment_terms = nullif(trim(p_data ->> 'payment_terms'), ''),
    validity_terms = nullif(trim(p_data ->> 'validity_terms'), ''),
    note = nullif(trim(p_data ->> 'note'), '')
  where id = v_id;
  if not found then raise exception 'Bạn không có quyền sửa báo giá này'; end if;
  delete from quotation_items where quotation_id = v_id;
  for it in select * from jsonb_array_elements(p_items) loop
    n := n + 1;
    if coalesce(nullif(it ->> 'quantity', '')::numeric, 0) <= 0 then raise exception 'Dòng %: số lượng phải lớn hơn 0', n; end if;
    insert into quotation_items (quotation_id, position, product_service_id, code, name, description, unit, quantity, unit_price, discount_pct, vat_rate)
    values (v_id, n, nullif(it ->> 'product_service_id', '')::uuid, nullif(trim(it ->> 'code'), ''), coalesce(trim(it ->> 'name'), ''),
      nullif(trim(it ->> 'description'), ''), coalesce(nullif(trim(it ->> 'unit'), ''), 'Cái'), (it ->> 'quantity')::numeric,
      coalesce(nullif(it ->> 'unit_price', '')::numeric, 0), coalesce(nullif(it ->> 'discount_pct', '')::numeric, 0), nullif(it ->> 'vat_rate', '')::numeric);
  end loop;
  return v_id;
end $$;
grant execute on function quotation_save(uuid, jsonb, jsonb) to authenticated;

-- Phiếu sửa chữa của khách hàng cho trang chi tiết khách hàng (nhân viên KD không đọc trực tiếp bảng tickets)
create or replace function customer_tickets(p_customer uuid)
returns table (id uuid, code text, title text, status ticket_status, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, t.code, t.title, t.status, t.created_at from tickets t
  where t.customer_id = p_customer and (can_sell() or is_staff())
  order by t.created_at desc limit 30
$$;
grant execute on function customer_tickets(uuid) to authenticated;

-- Cấu hình công ty dùng cho báo giá/PDF (thông tin pháp lý, ngân hàng, tiền tố mã): mọi người dùng nội bộ đọc, chỉ admin sửa.
-- Chỉ mở các key company.* / quote.* (push_secret vẫn kín)
drop policy if exists settings_select on app_settings;
create policy settings_select on app_settings for select to authenticated
  using (my_role() is not null and (key like 'company.%' or key like 'quote.%'));
drop policy if exists settings_write on app_settings;
create policy settings_write on app_settings for all to authenticated
  using (my_role()::text = 'admin' and (key like 'company.%' or key like 'quote.%'))
  with check (my_role()::text = 'admin' and (key like 'company.%' or key like 'quote.%'));


-- ===== ĐI VIỆN (BÁO CÁO THĂM KHÁCH HÀNG) =====
create sequence if not exists sales_visit_seq;
create table if not exists sales_visits (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('TV-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('sales_visit_seq')::text, 4, '0')),
  customer_id uuid not null references customers(id) on delete restrict,
  opportunity_id uuid references sales_opportunities(id) on delete set null,
  visited_at timestamptz not null default now(),
  checkin_lat numeric,
  checkin_lng numeric,
  checkin_accuracy numeric,
  department text,
  met_name text,
  met_title text,
  met_phone text,
  purpose text check (purpose in ('gioi_thieu', 'cham_soc', 'khao_sat', 'bao_gia', 'thu_no', 'xu_ly_su_co', 'khac')),
  summary text not null check (length(trim(summary)) > 0),
  equipment_notes text,
  competitor text,
  budget numeric,
  decision_time text,
  potential text check (potential in ('thap', 'trung_binh', 'cao')),
  next_step text,
  next_date date,
  status text not null default 'nhap' check (status in ('nhap', 'hoan_tat')),
  created_by uuid references profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists visits_customer_idx on sales_visits (customer_id);
create index if not exists visits_visited_idx on sales_visits (visited_at desc);

create table if not exists sales_visit_needs (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references sales_visits(id) on delete cascade,
  kind text check (kind in ('mua_moi', 'thay_the', 'sua_chua', 'bao_tri', 'hoa_chat_vat_tu', 'dao_tao', 'khac')),
  device_id uuid references devices(id) on delete set null,
  product_service_id uuid references product_services(id) on delete set null,
  description text,
  quantity numeric default 1,
  priority text default 'trung_binh',
  converted_opportunity_id uuid references sales_opportunities(id) on delete set null,
  converted_ticket_id uuid references tickets(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists visit_needs_visit_idx on sales_visit_needs (visit_id);

alter table sales_visits enable row level security;
alter table sales_visit_needs enable row level security;

-- RLS sales_visits: NVKD chỉ thấy/sửa của mình; trưởng bộ phận + admin thấy toàn bộ
drop policy if exists visits_select on sales_visits;
create policy visits_select on sales_visits for select to authenticated
  using (is_sales_lead() or (can_sell() and created_by = auth.uid()));

drop policy if exists visits_insert on sales_visits;
create policy visits_insert on sales_visits for insert to authenticated
  with check (can_sell() and created_by = auth.uid());

drop policy if exists visits_update on sales_visits;
create policy visits_update on sales_visits for update to authenticated
  using (is_sales_lead() or (can_sell() and created_by = auth.uid()))
  with check (is_sales_lead() or (can_sell() and created_by = auth.uid()));

create or replace function sales_visits_guard() returns trigger
language plpgsql as $$
begin
  if auth_system() then return new; end if;
  if old.status = 'hoan_tat' and not is_sales_lead() then
    raise exception 'Báo cáo đi viện đã hoàn tất, không sửa được nữa';
  end if;
  return new;
end $$;
drop trigger if exists sales_visits_guard on sales_visits;
create trigger sales_visits_guard before update on sales_visits
for each row execute function sales_visits_guard();

drop policy if exists visits_delete on sales_visits;
create policy visits_delete on sales_visits for delete to authenticated
  using (status = 'nhap' and (is_sales_lead() or (can_sell() and created_by = auth.uid())));

-- RLS sales_visit_needs: theo báo cáo đi viện tương ứng
drop policy if exists visit_needs_select on sales_visit_needs;
create policy visit_needs_select on sales_visit_needs for select to authenticated
  using (exists (select 1 from sales_visits v where v.id = visit_id and (is_sales_lead() or (can_sell() and v.created_by = auth.uid()))));

drop policy if exists visit_needs_insert on sales_visit_needs;
create policy visit_needs_insert on sales_visit_needs for insert to authenticated
  with check (exists (select 1 from sales_visits v where v.id = visit_id and (is_sales_lead() or (can_sell() and v.created_by = auth.uid() and v.status = 'nhap'))));

drop policy if exists visit_needs_update on sales_visit_needs;
create policy visit_needs_update on sales_visit_needs for update to authenticated
  using (exists (select 1 from sales_visits v where v.id = visit_id and (is_sales_lead() or (can_sell() and v.created_by = auth.uid() and v.status = 'nhap'))))
  with check (exists (select 1 from sales_visits v where v.id = visit_id and (is_sales_lead() or (can_sell() and v.created_by = auth.uid()))));

drop policy if exists visit_needs_delete on sales_visit_needs;
create policy visit_needs_delete on sales_visit_needs for delete to authenticated
  using (exists (select 1 from sales_visits v where v.id = visit_id and (is_sales_lead() or (can_sell() and v.created_by = auth.uid() and v.status = 'nhap'))));

drop trigger if exists audit_sales_visits on sales_visits;
create trigger audit_sales_visits after insert or update or delete on sales_visits for each row execute function audit_row();

drop trigger if exists audit_sales_visit_needs on sales_visit_needs;
create trigger audit_sales_visit_needs after insert or update or delete on sales_visit_needs for each row execute function audit_row();

-- Trigger khi hoàn tất đi viện: thêm hoạt động gặp mặt + tạo thông báo nhắc việc nếu có ngày hẹn
create or replace function on_visit_status_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'hoan_tat' and (tg_op = 'INSERT' or old.status <> 'hoan_tat') then
    insert into sales_activities (customer_id, opportunity_id, kind, content, at, created_by)
    values (new.customer_id, new.opportunity_id, 'gap_mat', coalesce(new.summary, 'Đi viện: ' || new.code), coalesce(new.visited_at, now()), coalesce(new.created_by, auth.uid()));

    if new.next_date is not null and new.created_by is not null then
      insert into notifications (user_id, title, body, link)
      values (new.created_by, 'Nhắc việc tiếp theo sau khi đi viện: ' || new.code, coalesce(new.next_step, 'Hẹn ngày ' || to_char(new.next_date, 'DD/MM/YYYY')), '/di-vien/' || new.id);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists visit_after_status on sales_visits;
create trigger visit_after_status after insert or update of status on sales_visits
for each row execute function on_visit_status_change();

-- Hàm visit_save: lưu báo cáo và danh sách nhu cầu trong 1 giao dịch
create or replace function visit_save(p_id uuid, p_data jsonb, p_needs jsonb) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_id uuid := p_id;
  v_status text;
  it jsonb;
begin
  if not can_sell() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  if nullif(p_data ->> 'customer_id', '') is null then raise exception 'Chọn khách hàng'; end if;
  if nullif(trim(p_data ->> 'summary'), '') is null then raise exception 'Nhập tóm tắt buổi gặp'; end if;

  if v_id is null then
    insert into sales_visits (
      customer_id, opportunity_id, visited_at, checkin_lat, checkin_lng, checkin_accuracy,
      department, met_name, met_title, met_phone, purpose, summary, equipment_notes, competitor,
      budget, decision_time, potential, next_step, next_date, status
    ) values (
      (p_data ->> 'customer_id')::uuid,
      nullif(p_data ->> 'opportunity_id', '')::uuid,
      coalesce(nullif(p_data ->> 'visited_at', '')::timestamptz, now()),
      nullif(p_data ->> 'checkin_lat', '')::numeric,
      nullif(p_data ->> 'checkin_lng', '')::numeric,
      nullif(p_data ->> 'checkin_accuracy', '')::numeric,
      nullif(trim(p_data ->> 'department'), ''),
      nullif(trim(p_data ->> 'met_name'), ''),
      nullif(trim(p_data ->> 'met_title'), ''),
      nullif(trim(p_data ->> 'met_phone'), ''),
      coalesce(nullif(trim(p_data ->> 'purpose'), ''), 'gioi_thieu'),
      trim(p_data ->> 'summary'),
      nullif(trim(p_data ->> 'equipment_notes'), ''),
      nullif(trim(p_data ->> 'competitor'), ''),
      nullif(p_data ->> 'budget', '')::numeric,
      nullif(trim(p_data ->> 'decision_time'), ''),
      coalesce(nullif(trim(p_data ->> 'potential'), ''), 'trung_binh'),
      nullif(trim(p_data ->> 'next_step'), ''),
      nullif(p_data ->> 'next_date', '')::date,
      coalesce(nullif(trim(p_data ->> 'status'), ''), 'nhap')
    ) returning id into v_id;
  else
    select status into v_status from sales_visits where id = v_id;
    if not found then raise exception 'Không tìm thấy báo cáo đi viện'; end if;
    if v_status = 'hoan_tat' and not is_sales_lead() then
      raise exception 'Báo cáo đi viện đã hoàn tất, không sửa được nữa';
    end if;

    update sales_visits set
      customer_id = (p_data ->> 'customer_id')::uuid,
      opportunity_id = nullif(p_data ->> 'opportunity_id', '')::uuid,
      visited_at = coalesce(nullif(p_data ->> 'visited_at', '')::timestamptz, visited_at),
      checkin_lat = coalesce(nullif(p_data ->> 'checkin_lat', '')::numeric, checkin_lat),
      checkin_lng = coalesce(nullif(p_data ->> 'checkin_lng', '')::numeric, checkin_lng),
      checkin_accuracy = coalesce(nullif(p_data ->> 'checkin_accuracy', '')::numeric, checkin_accuracy),
      department = nullif(trim(p_data ->> 'department'), ''),
      met_name = nullif(trim(p_data ->> 'met_name'), ''),
      met_title = nullif(trim(p_data ->> 'met_title'), ''),
      met_phone = nullif(trim(p_data ->> 'met_phone'), ''),
      purpose = coalesce(nullif(trim(p_data ->> 'purpose'), ''), purpose),
      summary = trim(p_data ->> 'summary'),
      equipment_notes = nullif(trim(p_data ->> 'equipment_notes'), ''),
      competitor = nullif(trim(p_data ->> 'competitor'), ''),
      budget = nullif(p_data ->> 'budget', '')::numeric,
      decision_time = nullif(trim(p_data ->> 'decision_time'), ''),
      potential = coalesce(nullif(trim(p_data ->> 'potential'), ''), potential),
      next_step = nullif(trim(p_data ->> 'next_step'), ''),
      next_date = nullif(p_data ->> 'next_date', '')::date,
      status = coalesce(nullif(trim(p_data ->> 'status'), ''), status),
      updated_at = now()
    where id = v_id;
  end if;

  -- Xóa nhu cầu cũ chưa chuyển đổi để chèn lại
  delete from sales_visit_needs where visit_id = v_id and converted_opportunity_id is null and converted_ticket_id is null;

  if jsonb_typeof(p_needs) = 'array' then
    for it in select * from jsonb_array_elements(p_needs) loop
      insert into sales_visit_needs (
        visit_id, kind, device_id, product_service_id, description, quantity, priority
      ) values (
        v_id,
        coalesce(nullif(trim(it ->> 'kind'), ''), 'khac'),
        nullif(it ->> 'device_id', '')::uuid,
        nullif(it ->> 'product_service_id', '')::uuid,
        nullif(trim(it ->> 'description'), ''),
        coalesce(nullif(it ->> 'quantity', '')::numeric, 1),
        coalesce(nullif(trim(it ->> 'priority'), ''), 'trung_binh')
      );
    end loop;
  end if;

  return v_id;
end $$;
grant execute on function visit_save(uuid, jsonb, jsonb) to authenticated;

-- Hàm visit_to_opportunity: chuyển nhu cầu thành cơ hội kinh doanh
create or replace function visit_to_opportunity(p_need uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_need record;
  v_opp_id uuid;
begin
  if not can_sell() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  select n.*, v.customer_id, v.created_by, v.code as visit_code
  into v_need from sales_visit_needs n join sales_visits v on v.id = n.visit_id where n.id = p_need;
  if not found then raise exception 'Không tìm thấy nhu cầu'; end if;
  if not is_sales_lead() and v_need.created_by <> auth.uid() then
    raise exception 'Bạn không có quyền chuyển đổi nhu cầu này';
  end if;
  if v_need.converted_opportunity_id is not null then
    return v_need.converted_opportunity_id;
  end if;

  insert into sales_opportunities (name, customer_id, need, owner_id, created_by)
  values (
    coalesce(nullif(trim(v_need.description), ''), 'Cơ hội từ ' || v_need.visit_code),
    v_need.customer_id,
    case
      when v_need.kind in ('mua_moi', 'thay_the') then 'mua_sam'
      when v_need.kind = 'sua_chua' then 'sua_chua'
      when v_need.kind = 'bao_tri' then 'bao_tri'
      else 'khac'
    end,
    v_need.created_by,
    v_need.created_by
  ) returning id into v_opp_id;

  update sales_visit_needs set converted_opportunity_id = v_opp_id where id = p_need;

  insert into sales_activities (customer_id, opportunity_id, kind, content, at, created_by)
  values (v_need.customer_id, v_opp_id, 'gap_mat', 'Tạo cơ hội từ đợt đi viện ' || v_need.visit_code, now(), auth.uid());

  return v_opp_id;
end $$;
grant execute on function visit_to_opportunity(uuid) to authenticated;

-- Hàm visit_request_repair: tạo phiếu sửa chữa từ nhu cầu đi viện
create or replace function visit_request_repair(p_need uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_need record;
  v_ticket_id uuid;
  v_prio ticket_priority;
begin
  if not can_sell() then raise exception 'Bạn không có quyền thực hiện thao tác này'; end if;
  select n.*, v.customer_id, v.created_by, v.code as visit_code
  into v_need from sales_visit_needs n join sales_visits v on v.id = n.visit_id where n.id = p_need;
  if not found then raise exception 'Không tìm thấy nhu cầu'; end if;
  if not is_sales_lead() and v_need.created_by <> auth.uid() then
    raise exception 'Bạn không có quyền chuyển đổi nhu cầu này';
  end if;
  if v_need.converted_ticket_id is not null then
    return v_need.converted_ticket_id;
  end if;

  v_prio := case
    when v_need.priority in ('khan_cap', 'urgent') then 'urgent'::ticket_priority
    when v_need.priority in ('cao', 'high') then 'high'::ticket_priority
    when v_need.priority in ('thap', 'low') then 'low'::ticket_priority
    else 'normal'::ticket_priority
  end;

  insert into tickets (title, description, customer_id, device_id, priority, status)
  values (
    'Yêu cầu từ kinh doanh: ' || coalesce(nullif(trim(v_need.description), ''), 'Sửa chữa từ ' || v_need.visit_code),
    'Yêu cầu tạo từ báo cáo đi viện ' || v_need.visit_code || case when v_need.description is not null then ': ' || v_need.description else '' end,
    v_need.customer_id,
    v_need.device_id,
    v_prio,
    'new'
  ) returning id into v_ticket_id;

  update sales_visit_needs set converted_ticket_id = v_ticket_id where id = p_need;

  insert into notifications (user_id, title, body, link)
  select id, 'Yêu cầu sửa chữa mới từ kinh doanh', 'Phiếu ' || (select code from tickets where id = v_ticket_id) || ' từ báo cáo đi viện ' || v_need.visit_code, '/phieu/' || v_ticket_id
  from profiles where role in ('admin', 'manager') and active = true;

  return v_ticket_id;
end $$;
grant execute on function visit_request_repair(uuid) to authenticated;

-- ===== Kho: nhà cung cấp, phiếu nhập kho (01-VT) / xuất kho (02-VT), tồn kho, đề nghị đặt hàng =====
-- Hàng trong kho = danh mục product_services (trừ dịch vụ). Tồn = tổng nhập - tổng xuất, chỉ đổi qua stock_doc_create/stock_doc_delete.
alter type user_role add value if not exists 'warehouse';

-- Dùng phân hệ kho: admin, quản lý kỹ thuật (lấy linh kiện), thủ kho
create or replace function can_stock() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('admin', 'manager', 'warehouse'), false)
$$;
-- Sửa danh mục hàng, nhà cung cấp, định mức tồn, xóa phiếu: admin + thủ kho
create or replace function is_stock_keeper() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(my_role()::text in ('admin', 'warehouse'), false)
$$;

create sequence if not exists supplier_seq;
create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('NCC-' || lpad(nextval('supplier_seq')::text, 3, '0')),
  name text not null check (length(trim(name)) > 0),
  tax_code text,
  contact_name text,
  phone text,
  email text,
  address text,
  note text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table suppliers enable row level security;
drop policy if exists suppliers_select on suppliers;
create policy suppliers_select on suppliers for select to authenticated using (can_stock());
drop policy if exists suppliers_write on suppliers;
create policy suppliers_write on suppliers for all to authenticated using (is_stock_keeper()) with check (is_stock_keeper());

-- Định mức tồn tối thiểu + nhà cung cấp thường mua của từng mặt hàng
alter table product_services add column if not exists min_stock numeric(14, 2) not null default 0 check (min_stock >= 0);
alter table product_services add column if not exists supplier_id uuid references suppliers on delete set null;
-- Kiểm kê: lệch chờ xử lý hủy = tồn sổ kho kế toán − tồn kho hiện tại (thực tế); trừ dần khi lập phiếu xuất hủy
alter table product_services add column if not exists pending_loss numeric(14, 2) not null default 0;
alter table product_services add column if not exists counted_at timestamptz;
drop policy if exists ps_select on product_services;
create policy ps_select on product_services for select to authenticated using (can_sell() or is_staff() or can_stock());
drop policy if exists ps_write on product_services;
create policy ps_write on product_services for all to authenticated using (is_sales_lead() or is_stock_keeper()) with check (is_sales_lead() or is_stock_keeper());

create sequence if not exists stock_in_seq;
create sequence if not exists stock_out_seq;
create table if not exists stock_docs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('in', 'out')),
  doc_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  supplier_id uuid references suppliers on delete restrict,
  customer_id uuid references customers on delete restrict,
  reason text,
  partner_name text, -- nhập: người giao hàng; xuất: người nhận hàng
  invoice_no text,   -- số/ký hiệu hóa đơn của nhà cung cấp
  note text,
  total numeric(18, 0) not null default 0,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check (kind = 'out' or supplier_id is not null)
);
create index if not exists stock_docs_date on stock_docs (doc_date);
create table if not exists stock_doc_items (
  id uuid primary key default gen_random_uuid(),
  doc_id uuid not null references stock_docs on delete cascade,
  item_id uuid not null references product_services on delete restrict,
  quantity numeric(14, 2) not null check (quantity > 0),
  unit_price numeric(18, 0) not null default 0 check (unit_price >= 0),
  amount numeric(18, 0) generated always as (round(quantity * unit_price)) stored
);
create index if not exists stock_doc_items_doc on stock_doc_items (doc_id);
create index if not exists stock_doc_items_item on stock_doc_items (item_id);
alter table stock_docs enable row level security;
alter table stock_doc_items enable row level security;
-- Chỉ đọc trực tiếp; ghi qua hàm (kiểm tồn không âm)
drop policy if exists stock_docs_select on stock_docs;
create policy stock_docs_select on stock_docs for select to authenticated using (can_stock());
drop policy if exists stock_doc_items_select on stock_doc_items;
create policy stock_doc_items_select on stock_doc_items for select to authenticated using (can_stock());

create or replace function stock_qty(p_item uuid) returns numeric
language sql stable set search_path = public as $$
  select coalesce(sum(case d.kind when 'in' then i.quantity else -i.quantity end), 0)
  from stock_doc_items i join stock_docs d on d.id = i.doc_id where i.item_id = p_item
$$;

-- stock_doc_create / stock_doc_delete: xem phần K2.1 (theo kho, lô, serial)

-- Nhập-xuất-tồn theo khoảng ngày: tồn đầu kỳ, nhập, xuất, tồn cuối, giá vốn bình quân, lượng xuất 90 ngày (dự báo hết hàng)
create or replace function stock_report(p_from date, p_to date)
returns table (item_id uuid, opening numeric, qty_in numeric, qty_out numeric, closing numeric, avg_cost numeric, out_90d numeric)
language sql stable set search_path = public as $$
  select i.item_id,
    sum(case when d.doc_date < p_from then case d.kind when 'in' then i.quantity else -i.quantity end else 0 end),
    sum(case when d.kind = 'in' and d.doc_date between p_from and p_to then i.quantity else 0 end),
    sum(case when d.kind = 'out' and d.doc_date between p_from and p_to then i.quantity else 0 end),
    sum(case when d.doc_date <= p_to then case d.kind when 'in' then i.quantity else -i.quantity end else 0 end),
    round(sum(case when d.kind = 'in' then i.amount end) / nullif(sum(case when d.kind = 'in' then i.quantity end), 0)),
    sum(case when d.kind = 'out' and d.doc_date > p_to - 90 and d.doc_date <= p_to then i.quantity else 0 end)
  from stock_doc_items i join stock_docs d on d.id = i.doc_id
  group by i.item_id
$$;
grant execute on function stock_report(date, date) to authenticated;

-- Giá trị nhập/xuất theo tháng (biểu đồ bảng điều khiển kho)
create or replace function stock_monthly(p_from date)
returns table (month text, in_value numeric, out_value numeric)
language sql stable set search_path = public as $$
  select to_char(d.doc_date, 'YYYY-MM'),
    sum(case when d.kind = 'in' then i.amount else 0 end),
    sum(case when d.kind = 'out' then i.amount else 0 end)
  from stock_doc_items i join stock_docs d on d.id = i.doc_id
  where d.doc_date >= p_from
  group by 1 order by 1
$$;
grant execute on function stock_monthly(date) to authenticated;

-- ===== K2.1 Nhiều kho + số lô + hạn dùng + serial =====
-- Tồn theo (mặt hàng, kho, lô, serial). Hàng track_lot bắt buộc lô + HSD khi nhập; xuất không chọn lô thì tự lấy lô còn hạn hết hạn trước (FEFO).
-- Hàng track_serial: mỗi dòng 1 chiếc có serial riêng.
create table if not exists warehouses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) > 0),
  name text not null check (length(trim(name)) > 0),
  sort int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table warehouses enable row level security;
drop policy if exists warehouses_select on warehouses;
create policy warehouses_select on warehouses for select to authenticated using (can_stock());
drop policy if exists warehouses_write on warehouses;
create policy warehouses_write on warehouses for all to authenticated using (is_stock_keeper()) with check (is_stock_keeper());
-- 4 kho của công ty; kho LK là kho mặc định cho dữ liệu cũ
insert into warehouses (id, code, name, sort) values
  ('a0000000-0000-0000-0000-000000000001', 'LK', 'Kho linh kiện', 1),
  ('a0000000-0000-0000-0000-000000000002', 'MM', 'Kho máy móc', 2),
  ('a0000000-0000-0000-0000-000000000003', 'SH', 'Kho hóa chất sinh hóa', 3),
  ('a0000000-0000-0000-0000-000000000004', 'HH', 'Kho huyết học', 4)
on conflict (id) do nothing;

alter table product_services add column if not exists track_lot boolean not null default false;
alter table product_services add column if not exists track_serial boolean not null default false;
alter table product_services add column if not exists warehouse_id uuid references warehouses on delete set null;

alter table stock_doc_items add column if not exists warehouse_id uuid not null default 'a0000000-0000-0000-0000-000000000001' references warehouses on delete restrict;
alter table stock_doc_items add column if not exists lot_no text not null default '';
alter table stock_doc_items add column if not exists expiry_date date;
alter table stock_doc_items add column if not exists serial text not null default '';
create index if not exists stock_doc_items_bucket on stock_doc_items (item_id, warehouse_id, lot_no, serial);

-- Tồn từng lô/serial theo kho (RLS của bảng gốc áp cho người xem)
create or replace view stock_lots with (security_invoker = true) as
  select i.item_id, i.warehouse_id, i.lot_no, i.serial,
    max(case when d.kind = 'in' then i.expiry_date end) as expiry_date,
    sum(case d.kind when 'in' then i.quantity else -i.quantity end) as qty
  from stock_doc_items i join stock_docs d on d.id = i.doc_id
  group by i.item_id, i.warehouse_id, i.lot_no, i.serial;
grant select on stock_lots to authenticated;

-- Lô/serial đang âm trong các mặt hàng truyền vào (null = không có)
create or replace function stock_negative_bucket(p_items uuid[]) returns text
language sql stable set search_path = public as $$
  select ps.name || ' tại ' || w.name || case when b.lot_no <> '' then ', lô ' || b.lot_no else '' end
    || case when b.serial <> '' then ', serial ' || b.serial else '' end
  from (
    select i.item_id, i.warehouse_id, i.lot_no, i.serial
    from stock_doc_items i join stock_docs d on d.id = i.doc_id
    where i.item_id = any(p_items)
    group by 1, 2, 3, 4 having sum(case d.kind when 'in' then i.quantity else -i.quantity end) < 0
  ) b join product_services ps on ps.id = b.item_id join warehouses w on w.id = b.warehouse_id
  limit 1
$$;

-- Lập phiếu: p = {kind, doc_date, warehouse_id, supplier_id, customer_id, reason, partner_name, invoice_no, note,
--   items: [{item_id, quantity, unit_price, warehouse_id?, lot_no?, expiry_date?, serial?}]}
create or replace function stock_doc_create(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  d stock_docs;
  l jsonb;
  v_item product_services;
  v_kind text := p ->> 'kind';
  v_date date := coalesce(nullif(p ->> 'doc_date', '')::date, (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  v_wh uuid;
  v_lot text;
  v_serial text;
  v_exp date;
  v_qty numeric;
  v_price numeric;
  v_take numeric;
  r record;
  v_bad text;
  v_items uuid[] := '{}';
begin
  if not can_stock() then raise exception 'Bạn không có quyền lập phiếu kho'; end if;
  if v_kind is null or v_kind not in ('in', 'out') then raise exception 'Loại phiếu không hợp lệ'; end if;
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then
    raise exception 'Phiếu chưa có dòng hàng hợp lệ';
  end if;
  if v_kind = 'in' and nullif(p ->> 'supplier_id', '') is null then raise exception 'Chọn nhà cung cấp'; end if;

  insert into stock_docs (code, kind, doc_date, supplier_id, customer_id, reason, partner_name, invoice_no, note)
  values (
    (case v_kind when 'in' then 'PN-' else 'PX-' end) || to_char(v_date, 'YYMM') || '-'
      || lpad(nextval((case v_kind when 'in' then 'stock_in_seq' else 'stock_out_seq' end)::regclass)::text, 4, '0'),
    v_kind, v_date,
    nullif(p ->> 'supplier_id', '')::uuid, nullif(p ->> 'customer_id', '')::uuid,
    nullif(trim(p ->> 'reason'), ''), nullif(trim(p ->> 'partner_name'), ''), nullif(trim(p ->> 'invoice_no'), ''), nullif(trim(p ->> 'note'), '')
  ) returning * into d;

  for l in select * from jsonb_array_elements(p -> 'items') loop
    -- Khóa dòng hàng để 2 phiếu xuất cùng lúc không làm tồn âm
    select * into v_item from product_services where id = nullif(l ->> 'item_id', '')::uuid for update;
    if not found then raise exception 'Mặt hàng không tồn tại'; end if;
    if v_item.kind = 'dich_vu' then raise exception '% là dịch vụ, không quản lý tồn kho', v_item.name; end if;
    v_items := v_items || v_item.id;
    v_wh := coalesce(nullif(l ->> 'warehouse_id', '')::uuid, nullif(p ->> 'warehouse_id', '')::uuid, v_item.warehouse_id, 'a0000000-0000-0000-0000-000000000001'::uuid);
    v_lot := case when v_item.track_lot then coalesce(trim(l ->> 'lot_no'), '') else '' end;
    v_serial := case when v_item.track_serial then coalesce(trim(l ->> 'serial'), '') else '' end;
    v_exp := case when v_item.track_lot then nullif(l ->> 'expiry_date', '')::date end;
    v_qty := (l ->> 'quantity')::numeric;
    v_price := coalesce(nullif(l ->> 'unit_price', '')::numeric, 0);
    if v_qty is null or v_qty <= 0 then raise exception 'Số lượng % phải lớn hơn 0', v_item.name; end if;

    if v_item.track_serial then
      if v_serial = '' then raise exception '% cần ghi số serial', v_item.name; end if;
      if v_qty <> 1 then raise exception '% quản lý theo serial: mỗi dòng 1 chiếc', v_item.name; end if;
      if v_kind = 'in' and exists (select 1 from stock_lots where item_id = v_item.id and serial = v_serial and qty > 0) then
        raise exception 'Serial % của % đang còn trong kho', v_serial, v_item.name;
      end if;
    end if;

    if v_kind = 'in' then
      if v_item.track_lot and (v_lot = '' or v_exp is null) then raise exception '% bắt buộc số lô và hạn sử dụng', v_item.name; end if;
      insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id, lot_no, expiry_date, serial)
      values (d.id, v_item.id, v_qty, v_price, v_wh, v_lot, v_exp, v_serial);
    elsif v_item.track_lot and v_lot = '' then
      -- FEFO: lô còn hạn, hết hạn sớm nhất trước; lô đã hết hạn chỉ xuất khi chọn đích danh
      for r in select s.lot_no, s.serial, s.expiry_date, s.qty from stock_lots s
        where s.item_id = v_item.id and s.warehouse_id = v_wh and s.qty > 0 and s.serial = v_serial
          and (s.expiry_date is null or s.expiry_date >= v_date)
        order by s.expiry_date nulls last, s.lot_no loop
        exit when v_qty <= 0;
        v_take := least(v_qty, r.qty);
        insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id, lot_no, expiry_date, serial)
        values (d.id, v_item.id, v_take, v_price, v_wh, r.lot_no, r.expiry_date, r.serial);
        v_qty := v_qty - v_take;
      end loop;
      if v_qty > 0 then raise exception 'Không đủ tồn kho: % (lô còn hạn tại kho đã chọn thiếu %)', v_item.name, v_qty; end if;
    else
      if v_lot <> '' then
        select expiry_date into v_exp from stock_lots where item_id = v_item.id and warehouse_id = v_wh and lot_no = v_lot and serial = v_serial;
      end if;
      insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id, lot_no, expiry_date, serial)
      values (d.id, v_item.id, v_qty, v_price, v_wh, v_lot, v_exp, v_serial);
    end if;
  end loop;

  if v_kind = 'out' then
    v_bad := stock_negative_bucket(v_items);
    if v_bad is not null then raise exception 'Không đủ tồn kho: %', v_bad; end if;
  end if;

  update stock_docs set total = (select coalesce(sum(amount), 0) from stock_doc_items where doc_id = d.id) where id = d.id;
  return d.id;
end $$;
grant execute on function stock_doc_create(jsonb) to authenticated;

-- Xóa phiếu lập sai (thủ kho/admin); chặn nếu làm tồn của lô nào bị âm
create or replace function stock_doc_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_items uuid[];
  v_bad text;
begin
  if not is_stock_keeper() then raise exception 'Chỉ thủ kho hoặc quản trị viên được xóa phiếu kho'; end if;
  select array_agg(item_id) into v_items from stock_doc_items where doc_id = p_id;
  perform 1 from product_services where id = any(v_items) for update;
  delete from stock_docs where id = p_id;
  if not found then raise exception 'Không tìm thấy phiếu'; end if;
  v_bad := stock_negative_bucket(v_items);
  if v_bad is not null then raise exception 'Không xóa được: tồn % sẽ bị âm (đã có phiếu xuất dùng hàng của phiếu này)', v_bad; end if;
end $$;
grant execute on function stock_doc_delete(uuid) to authenticated;

-- ===== TRÍ ĐỨC ONE: công nợ, kế toán, XNK, giao hàng, đề nghị kỹ thuật, kế hoạch/dự án KD, phân quyền theo phân hệ =====
-- Mức quyền mỗi phân hệ: 0 không, 1 xem, 2 nhập, 3 duyệt. Admin luôn 3; người khác lấy từ user_perms (admin cấp), không có thì theo vai trò.
-- Chỉ áp cho các bảng mới bên dưới; bảng cũ (phiếu, kho, báo giá) giữ RLS riêng.
create table if not exists user_perms (
  user_id uuid not null references profiles on delete cascade,
  module text not null check (module in ('cong_no', 'ke_toan', 'xnk', 'giao_hang', 'ky_thuat', 'kinh_doanh', 'kho', 'ho_so')),
  level smallint not null check (level between 0 and 3),
  primary key (user_id, module)
);
alter table user_perms enable row level security;
drop policy if exists user_perms_select on user_perms;
create policy user_perms_select on user_perms for select to authenticated using (user_id = auth.uid() or my_role()::text = 'admin');
drop policy if exists user_perms_write on user_perms;
create policy user_perms_write on user_perms for all to authenticated using (my_role()::text = 'admin') with check (my_role()::text = 'admin');

-- Vai trò văn phòng: mỗi người chỉ dùng nghiệp vụ của mình (admin mở thêm ở Phân quyền phân hệ)
alter type user_role add value if not exists 'accountant';
alter type user_role add value if not exists 'import_export';

create or replace function module_default(p_role text, p_mod text) returns smallint
language sql immutable as $$
  -- ho_so (Hồ sơ – giấy tờ): mọi bộ phận dùng; quản lý duyệt, KTV chỉ xem
  select (case when p_mod = 'ho_so' then case p_role when 'admin' then 3 when 'manager' then 3 when 'sales_manager' then 3 when 'accountant' then 3 when 'technician' then 1 else 2 end else case p_role
    when 'admin' then 3
    when 'manager' then case p_mod when 'ky_thuat' then 3 when 'kho' then 2 else 0 end
    when 'technician' then case p_mod when 'ky_thuat' then 2 else 0 end
    when 'sales_manager' then case p_mod when 'kinh_doanh' then 3 else 0 end
    when 'sales' then case p_mod when 'kinh_doanh' then 2 else 0 end
    when 'warehouse' then case p_mod when 'kho' then 3 when 'giao_hang' then 3 else 0 end
    when 'accountant' then case p_mod when 'ke_toan' then 3 when 'cong_no' then 3 else 0 end
    when 'import_export' then case p_mod when 'xnk' then 3 else 0 end
    else 0 end end)::smallint
$$;
create or replace function module_level(p_mod text) returns smallint
language sql stable security definer set search_path = public as $$
  select case when my_role() is null then 0::smallint when my_role()::text = 'admin' then 3::smallint
    else coalesce((select level from user_perms where user_id = auth.uid() and module = p_mod), module_default(my_role()::text, p_mod)) end
$$;
create or replace function my_module_levels() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_object_agg(m, module_level(m)) from unnest(array['cong_no', 'ke_toan', 'xnk', 'giao_hang', 'ky_thuat', 'kinh_doanh', 'kho', 'ho_so']) m
$$;
grant execute on function module_level(text) to authenticated;
grant execute on function my_module_levels() to authenticated;

-- Xem danh mục hàng, NCC, kho, phiếu kho (chỉ đọc): ngoài người dùng kho còn XNK (kế hoạch nhập) và kế toán (hóa đơn từ phiếu nhập)
create or replace function can_stock_view() returns boolean
language sql stable security definer set search_path = public as $$
  select can_stock() or module_level('xnk') >= 1 or module_level('ke_toan') >= 1
$$;
grant execute on function can_stock_view() to authenticated;
drop policy if exists suppliers_select on suppliers;
create policy suppliers_select on suppliers for select to authenticated using (can_stock_view());
drop policy if exists ps_select on product_services;
create policy ps_select on product_services for select to authenticated using (can_sell() or is_staff() or can_stock_view());
drop policy if exists stock_docs_select on stock_docs;
create policy stock_docs_select on stock_docs for select to authenticated using (can_stock_view());
drop policy if exists stock_doc_items_select on stock_doc_items;
create policy stock_doc_items_select on stock_doc_items for select to authenticated using (can_stock_view());
drop policy if exists warehouses_select on warehouses;
create policy warehouses_select on warehouses for select to authenticated using (can_stock_view());

-- RLS chuẩn cho bảng thuộc phân hệ: xem >= 1, thêm/sửa >= 2, xóa >= 3 + ghi nhật ký
create or replace function apply_module_rls(p_table text, p_mod text) returns void
language plpgsql as $$
begin
  execute format('alter table %I enable row level security', p_table);
  execute format('drop policy if exists %I on %I', p_table || '_sel', p_table);
  execute format('create policy %I on %I for select to authenticated using (module_level(%L) >= 1)', p_table || '_sel', p_table, p_mod);
  execute format('drop policy if exists %I on %I', p_table || '_ins', p_table);
  execute format('create policy %I on %I for insert to authenticated with check (module_level(%L) >= 2)', p_table || '_ins', p_table, p_mod);
  execute format('drop policy if exists %I on %I', p_table || '_upd', p_table);
  execute format('create policy %I on %I for update to authenticated using (module_level(%L) >= 2) with check (module_level(%L) >= 2)', p_table || '_upd', p_table, p_mod, p_mod);
  execute format('drop policy if exists %I on %I', p_table || '_del', p_table);
  execute format('create policy %I on %I for delete to authenticated using (module_level(%L) >= 3)', p_table || '_del', p_table, p_mod);
  execute format('drop trigger if exists %I on %I', 'audit_' || p_table, p_table);
  execute format('create trigger %I after insert or update or delete on %I for each row execute function audit_row()', 'audit_' || p_table, p_table);
end $$;
revoke execute on function apply_module_rls(text, text) from public;

-- Phiếu cần duyệt (đề nghị chuyển khoản, đề nghị kỹ thuật): người duyệt (mức 3) lập thì tự duyệt;
-- người nhập (mức 2) chỉ tạo "chờ duyệt", không tự duyệt, không sửa phiếu đã duyệt/từ chối
create or replace function approval_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_lvl smallint := module_level(tg_argv[0]);
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if v_lvl >= 3 then new.status := 'approved'; new.approved_by := auth.uid(); new.approved_at := now();
    else new.status := 'pending'; new.approved_by := null; new.approved_at := null; end if;
    return new;
  end if;
  if v_lvl < 3 then
    if old.status <> 'pending' then raise exception 'Phiếu đã duyệt/từ chối, không sửa được'; end if;
    if new.status <> 'pending' then raise exception 'Bạn không có quyền duyệt phiếu này'; end if;
  end if;
  new.created_by := old.created_by;
  if new.status is distinct from old.status and new.status in ('approved', 'rejected') then
    new.approved_by := auth.uid(); new.approved_at := now();
  elsif new.status = 'pending' then new.approved_by := null; new.approved_at := null;
  else new.approved_by := old.approved_by; new.approved_at := old.approved_at; end if;
  return new;
end $$;

-- ===== Công nợ khách hàng =====
alter table customers add column if not exists opening_debt numeric(18, 0) not null default 0;
alter table customers add column if not exists representative text;
-- Bảng giá 4 loại khách: 1 = giá danh mục (price), 2..4 = price_2..price_4
alter table customers add column if not exists price_tier smallint not null default 1 check (price_tier between 1 and 4);

-- ===== Kế toán: hóa đơn phải thu/phải trả, phiếu thu/chi, đề nghị chuyển khoản/giải ngân, hạn mức + khoản vay =====
create sequence if not exists invoice_seq;
create table if not exists invoices (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('HD-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('invoice_seq')::text, 4, '0')),
  kind text not null check (kind in ('thu', 'tra')),
  customer_id uuid references customers on delete restrict,
  supplier_id uuid references suppliers on delete restrict,
  invoice_no text,
  issue_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  due_date date,
  amount numeric(18, 0) not null check (amount >= 0),
  content text,
  stock_doc_id uuid unique references stock_docs on delete set null,
  quotation_id uuid references quotations on delete set null,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  check ((kind = 'thu' and customer_id is not null) or (kind = 'tra' and supplier_id is not null))
);
create index if not exists invoices_customer_idx on invoices (customer_id, issue_date);
select apply_module_rls('invoices', 'ke_toan');

create sequence if not exists voucher_in_seq;
create sequence if not exists voucher_out_seq;
create table if not exists cash_vouchers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  kind text not null check (kind in ('thu', 'chi')),
  fund text not null default 'ngan_hang' check (fund in ('tien_mat', 'ngan_hang')),
  voucher_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  amount numeric(18, 0) not null check (amount > 0),
  customer_id uuid references customers on delete restrict,
  supplier_id uuid references suppliers on delete restrict,
  invoice_id uuid references invoices on delete set null,
  partner_name text,
  reason text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists vouchers_customer_idx on cash_vouchers (customer_id, voucher_date);
create or replace function cash_vouchers_code() returns trigger
language plpgsql as $$
declare v_inv invoices; v_left numeric;
begin
  -- Gắn hóa đơn: loại phiếu theo hóa đơn (phải thu → thu, phải trả → chi), số tiền để trống = số còn nợ
  if new.invoice_id is not null then
    select * into v_inv from invoices where id = new.invoice_id;
    if found then
      new.kind := case v_inv.kind when 'thu' then 'thu' else 'chi' end;
      if new.amount is null then
        select v_inv.amount - coalesce(sum(amount), 0) into v_left from cash_vouchers where invoice_id = new.invoice_id and id <> new.id;
        new.amount := nullif(greatest(v_left, 0), 0);
      end if;
    end if;
  end if;
  if new.code is null or new.code = '' then
    new.code := (case new.kind when 'thu' then 'PT-' else 'PC-' end) || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-'
      || lpad((case new.kind when 'thu' then nextval('voucher_in_seq') else nextval('voucher_out_seq') end)::text, 4, '0');
  end if;
  -- Thu/chi gắn hóa đơn: lấy khách/NCC của hóa đơn để công nợ khớp
  if new.invoice_id is not null then
    select coalesce(new.customer_id, i.customer_id), coalesce(new.supplier_id, i.supplier_id) into new.customer_id, new.supplier_id from invoices i where i.id = new.invoice_id;
  end if;
  return new;
end $$;
drop trigger if exists cash_vouchers_code on cash_vouchers;
create trigger cash_vouchers_code before insert or update on cash_vouchers for each row execute function cash_vouchers_code();
select apply_module_rls('cash_vouchers', 'ke_toan');

-- Hóa đơn + số đã thanh toán (theo RLS người xem)
create or replace view invoice_balances with (security_invoker = true) as
  select i.*, coalesce(p.paid, 0)::numeric(18, 0) as paid, (i.amount - coalesce(p.paid, 0))::numeric(18, 0) as remaining, p.last_paid
  from invoices i
  left join (select invoice_id, sum(amount) as paid, max(voucher_date) as last_paid from cash_vouchers where invoice_id is not null group by invoice_id) p on p.invoice_id = i.id;
grant select on invoice_balances to authenticated;

create table if not exists bank_lines (
  id uuid primary key default gen_random_uuid(),
  bank text not null check (length(trim(bank)) > 0),
  limit_amount numeric(18, 0) not null default 0 check (limit_amount >= 0),
  rate numeric(6, 3),
  expiry_date date,
  note text,
  created_at timestamptz not null default now()
);
select apply_module_rls('bank_lines', 'ke_toan');

create sequence if not exists loan_seq;
create table if not exists loans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('KV-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('loan_seq')::text, 3, '0')),
  bank_line_id uuid references bank_lines on delete restrict,
  disburse_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  due_date date not null,
  amount numeric(18, 0) not null check (amount > 0),
  rate numeric(6, 3) not null default 0 check (rate >= 0),
  purpose text,
  status text not null default 'dang_vay' check (status in ('dang_vay', 'da_tra')),
  note text,
  created_at timestamptz not null default now(),
  check (due_date >= disburse_date)
);
select apply_module_rls('loans', 'ke_toan');

create sequence if not exists payment_request_seq;
create table if not exists payment_requests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DN-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('payment_request_seq')::text, 4, '0')),
  kind text not null default 'chuyen_khoan' check (kind in ('chuyen_khoan', 'giai_ngan')),
  request_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  pay_date date,
  amount numeric(18, 0) not null check (amount > 0),
  beneficiary text not null check (length(trim(beneficiary)) > 0),
  bank_account text,
  bank_name text,
  content text,
  invoice_id uuid references invoices on delete set null,
  loan_id uuid references loans on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'paid')),
  approved_by uuid references profiles on delete set null,
  approved_at timestamptz,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
select apply_module_rls('payment_requests', 'ke_toan');
drop trigger if exists payment_requests_guard on payment_requests;
create trigger payment_requests_guard before insert or update on payment_requests for each row execute function approval_guard('ke_toan');

-- Lấy hóa đơn phải trả từ phiếu nhập kho chưa có hóa đơn (hạn trả mặc định 30 ngày)
create or replace function payables_from_stock() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if module_level('ke_toan') < 2 then raise exception 'Bạn không có quyền thêm hóa đơn'; end if;
  insert into invoices (kind, supplier_id, invoice_no, issue_date, due_date, amount, content, stock_doc_id, created_by)
  select 'tra', d.supplier_id, d.invoice_no, d.doc_date, d.doc_date + 30, d.total, 'Nhập kho ' || d.code, d.id, auth.uid()
  from stock_docs d where d.kind = 'in' and d.supplier_id is not null and d.total > 0
    and not exists (select 1 from invoices i where i.stock_doc_id = d.id);
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function payables_from_stock() to authenticated;

-- Sổ công nợ phải thu theo khách trong kỳ: đầu kỳ (dư đầu + HĐ trước kỳ - thu trước kỳ), phát sinh, thanh toán, cuối kỳ
drop function if exists debt_summary(date, date);
create or replace function debt_summary(p_from date, p_to date)
returns table (customer_id uuid, code text, name text, tax_code text, address text, representative text, owner_id uuid, opening_debt numeric, opening numeric, increase numeric, paid numeric, closing numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if module_level('cong_no') < 1 and module_level('ke_toan') < 1 then raise exception 'Bạn không có quyền xem công nợ'; end if;
  return query
  with inv as (select i.customer_id cid, sum(case when i.issue_date < p_from then i.amount else 0 end) b, sum(case when i.issue_date between p_from and p_to then i.amount else 0 end) r
      from invoices i where i.kind = 'thu' group by 1),
    pay as (select v.customer_id cid, sum(case when v.voucher_date < p_from then v.amount else 0 end) b, sum(case when v.voucher_date between p_from and p_to then v.amount else 0 end) r
      from cash_vouchers v where v.kind = 'thu' and v.customer_id is not null group by 1)
  select c.id, c.code, c.name, c.tax_code, coalesce(c.billing_address, c.address), c.representative, c.owner_id, c.opening_debt::numeric,
    (c.opening_debt + coalesce(inv.b, 0) - coalesce(pay.b, 0))::numeric,
    coalesce(inv.r, 0)::numeric, coalesce(pay.r, 0)::numeric,
    (c.opening_debt + coalesce(inv.b, 0) + coalesce(inv.r, 0) - coalesce(pay.b, 0) - coalesce(pay.r, 0))::numeric
  from customers c left join inv on inv.cid = c.id left join pay on pay.cid = c.id
  order by c.code;
end $$;
grant execute on function debt_summary(date, date) to authenticated;

-- Dòng chi tiết biên bản đối chiếu của 1 khách trong kỳ
drop function if exists debt_lines(uuid, date, date);
create or replace function debt_lines(p_customer uuid, p_from date, p_to date)
returns table (at date, code text, ref text, content text, increase numeric, decrease numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if module_level('cong_no') < 1 and module_level('ke_toan') < 1 then raise exception 'Bạn không có quyền xem công nợ'; end if;
  return query
  select * from (
    select i.issue_date, i.code, i.invoice_no, coalesce(i.content, 'Hóa đơn bán hàng'), i.amount::numeric, 0::numeric
      from invoices i where i.kind = 'thu' and i.customer_id = p_customer and i.issue_date between p_from and p_to
    union all
    select v.voucher_date, v.code, null::text, coalesce(v.reason, 'Thanh toán'), 0::numeric, v.amount::numeric
      from cash_vouchers v where v.kind = 'thu' and v.customer_id = p_customer and v.voucher_date between p_from and p_to
  ) t order by 1, 2;
end $$;
grant execute on function debt_lines(uuid, date, date) to authenticated;

-- Nhập sổ công nợ từ Excel: Mã KH, Tên, Địa chỉ, MST, Đại diện, Dư đầu kỳ, Phát sinh, Thanh toán.
-- Trùng Mã KH thì cập nhật khi p_merge; phát sinh -> hóa đơn phải thu, thanh toán -> phiếu thu, ngày p_date
drop function if exists debt_import(jsonb, boolean, date);
create or replace function debt_import(p_rows jsonb, p_merge boolean, p_date date) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; v_id uuid; n int := 0; v_code text; v_inc numeric; v_paid numeric;
begin
  if module_level('cong_no') < 2 and module_level('ke_toan') < 2 then raise exception 'Bạn không có quyền nhập công nợ'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_code := nullif(trim(r ->> 'code'), '');
    if coalesce(trim(r ->> 'name'), '') = '' and v_code is null then continue; end if;
    v_id := null;
    if v_code is not null then select id into v_id from customers where code = v_code; end if;
    if v_id is not null and not p_merge then raise exception 'Mã KH % đã có (bật "Gộp vào dữ liệu hiện có" để cập nhật)', v_code; end if;
    if v_id is null then
      if coalesce(trim(r ->> 'name'), '') = '' then raise exception 'Dòng mã % thiếu tên khách hàng', v_code; end if;
      insert into customers (code, name, address, tax_code, representative, opening_debt)
      values (coalesce(v_code, 'KH-' || lpad(nextval('customer_seq')::text, 4, '0')), trim(r ->> 'name'), nullif(r ->> 'address', ''), nullif(r ->> 'tax_code', ''), nullif(r ->> 'representative', ''), round(coalesce(nullif(r ->> 'opening', '')::numeric, 0)))
      returning id into v_id;
    else
      update customers set name = coalesce(nullif(trim(r ->> 'name'), ''), name), address = coalesce(nullif(r ->> 'address', ''), address),
        tax_code = coalesce(nullif(r ->> 'tax_code', ''), tax_code), representative = coalesce(nullif(r ->> 'representative', ''), representative),
        opening_debt = coalesce(round(nullif(r ->> 'opening', '')::numeric), opening_debt), updated_at = now()
      where id = v_id;
    end if;
    v_inc := coalesce(nullif(r ->> 'increase', '')::numeric, 0);
    v_paid := coalesce(nullif(r ->> 'paid', '')::numeric, 0);
    if v_inc > 0 then insert into invoices (kind, customer_id, issue_date, amount, content) values ('thu', v_id, p_date, round(v_inc), 'Phát sinh nhập từ Excel'); end if;
    if v_paid > 0 then insert into cash_vouchers (kind, customer_id, voucher_date, amount, reason) values ('thu', v_id, p_date, round(v_paid), 'Thanh toán nhập từ Excel'); end if;
    n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function debt_import(jsonb, boolean, date) to authenticated;

-- Sửa dư đầu kỳ của khách (người nhập công nợ/kế toán, không cần quyền sửa khách hàng)
create or replace function set_opening_debt(p_customer uuid, p_amount numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if module_level('cong_no') < 2 and module_level('ke_toan') < 2 then raise exception 'Bạn không có quyền sửa công nợ'; end if;
  update customers set opening_debt = round(coalesce(p_amount, 0)), updated_at = now() where id = p_customer;
end $$;
grant execute on function set_opening_debt(uuid, numeric) to authenticated;

-- ===== Xuất nhập khẩu: đơn hàng nhập (PO), kế hoạch nhập hàng (= dòng PO khi đã gắn PO), sản phẩm mới =====
create sequence if not exists po_seq;
create table if not exists purchase_orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('PO-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('po_seq')::text, 3, '0')),
  supplier_id uuid references suppliers on delete restrict,
  order_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  eta date,
  status text not null default 'nhap' check (status in ('nhap', 'da_dat', 'dang_ve', 'thong_quan', 'da_nhan', 'huy')),
  currency text not null default 'USD',
  total numeric(18, 2) not null default 0 check (total >= 0),
  incoterm text,
  bl_no text,
  declaration_no text,
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
select apply_module_rls('purchase_orders', 'xnk');

create table if not exists import_plans (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references product_services on delete restrict,
  quantity numeric(14, 2) not null check (quantity > 0),
  unit_price numeric(18, 2),
  plan_month text check (plan_month is null or plan_month ~ '^\d{4}-\d{2}$'),
  po_id uuid references purchase_orders on delete set null,
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists import_plans_po_idx on import_plans (po_id);
select apply_module_rls('import_plans', 'xnk');

create table if not exists new_products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  maker text,
  origin text,
  supplier_id uuid references suppliers on delete set null,
  registration_no text,
  status text not null default 'tim_hieu' check (status in ('tim_hieu', 'dang_ky', 'da_co_so', 'ngung')),
  note text,
  created_at timestamptz not null default now()
);
select apply_module_rls('new_products', 'xnk');

-- ===== Giao hàng: nhà xe, phiếu gửi hàng =====
create sequence if not exists carrier_seq;
create table if not exists carriers (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('NX-' || lpad(nextval('carrier_seq')::text, 3, '0')),
  name text not null check (length(trim(name)) > 0),
  phone text,
  route text,
  address text,
  note text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
select apply_module_rls('carriers', 'giao_hang');

create sequence if not exists shipment_seq;
create table if not exists shipments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('GH-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('shipment_seq')::text, 4, '0')),
  ship_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  stock_doc_id uuid unique references stock_docs on delete set null,
  customer_id uuid references customers on delete set null,
  receiver text,
  phone text,
  address text,
  carrier_id uuid references carriers on delete set null,
  packages int check (packages is null or packages >= 0),
  cod_amount numeric(18, 0) not null default 0 check (cod_amount >= 0),
  fee numeric(18, 0) not null default 0 check (fee >= 0),
  tracking_no text,
  status text not null default 'cho_gui' check (status in ('cho_gui', 'da_gui', 'da_giao', 'hoan')),
  note text,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists shipments_date_idx on shipments (ship_date desc);
select apply_module_rls('shipments', 'giao_hang');

-- Tạo phiếu gửi từ phiếu xuất kho 60 ngày gần đây chưa có phiếu gửi
create or replace function shipments_from_stock() returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if module_level('giao_hang') < 2 then raise exception 'Bạn không có quyền lập phiếu gửi hàng'; end if;
  insert into shipments (ship_date, stock_doc_id, customer_id, receiver, phone, address, created_by)
  select d.doc_date, d.id, d.customer_id, coalesce(d.partner_name, c.contact_name), c.phone, coalesce(c.shipping_address, c.address), auth.uid()
  from stock_docs d left join customers c on c.id = d.customer_id
  where d.kind = 'out' and d.customer_id is not null and d.doc_date > (now() at time zone 'Asia/Ho_Chi_Minh')::date - 60
    and not exists (select 1 from shipments s where s.stock_doc_id = d.id);
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function shipments_from_stock() to authenticated;

-- ===== Kỹ thuật: gửi sửa ngoài, đề nghị xuất linh kiện, ứng linh kiện, đề nghị thay thế/sửa chữa =====
create sequence if not exists tech_request_seq;
create table if not exists tech_requests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DNKT-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('tech_request_seq')::text, 4, '0')),
  kind text not null check (kind in ('sua_ngoai', 'xuat_lk', 'ung_lk', 'thay_the')),
  request_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  ticket_id uuid references tickets on delete set null,
  device_id uuid references devices on delete set null,
  customer_id uuid references customers on delete set null,
  product_id uuid references product_services on delete set null,
  quantity numeric(14, 2) check (quantity is null or quantity > 0),
  vendor text,
  cost numeric(18, 0) check (cost is null or cost >= 0),
  content text not null check (length(trim(content)) > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'done')),
  approved_by uuid references profiles on delete set null,
  approved_at timestamptz,
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
select apply_module_rls('tech_requests', 'ky_thuat');
drop trigger if exists tech_requests_guard on tech_requests;
create trigger tech_requests_guard before insert or update on tech_requests for each row execute function approval_guard('ky_thuat');

-- ===== Kinh doanh: kế hoạch công tác, dự án, bảng giá 4 loại khách + thưởng =====
create table if not exists sales_plans (
  id uuid primary key default gen_random_uuid(),
  plan_date date not null default (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  customer_id uuid not null references customers on delete cascade,
  purpose text not null check (length(trim(purpose)) > 0),
  status text not null default 'ke_hoach' check (status in ('ke_hoach', 'da_di', 'huy')),
  note text,
  owner_id uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists sales_plans_date_idx on sales_plans (plan_date);
select apply_module_rls('sales_plans', 'kinh_doanh');

create sequence if not exists sales_project_seq;
create table if not exists sales_projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DA-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('sales_project_seq')::text, 3, '0')),
  name text not null check (length(trim(name)) > 0),
  customer_id uuid references customers on delete set null,
  value numeric(18, 0) not null default 0 check (value >= 0),
  stage text not null default 'tiep_can' check (stage in ('tiep_can', 'khao_sat', 'bao_gia', 'dau_thau', 'thang', 'thua')),
  start_date date,
  end_date date,
  owner_id uuid references profiles on delete set null default auth.uid(),
  note text,
  created_at timestamptz not null default now()
);
select apply_module_rls('sales_projects', 'kinh_doanh');

alter table product_services add column if not exists price_2 numeric(18, 0) check (price_2 is null or price_2 >= 0);
alter table product_services add column if not exists price_3 numeric(18, 0) check (price_3 is null or price_3 >= 0);
alter table product_services add column if not exists price_4 numeric(18, 0) check (price_4 is null or price_4 >= 0);
alter table product_services add column if not exists bonus_sales numeric(18, 0) not null default 0 check (bonus_sales >= 0);
alter table product_services add column if not exists bonus_tech numeric(18, 0) not null default 0 check (bonus_tech >= 0);
alter table product_services add column if not exists bonus_per_unit boolean not null default true;

-- Quy tắc thưởng thanh toán sớm (key bonus.*): mọi người nội bộ đọc, admin sửa
drop policy if exists settings_select on app_settings;
create policy settings_select on app_settings for select to authenticated
  using (my_role() is not null and (key like 'company.%' or key like 'quote.%' or key like 'bonus.%'));
drop policy if exists settings_write on app_settings;
create policy settings_write on app_settings for all to authenticated
  using (my_role()::text = 'admin' and (key like 'company.%' or key like 'quote.%' or key like 'bonus.%'))
  with check (my_role()::text = 'admin' and (key like 'company.%' or key like 'quote.%' or key like 'bonus.%'));

-- ===== Thư mục hồ sơ: bucket riêng, thư mục đầu = tên bảng, thứ hai = id dòng; quyền theo phân hệ của bảng =====
create or replace function file_module(p_folder text) returns text
language sql immutable as $$
  -- tai-lieu-<phân hệ>/...: kho tài liệu của bộ phận (trang /tai-lieu)
  select case when p_folder like 'tai-lieu-%' then substr(p_folder, 10) else case p_folder when 'purchase_orders' then 'xnk' when 'new_products' then 'xnk' when 'shipments' then 'giao_hang'
    when 'tech_requests' then 'ky_thuat' when 'payment_requests' then 'ke_toan' when 'invoices' then 'ke_toan' when 'loans' then 'ke_toan'
    when 'sales_projects' then 'kinh_doanh' when 'legal_docs' then 'ho_so' end end
$$;
do $$ begin
  insert into storage.buckets (id, name, public) values ('ho-so', 'ho-so', false) on conflict (id) do nothing;
  insert into storage.buckets (id, name, public) values ('branding', 'branding', true) on conflict (id) do nothing;
  drop policy if exists ho_so_select on storage.objects;
  create policy ho_so_select on storage.objects for select to authenticated
    using (bucket_id = 'ho-so' and coalesce(public.module_level(public.file_module((storage.foldername(name))[1])), 0) >= 1);
  drop policy if exists ho_so_insert on storage.objects;
  create policy ho_so_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'ho-so' and coalesce(public.module_level(public.file_module((storage.foldername(name))[1])), 0) >= 2);
  drop policy if exists ho_so_delete on storage.objects;
  create policy ho_so_delete on storage.objects for delete to authenticated
    using (bucket_id = 'ho-so' and coalesce(public.module_level(public.file_module((storage.foldername(name))[1])), 0) >= 2);
  -- Logo công ty tải lên (trang in): chỉ admin ghi
  drop policy if exists branding_insert on storage.objects;
  create policy branding_insert on storage.objects for insert to authenticated with check (bucket_id = 'branding' and public.my_role()::text = 'admin');
  drop policy if exists branding_update on storage.objects;
  create policy branding_update on storage.objects for update to authenticated using (bucket_id = 'branding' and public.my_role()::text = 'admin');
  drop policy if exists branding_delete on storage.objects;
  create policy branding_delete on storage.objects for delete to authenticated using (bucket_id = 'branding' and public.my_role()::text = 'admin');
exception when undefined_table or invalid_schema_name then null; end $$;

-- Xóa tài khoản (nút Xóa ở /ky-thuat-vien): xóa auth.users bằng quyền chủ hàm, FK cascade/set null dọn dữ liệu liên quan.
-- auth.admin.deleteUser trên DB thật báo "Database error deleting user" dù xóa bằng SQL được. Chỉ service role gọi được (server đã kiểm admin)
create or replace function delete_auth_user(p_id uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  perform set_config('app.deleting_user', '1', true); -- auth_system(): trigger kiểm quyền bỏ qua trong giao dịch này
  delete from auth.users where id = p_id;
  if not found then raise exception 'Không tìm thấy tài khoản'; end if;
end $$;
revoke execute on function delete_auth_user(uuid) from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then revoke execute on function delete_auth_user(uuid) from anon; end if;
  if exists (select from pg_roles where rolname = 'authenticated') then revoke execute on function delete_auth_user(uuid) from authenticated; end if;
  if exists (select from pg_roles where rolname = 'service_role') then grant execute on function delete_auth_user(uuid) to service_role; end if;
end $$;

-- ===== Liên kết tự động giữa các phân hệ: nhập 1 nơi, nơi khác tự có (cùng trường dữ liệu) =====
-- Phiếu chi tự sinh khi đề nghị chuyển khoản chuyển sang "Đã chi"
alter table cash_vouchers add column if not exists payment_request_id uuid unique references payment_requests on delete set null;

-- Phiếu kho lưu xong (stock_doc_create cập nhật total ở cuối):
--   nhập mua hàng có NCC → hóa đơn phải trả (Kế toán/Công nợ); xuất cho khách (trừ nội bộ/kiểm kê) → phiếu gửi hàng (Giao hàng)
create or replace function stock_docs_link() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'in' and new.supplier_id is not null and new.total > 0 and coalesce(new.reason, 'Nhập mua hàng') = 'Nhập mua hàng' then
    insert into invoices (kind, supplier_id, invoice_no, issue_date, due_date, amount, content, stock_doc_id, created_by)
    values ('tra', new.supplier_id, new.invoice_no, new.doc_date, new.doc_date + 30, new.total, 'Nhập kho ' || new.code, new.id, auth.uid())
    on conflict (stock_doc_id) do update set invoice_no = coalesce(excluded.invoice_no, invoices.invoice_no)
      where invoices.invoice_no is distinct from coalesce(excluded.invoice_no, invoices.invoice_no);
  elsif new.kind = 'out' and new.customer_id is not null and coalesce(new.reason, '') not in ('Xuất sử dụng nội bộ', 'Xuất điều chỉnh kiểm kê') then
    insert into shipments (ship_date, stock_doc_id, customer_id, receiver, phone, address, created_by)
    select new.doc_date, new.id, new.customer_id, coalesce(new.partner_name, c.contact_name), c.phone, coalesce(c.shipping_address, c.address), auth.uid()
    from customers c where c.id = new.customer_id
    on conflict (stock_doc_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists stock_docs_link on stock_docs;
create trigger stock_docs_link after update of total, invoice_no on stock_docs for each row execute function stock_docs_link();

-- Xóa phiếu kho lập sai: bỏ luôn hóa đơn phải trả chưa trả đồng nào và phiếu gửi chưa gửi đã tự sinh từ nó
create or replace function stock_docs_unlink() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from invoices i where i.stock_doc_id = old.id and not exists (select 1 from cash_vouchers v where v.invoice_id = i.id);
  delete from shipments where stock_doc_id = old.id and status = 'cho_gui';
  return old;
end $$;
drop trigger if exists stock_docs_unlink on stock_docs;
create trigger stock_docs_unlink before delete on stock_docs for each row execute function stock_docs_unlink();

-- Báo giá khách chấp nhận → hóa đơn phải thu (vào Công nợ khách hàng), hạn 30 ngày
create or replace function quotations_to_invoice() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' and new.total > 0
    and not exists (select 1 from invoices where quotation_id = new.id) then
    insert into invoices (kind, customer_id, issue_date, due_date, amount, content, quotation_id, created_by)
    values ('thu', new.customer_id, (now() at time zone 'Asia/Ho_Chi_Minh')::date, (now() at time zone 'Asia/Ho_Chi_Minh')::date + 30,
      new.total, 'Báo giá ' || new.code || ': ' || new.subject, new.id, auth.uid());
  end if;
  return new;
end $$;
drop trigger if exists quotations_to_invoice on quotations;
create trigger quotations_to_invoice after update of status on quotations for each row execute function quotations_to_invoice();

-- Hóa đơn: chọn báo giá / phiếu kho thì tự điền khách hoặc NCC + số tiền
create or replace function invoices_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.quotation_id is not null then
    select coalesce(new.customer_id, q.customer_id), coalesce(new.amount, q.total) into new.customer_id, new.amount from quotations q where q.id = new.quotation_id;
  end if;
  if new.stock_doc_id is not null then
    select coalesce(new.supplier_id, d.supplier_id), coalesce(new.amount, d.total) into new.supplier_id, new.amount from stock_docs d where d.id = new.stock_doc_id;
  end if;
  return new;
end $$;
drop trigger if exists invoices_fill on invoices;
create trigger invoices_fill before insert or update on invoices for each row execute function invoices_fill();

-- Số hóa đơn NCC ghi ở hóa đơn phải trả → cập nhật lại phiếu nhập kho (cùng trường invoice_no)
create or replace function invoices_to_stock() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.stock_doc_id is not null and new.invoice_no is not null then
    update stock_docs set invoice_no = new.invoice_no where id = new.stock_doc_id and invoice_no is distinct from new.invoice_no;
  end if;
  return new;
end $$;
drop trigger if exists invoices_to_stock on invoices;
create trigger invoices_to_stock after insert or update of invoice_no on invoices for each row execute function invoices_to_stock();

-- Đề nghị chuyển khoản: chọn hóa đơn thì tự điền người thụ hưởng (NCC/khách) + số còn nợ
create or replace function payment_requests_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.invoice_id is not null and (new.amount is null or coalesce(trim(new.beneficiary), '') = '') then
    select coalesce(nullif(trim(new.beneficiary), ''), s.name, c.name), coalesce(new.amount, nullif(b.remaining, 0))
      into new.beneficiary, new.amount
    from invoice_balances b left join suppliers s on s.id = b.supplier_id left join customers c on c.id = b.customer_id
    where b.id = new.invoice_id;
  end if;
  return new;
end $$;
drop trigger if exists payment_requests_fill on payment_requests;
create trigger payment_requests_fill before insert or update on payment_requests for each row execute function payment_requests_fill();

-- Đề nghị chuyển sang "Đã chi" → phiếu chi (Sổ quỹ) gắn hóa đơn, trừ công nợ phải trả
create or replace function payment_requests_paid() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'paid' and old.status is distinct from 'paid' then
    insert into cash_vouchers (kind, fund, voucher_date, amount, supplier_id, customer_id, invoice_id, partner_name, reason, payment_request_id, created_by)
    select 'chi', 'ngan_hang', coalesce(new.pay_date, (now() at time zone 'Asia/Ho_Chi_Minh')::date), new.amount, i.supplier_id, i.customer_id, new.invoice_id,
      new.beneficiary, coalesce(new.content, 'Chi theo đề nghị ' || new.code), new.id, auth.uid()
    from (select 1) x left join invoices i on i.id = new.invoice_id
    on conflict (payment_request_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists payment_requests_paid on payment_requests;
create trigger payment_requests_paid after update of status on payment_requests for each row execute function payment_requests_paid();

-- Phiếu gửi hàng: chọn khách thì tự điền người nhận, điện thoại, địa chỉ giao
create or replace function shipments_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.customer_id is not null and (new.receiver is null or new.phone is null or new.address is null) then
    select coalesce(new.receiver, c.contact_name, c.name), coalesce(new.phone, c.phone), coalesce(new.address, c.shipping_address, c.address)
      into new.receiver, new.phone, new.address from customers c where c.id = new.customer_id;
  end if;
  return new;
end $$;
drop trigger if exists shipments_fill on shipments;
create trigger shipments_fill before insert or update on shipments for each row execute function shipments_fill();

-- Đề nghị kỹ thuật: chọn phiếu sửa chữa thì tự điền thiết bị + khách hàng
create or replace function tech_requests_fill() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.ticket_id is not null then
    select coalesce(new.device_id, t.device_id), coalesce(new.customer_id, t.customer_id) into new.device_id, new.customer_id from tickets t where t.id = new.ticket_id;
  end if;
  if new.device_id is not null and new.customer_id is null then
    select customer_id into new.customer_id from devices where id = new.device_id;
  end if;
  return new;
end $$;
drop trigger if exists tech_requests_fill on tech_requests;
create trigger tech_requests_fill before insert or update on tech_requests for each row execute function tech_requests_fill();

-- ===== Nhập biểu mẫu Excel xuất từ MISA (/bieu-mau, 03/12/2026) =====
-- Danh mục nhân viên (danh bạ theo MISA; khác tài khoản đăng nhập ở profiles)
create table if not exists employees (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (length(trim(code)) > 0),
  name text not null check (length(trim(name)) > 0),
  tax_code text,
  title text,
  department text,
  bank_account text,
  bank_name text,
  note text,
  created_at timestamptz not null default now()
);
alter table employees enable row level security;
drop policy if exists employees_sel on employees;
create policy employees_sel on employees for select to authenticated using (is_staff() or module_level('ke_toan') >= 1);
drop policy if exists employees_write on employees;
create policy employees_write on employees for all to authenticated
  using (my_role()::text = 'admin' or module_level('ke_toan') >= 2) with check (my_role()::text = 'admin' or module_level('ke_toan') >= 2);

-- Sổ chi tiết bán hàng (từng dòng hàng của chứng từ bán hàng MISA); nhập lại cùng số chứng từ thì thay dòng cũ
create table if not exists sales_ledger (
  id uuid primary key default gen_random_uuid(),
  doc_date date not null,
  doc_no text not null,
  invoice_no text,
  customer_name text,
  customer_id uuid references customers on delete set null,
  item_code text,
  item_name text,
  unit text,
  quantity numeric(14, 2) not null default 0,
  unit_price numeric(18, 2) not null default 0,
  revenue numeric(18, 0) not null default 0,
  return_qty numeric(14, 2) not null default 0,
  return_amount numeric(18, 0) not null default 0,
  vat numeric(18, 0) not null default 0,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists sales_ledger_doc_idx on sales_ledger (doc_no);
create index if not exists sales_ledger_date_idx on sales_ledger (doc_date);
alter table sales_ledger enable row level security;
drop policy if exists sales_ledger_sel on sales_ledger;
create policy sales_ledger_sel on sales_ledger for select to authenticated using (module_level('kinh_doanh') >= 1 or module_level('ke_toan') >= 1);
drop policy if exists sales_ledger_ins on sales_ledger;
create policy sales_ledger_ins on sales_ledger for insert to authenticated with check (module_level('kinh_doanh') >= 2 or module_level('ke_toan') >= 2);
drop policy if exists sales_ledger_upd on sales_ledger;
create policy sales_ledger_upd on sales_ledger for update to authenticated
  using (module_level('kinh_doanh') >= 2 or module_level('ke_toan') >= 2) with check (module_level('kinh_doanh') >= 2 or module_level('ke_toan') >= 2);
drop policy if exists sales_ledger_del on sales_ledger;
create policy sales_ledger_del on sales_ledger for delete to authenticated using (module_level('kinh_doanh') >= 2 or module_level('ke_toan') >= 2);

-- Phiếu "Tồn đầu kỳ" là phiếu nhập không có nhà cung cấp
alter table stock_docs drop constraint if exists stock_docs_check;
do $$ begin
  alter table stock_docs add constraint stock_docs_supplier_chk check (kind = 'out' or supplier_id is not null or reason = 'Tồn đầu kỳ');
exception when duplicate_object then null; end $$;

-- Nhập tồn kho (báo cáo Tổng hợp tồn kho MISA, lấy cột Cuối kỳ) thành 1 phiếu "Tồn đầu kỳ" của kho, ngày p_date.
-- Nhập lại cùng kho + ngày thì thay phiếu cũ. Mặt hàng chưa có thì tạo mới. p_rows: [{code, name, unit, qty, value}]
create or replace function stock_opening_import(p_wh uuid, p_date date, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; v_wh warehouses; v_doc uuid; v_code text; v_item uuid; v_qty numeric; n int := 0; v_items uuid[] := '{}'; v_bad text;
begin
  if not is_stock_keeper() then raise exception 'Chỉ thủ kho hoặc quản trị viên được nhập tồn kho'; end if;
  select * into v_wh from warehouses where id = p_wh;
  if not found then raise exception 'Chọn kho'; end if;
  v_code := 'TDK-' || v_wh.code || '-' || to_char(p_date, 'YYMMDD');
  select id into v_doc from stock_docs where code = v_code;
  if v_doc is not null then
    select array_agg(item_id) into v_items from stock_doc_items where doc_id = v_doc;
    delete from stock_doc_items where doc_id = v_doc;
  else
    insert into stock_docs (code, kind, doc_date, reason, note) values (v_code, 'in', p_date, 'Tồn đầu kỳ', 'Nhập từ Excel tồn kho') returning id into v_doc;
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_qty := coalesce(nullif(r ->> 'qty', '')::numeric, 0);
    if coalesce(trim(r ->> 'code'), '') = '' or v_qty <= 0 then continue; end if;
    insert into product_services (code, name, unit, kind, warehouse_id)
    values (trim(r ->> 'code'), coalesce(nullif(trim(r ->> 'name'), ''), trim(r ->> 'code')), coalesce(nullif(trim(r ->> 'unit'), ''), 'Cái'), 'vat_tu', p_wh)
    on conflict (code) do update set kind = case when product_services.kind = 'dich_vu' then 'vat_tu' else product_services.kind end
    returning id into v_item;
    insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id)
    values (v_doc, v_item, v_qty, round(coalesce(nullif(r ->> 'value', '')::numeric, 0) / v_qty), p_wh);
    v_items := v_items || v_item;
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'File không có mặt hàng nào còn tồn (cột Cuối kỳ > 0)'; end if;
  v_bad := stock_negative_bucket(v_items);
  if v_bad is not null then raise exception 'Không nhập được: tồn % sẽ bị âm (đã có phiếu xuất sau ngày này)', v_bad; end if;
  update stock_docs set total = (select coalesce(sum(amount), 0) from stock_doc_items where doc_id = v_doc) where id = v_doc;
  return n;
end $$;
grant execute on function stock_opening_import(uuid, date, jsonb) to authenticated;

-- Nhập Tổng hợp công nợ (MISA): số dư cuối kỳ của file thành số dư trong app.
--   thu: khách hàng (tạo/cập nhật theo mã) + dư đầu kỳ công nợ = Nợ − Có cuối kỳ
--   tra: nhà cung cấp (tạo/cập nhật theo mã) + hóa đơn phải trả "Số dư công nợ" mã DK-<mã NCC> = Có − Nợ cuối kỳ (nhập lại thì cập nhật)
-- p_rows: [{code, name, debit, credit}]
create or replace function debt_balance_import(p_kind text, p_date date, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; v_id uuid; n int := 0; v_code text; v_name text; v_bal numeric;
begin
  if module_level('cong_no') < 2 and module_level('ke_toan') < 2 then raise exception 'Bạn không có quyền nhập công nợ'; end if;
  if p_kind not in ('thu', 'tra') then raise exception 'Loại công nợ không hợp lệ'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    v_code := nullif(trim(r ->> 'code'), '');
    v_name := nullif(trim(r ->> 'name'), '');
    if v_code is null or v_name is null then continue; end if;
    v_bal := coalesce(nullif(r ->> 'debit', '')::numeric, 0) - coalesce(nullif(r ->> 'credit', '')::numeric, 0);
    if p_kind = 'thu' then
      insert into customers (code, name, tax_code, kind, opening_debt)
      values (v_code, v_name, v_code, 'doanh_nghiep', round(v_bal))
      on conflict (code) do update set opening_debt = round(v_bal), updated_at = now();
    else
      insert into suppliers (code, name, tax_code) values (v_code, v_name, v_code)
      on conflict (code) do update set name = suppliers.name
      returning id into v_id;
      if -v_bal > 0 then
        insert into invoices (code, kind, supplier_id, invoice_no, issue_date, due_date, amount, content)
        values ('DK-' || v_code, 'tra', v_id, 'Số dư', p_date, p_date, round(-v_bal), 'Số dư công nợ đến ' || to_char(p_date, 'DD/MM/YYYY'))
        on conflict (code) do update set amount = excluded.amount, issue_date = excluded.issue_date, due_date = excluded.due_date, content = excluded.content;
      else
        delete from invoices i where i.code = 'DK-' || v_code and not exists (select 1 from cash_vouchers v where v.invoice_id = i.id);
      end if;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function debt_balance_import(text, date, jsonb) to authenticated;

-- ===== Hồ sơ – Giấy tờ (07/12/2026): phân hệ ho_so, giấy tờ có hạn + nhắc hạn, trình ký nhiều cấp, File cá nhân, tìm hồ sơ =====
alter table user_perms drop constraint if exists user_perms_module_check;
alter table user_perms add constraint user_perms_module_check check (module in ('cong_no', 'ke_toan', 'xnk', 'giao_hang', 'ky_thuat', 'kinh_doanh', 'kho', 'ho_so'));

-- Giấy tờ có hạn: hợp đồng, bảo hành, giấy phép lưu hành, kiểm định, CO/CQ, catalogue... (file ở ho-so/legal_docs/<id>/)
create sequence if not exists legal_doc_seq;
create table if not exists legal_docs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('GT-' || lpad(nextval('legal_doc_seq')::text, 4, '0')),
  kind text not null default 'hop_dong' check (kind in ('hop_dong', 'bao_hanh', 'giay_phep', 'kiem_dinh', 'co_cq', 'catalogue', 'khac')),
  title text not null check (length(trim(title)) > 0),
  doc_no text,
  customer_id uuid references customers on delete set null,
  supplier_id uuid references suppliers on delete set null,
  product_id uuid references product_services on delete set null,
  device_id uuid references devices on delete set null,
  issue_date date,
  expiry_date date,
  remind_days int not null default 30 check (remind_days between 0 and 365),
  owner_id uuid references profiles on delete set null default auth.uid(),
  note text,
  created_at timestamptz not null default now(),
  check (expiry_date is null or issue_date is null or expiry_date >= issue_date)
);
create index if not exists legal_docs_expiry_idx on legal_docs (expiry_date);
create index if not exists legal_docs_product_idx on legal_docs (product_id);
select apply_module_rls('legal_docs', 'ho_so');

create or replace view legal_doc_status with (security_invoker = true) as
  select d.*, (d.expiry_date - (now() at time zone 'Asia/Ho_Chi_Minh')::date) as days_left,
    case when d.expiry_date is null then 'khong_han'
      when d.expiry_date < (now() at time zone 'Asia/Ho_Chi_Minh')::date then 'het_han'
      when d.expiry_date - (now() at time zone 'Asia/Ho_Chi_Minh')::date <= d.remind_days then 'sap_het'
      else 'con_han' end as state
  from legal_docs d;
grant select on legal_doc_status to authenticated;

-- Nhắc hạn: báo người phụ trách (không có thì admin) vào các mốc remind_days, 15, 7, 3, 1, 0 ngày và ngày quá hạn đầu tiên; mỗi ngày 1 lần
create or replace function remind_legal_docs() returns int
language plpgsql security definer set search_path = public as $$
declare r record; v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_left int; v_n int := 0; v_title text; v_uid uuid;
begin
  for r in select d.* from legal_docs d where d.expiry_date is not null and d.expiry_date between v_today - 1 and v_today + 365 loop
    v_left := r.expiry_date - v_today;
    continue when not (v_left = -1 or (v_left <= r.remind_days and v_left in (r.remind_days, 15, 7, 3, 1, 0)));
    v_title := case when v_left < 0 then 'Giấy tờ đã hết hạn' when v_left = 0 then 'Giấy tờ hết hạn hôm nay' else 'Giấy tờ sắp hết hạn' end;
    for v_uid in
      select p.id from profiles p where p.active and (p.id = r.owner_id or (r.owner_id is null and p.role::text = 'admin'))
    loop
      if not exists (select 1 from notifications n where n.user_id = v_uid and n.link = '/giay-to?q=' || r.code
                     and n.created_at >= (v_today::timestamp at time zone 'Asia/Ho_Chi_Minh')) then
        insert into notifications (user_id, title, body, link) values (v_uid, v_title,
          r.code || ' · ' || r.title || case when v_left >= 0 then ' – còn ' || v_left || ' ngày' else '' end || ' (hạn ' || to_char(r.expiry_date, 'DD/MM/YYYY') || ')',
          '/giay-to?q=' || r.code);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;
  return v_n;
end $$;
grant execute on function remind_legal_docs() to authenticated;

-- Trình ký nhiều cấp: người lập chọn tối đa 5 người duyệt theo thứ tự; chỉ người đang tới lượt mới duyệt/từ chối
create sequence if not exists sign_request_seq;
create table if not exists sign_requests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('TK-' || to_char(now() at time zone 'Asia/Ho_Chi_Minh', 'YYMM') || '-' || lpad(nextval('sign_request_seq')::text, 4, '0')),
  title text not null check (length(trim(title)) > 0),
  kind text not null default 'khac' check (kind in ('hop_dong', 'thanh_toan', 'mua_hang', 'cong_van', 'khac')),
  content text,
  amount numeric(18, 0) check (amount is null or amount >= 0),
  approvers uuid[] not null check (cardinality(approvers) between 1 and 5),
  step int not null default 1,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  created_by uuid references profiles on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists sign_requests_approvers_idx on sign_requests using gin (approvers);
create table if not exists sign_steps (
  id bigserial primary key,
  request_id uuid not null references sign_requests on delete cascade,
  step int not null,
  actor_id uuid references profiles on delete set null default auth.uid(),
  action text not null check (action in ('submit', 'approve', 'reject', 'cancel', 'comment')),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists sign_steps_req_idx on sign_steps (request_id, id);
alter table sign_requests enable row level security;
alter table sign_steps enable row level security;
drop policy if exists sign_requests_sel on sign_requests;
create policy sign_requests_sel on sign_requests for select to authenticated
  using (my_role() is not null and (created_by = auth.uid() or auth.uid() = any (approvers) or my_role()::text = 'admin'));
drop policy if exists sign_requests_ins on sign_requests;
create policy sign_requests_ins on sign_requests for insert to authenticated with check (my_role() is not null);
drop policy if exists sign_requests_del on sign_requests;
create policy sign_requests_del on sign_requests for delete to authenticated
  using (my_role()::text = 'admin' or (created_by = auth.uid() and status <> 'approved'));
drop policy if exists sign_steps_sel on sign_steps;
create policy sign_steps_sel on sign_steps for select to authenticated using (exists (select 1 from sign_requests s where s.id = request_id));

create or replace function sign_requests_init() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_by := auth.uid(); new.step := 1; new.status := 'pending'; new.done_at := null;
  if exists (select 1 from unnest(new.approvers) a left join profiles p on p.id = a where p.id is null or not p.active) then
    raise exception 'Người duyệt không hợp lệ';
  end if;
  return new;
end $$;
drop trigger if exists sign_requests_init on sign_requests;
create trigger sign_requests_init before insert on sign_requests for each row execute function sign_requests_init();

create or replace function sign_requests_submitted() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into sign_steps (request_id, step, actor_id, action) values (new.id, 0, new.created_by, 'submit');
  insert into notifications (user_id, title, body, link)
    values (new.approvers[1], 'Có hồ sơ chờ bạn ký', new.code || ' · ' || new.title, '/trinh-ky/' || new.id);
  return new;
end $$;
drop trigger if exists sign_requests_submitted on sign_requests;
create trigger sign_requests_submitted after insert on sign_requests for each row execute function sign_requests_submitted();

create or replace function sign_action(p_id uuid, p_action text, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare r sign_requests; v_uid uuid := auth.uid();
begin
  select * into r from sign_requests where id = p_id for update;
  if r.id is null or not (r.created_by = v_uid or v_uid = any (r.approvers) or my_role()::text = 'admin') then raise exception 'Không tìm thấy hồ sơ trình ký'; end if;
  if p_action = 'comment' then
    if coalesce(trim(p_note), '') = '' then raise exception 'Nhập nội dung ý kiến'; end if;
    insert into sign_steps (request_id, step, action, note) values (p_id, r.step, 'comment', p_note);
    return r.status;
  end if;
  if r.status <> 'pending' then raise exception 'Hồ sơ đã kết thúc, không thao tác được'; end if;
  if p_action = 'cancel' then
    if r.created_by <> v_uid then raise exception 'Chỉ người trình mới rút hồ sơ'; end if;
    update sign_requests set status = 'cancelled', done_at = now() where id = p_id;
  elsif p_action in ('approve', 'reject') then
    if r.approvers[r.step] <> v_uid then raise exception 'Chưa tới lượt bạn ký hồ sơ này'; end if;
    if p_action = 'reject' then
      update sign_requests set status = 'rejected', done_at = now() where id = p_id;
      insert into notifications (user_id, title, body, link) values (r.created_by, 'Hồ sơ bị từ chối', r.code || ' · ' || r.title || coalesce(' – ' || nullif(trim(p_note), ''), ''), '/trinh-ky/' || p_id);
    elsif r.step >= cardinality(r.approvers) then
      update sign_requests set status = 'approved', done_at = now() where id = p_id;
      insert into notifications (user_id, title, body, link) values (r.created_by, 'Hồ sơ đã được ký duyệt', r.code || ' · ' || r.title, '/trinh-ky/' || p_id);
    else
      update sign_requests set step = step + 1 where id = p_id;
      insert into notifications (user_id, title, body, link) values (r.approvers[r.step + 1], 'Có hồ sơ chờ bạn ký', r.code || ' · ' || r.title, '/trinh-ky/' || p_id);
    end if;
  else
    raise exception 'Thao tác không hợp lệ';
  end if;
  insert into sign_steps (request_id, step, action, note) values (p_id, r.step, p_action, nullif(trim(p_note), ''));
  return (select status from sign_requests where id = p_id);
end $$;
grant execute on function sign_action(uuid, text, text) to authenticated;

-- File đính kèm trình ký: ho-so/sign_requests/<id>/ – ai thấy hồ sơ thì xem được; người trình + người duyệt tải lên; người trình xóa
do $$ begin
  drop policy if exists sign_files_select on storage.objects;
  create policy sign_files_select on storage.objects for select to authenticated
    using (bucket_id = 'ho-so' and (storage.foldername(name))[1] = 'sign_requests'
      and exists (select 1 from public.sign_requests s where s.id::text = (storage.foldername(name))[2]));
  drop policy if exists sign_files_insert on storage.objects;
  create policy sign_files_insert on storage.objects for insert to authenticated
    with check (bucket_id = 'ho-so' and (storage.foldername(name))[1] = 'sign_requests'
      and exists (select 1 from public.sign_requests s where s.id::text = (storage.foldername(name))[2] and (s.created_by = auth.uid() or auth.uid() = any (s.approvers))));
  drop policy if exists sign_files_delete on storage.objects;
  create policy sign_files_delete on storage.objects for delete to authenticated
    using (bucket_id = 'ho-so' and (storage.foldername(name))[1] = 'sign_requests'
      and exists (select 1 from public.sign_requests s where s.id::text = (storage.foldername(name))[2] and s.created_by = auth.uid() and s.status = 'pending'));

  -- Đổi tên file trong kho hồ sơ (move cần quyền update)
  drop policy if exists ho_so_update on storage.objects;
  create policy ho_so_update on storage.objects for update to authenticated
    using (bucket_id = 'ho-so' and coalesce(public.module_level(public.file_module((storage.foldername(name))[1])), 0) >= 2);

  -- File cá nhân: bucket ca-nhan, thư mục đầu = id người dùng, chỉ chủ tài khoản thấy
  insert into storage.buckets (id, name, public) values ('ca-nhan', 'ca-nhan', false) on conflict (id) do nothing;
  drop policy if exists ca_nhan_select on storage.objects;
  create policy ca_nhan_select on storage.objects for select to authenticated using (bucket_id = 'ca-nhan' and (storage.foldername(name))[1] = auth.uid()::text);
  drop policy if exists ca_nhan_insert on storage.objects;
  create policy ca_nhan_insert on storage.objects for insert to authenticated with check (bucket_id = 'ca-nhan' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() is not null);
  drop policy if exists ca_nhan_update on storage.objects;
  create policy ca_nhan_update on storage.objects for update to authenticated using (bucket_id = 'ca-nhan' and (storage.foldername(name))[1] = auth.uid()::text);
  drop policy if exists ca_nhan_delete on storage.objects;
  create policy ca_nhan_delete on storage.objects for delete to authenticated using (bucket_id = 'ca-nhan' and (storage.foldername(name))[1] = auth.uid()::text);
exception when insufficient_privilege or undefined_table then null;
end $$;

-- Tìm file theo tên trong kho hồ sơ + file cá nhân (theo quyền người tìm: RLS của storage.objects)
create or replace function search_files(p_q text) returns table (bucket text, path text, size bigint, created_at timestamptz)
language plpgsql stable security invoker set search_path = public as $$
begin
  return query select o.bucket_id::text, o.name::text, coalesce((o.metadata ->> 'size')::bigint, 0), o.created_at
  from storage.objects o
  where o.bucket_id in ('ho-so', 'ca-nhan') and o.name not like '%/.keep' and length(trim(p_q)) >= 2
    and o.name ilike '%' || replace(replace(trim(p_q), '%', ''), '_', '\_') || '%'
  order by o.created_at desc limit 200;
end $$;
grant execute on function search_files(text) to authenticated;
