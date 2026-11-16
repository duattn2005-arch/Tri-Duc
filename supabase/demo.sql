-- Dữ liệu DEMO nhiều số liệu để xem dashboard. CHỈ nạp vào Supabase giả lập (npm run demo), KHÔNG chạy trên DB thật.
-- Chạy sau schema.sql + seed.sql. Tắt trigger trong lúc nạp để đặt thẳng trạng thái báo giá, phiếu đã xong...
set session_replication_role = replica;
select setseed(0.42);

do $$
declare
  techs uuid[] := array['00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c3']::uuid[];
  sellers uuid[] := array['00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e3']::uuid[];
  keeper uuid := '00000000-0000-0000-0000-0000000000f1';
  mgr uuid := '00000000-0000-0000-0000-0000000000b1';
  wh uuid := 'a0000000-0000-0000-0000-000000000001';
  custs uuid[]; devs uuid[]; sups uuid[]; regular uuid[]; low uuid[]; opps uuid[]; sellables uuid[];
  rid uuid; d date; t timestamptz; st text; n int; i int; j int; m int; k int; q numeric; price numeric; total numeric;
  hosp text[] := array['Bệnh viện Đa khoa tỉnh Long An', 'Bệnh viện Nhi Đồng 3', 'Bệnh viện Đa khoa Hoàn Mỹ', 'Phòng khám Đa khoa Sài Gòn', 'Bệnh viện Quận 7',
    'Bệnh viện Đa khoa Bình Dương', 'Trung tâm Y tế huyện Củ Chi', 'Bệnh viện Phụ sản Mê Kông', 'Bệnh viện Mắt TP.HCM', 'Phòng khám Quốc tế Victoria',
    'Bệnh viện Đa khoa Đồng Nai', 'Bệnh viện Tim Tâm Đức'];
  devnames text[] := array['Máy thở', 'Monitor theo dõi bệnh nhân', 'Máy siêu âm', 'Máy xét nghiệm sinh hóa', 'Máy X-quang', 'Bơm tiêm điện', 'Máy điện tim 12 kênh',
    'Máy huyết học 5 thành phần', 'Lồng ấp trẻ sơ sinh', 'Máy gây mê', 'Dao mổ điện', 'Máy hấp tiệt trùng'];
  issues text[] := array['Báo lỗi cảm biến', 'Không lên nguồn', 'Màn hình nhấp nháy', 'Kết quả đo sai lệch', 'Báo động liên tục', 'Bảo trì định kỳ',
    'Kẹt cơ cấu cơ khí', 'Rò rỉ dung dịch', 'Lỗi phần mềm, treo máy', 'Hiệu chuẩn theo kế hoạch'];
  items text[][] := array[
    ['LK-SPO2', 'Cảm biến SpO2 người lớn', 'linh_kien', 'Cái', '1800000'], ['LK-NIBP', 'Bao đo huyết áp NIBP', 'linh_kien', 'Cái', '650000'],
    ['LK-ECG5', 'Cáp ECG 5 đạo trình', 'linh_kien', 'Sợi', '2200000'], ['LK-BAT', 'Pin sạc monitor 14.8V', 'linh_kien', 'Viên', '3500000'],
    ['LK-FLOW', 'Cảm biến lưu lượng máy thở', 'linh_kien', 'Cái', '7800000'], ['LK-O2', 'Cảm biến Oxy máy thở', 'linh_kien', 'Cái', '4200000'],
    ['LK-PROBE', 'Đầu dò siêu âm Convex', 'linh_kien', 'Cái', '95000000'], ['LK-FAN', 'Quạt tản nhiệt 12V', 'linh_kien', 'Cái', '350000'],
    ['VT-GEL', 'Gel siêu âm 5 lít', 'vat_tu', 'Can', '320000'], ['VT-ECGP', 'Giấy in điện tim 80mm', 'vat_tu', 'Cuộn', '45000'],
    ['VT-DIEN', 'Điện cực dán ECG', 'vat_tu', 'Túi', '120000'], ['VT-LOC', 'Phin lọc khuẩn máy thở', 'vat_tu', 'Hộp', '850000'],
    ['VT-DAY', 'Dây truyền dịch bơm tiêm', 'vat_tu', 'Hộp', '540000'], ['VT-CLEAN', 'Dung dịch rửa máy huyết học', 'vat_tu', 'Can', '1600000'],
    ['VT-LYSE', 'Dung dịch ly giải huyết học', 'vat_tu', 'Chai', '1350000'], ['VT-QC', 'Mẫu chuẩn QC sinh hóa', 'vat_tu', 'Hộp', '2900000'],
    ['TB-MON', 'Monitor 5 thông số', 'thiet_bi', 'Máy', '38000000'], ['TB-BOM', 'Bơm tiêm điện', 'thiet_bi', 'Máy', '16500000'],
    ['TB-ECG', 'Máy điện tim 3 kênh', 'thiet_bi', 'Máy', '29000000'], ['TB-SPO2', 'Máy đo SpO2 cầm tay', 'thiet_bi', 'Máy', '4800000'],
    ['LK-LCD', 'Màn hình LCD monitor 12 inch', 'linh_kien', 'Cái', '6500000'], ['LK-BOARD', 'Bo mạch nguồn máy X-quang', 'linh_kien', 'Cái', '18000000'],
    ['VT-PHIM', 'Phim X-quang khô 35x43', 'vat_tu', 'Hộp', '3800000'], ['TB-HAP', 'Máy hấp tiệt trùng 18 lít', 'thiet_bi', 'Máy', '42000000']];
begin
  -- Khách hàng + thiết bị
  custs := array(select id from customers);
  for i in 1..array_length(hosp, 1) loop
    insert into customers (name, address, contact_name, phone) values (hosp[i], (10 + i * 7) || ' Đường số ' || i || ', TP.HCM', 'Phòng VT-TBYT', '028 38' || lpad((i * 1371)::text, 6, '0'))
      returning customers.id into rid;
    custs := custs || rid;
  end loop;
  devs := array(select id from devices);
  for i in 1..48 loop
    insert into devices (code, name, model, serial, customer_id, location)
    values ('TB-D' || lpad(i::text, 3, '0'), devnames[1 + (i % array_length(devnames, 1))], 'Model ' || chr(65 + i % 20) || (100 + i), 'SN-DEMO-' || lpad(i::text, 4, '0'),
      custs[1 + (i % array_length(custs, 1))], 'Khoa ' || (array['ICU', 'Cấp cứu', 'Nội', 'Ngoại', 'Xét nghiệm', 'CĐHA', 'Sản'])[1 + i % 7])
    returning devices.id into rid;
    devs := devs || rid;
  end loop;

  -- Phiếu sửa chữa 12 tháng: cũ thì phần lớn đã xong, gần đây đủ trạng thái
  for i in 1..140 loop
    t := now() - (random() * 365 || ' days')::interval;
    st := case when t < now() - interval '30 days' then (array['done', 'done', 'done', 'done', 'done', 'cancelled', 'done'])[1 + floor(random() * 7)::int]
               else (array['new', 'assigned', 'assigned', 'in_progress', 'waiting_parts', 'done', 'done'])[1 + floor(random() * 7)::int] end;
    k := 1 + floor(random() * array_length(devs, 1))::int;
    insert into tickets (title, description, device_id, customer_id, technician_id, status, priority, scheduled_start, scheduled_end, completed_at, created_by, created_at, updated_at)
    select issues[1 + floor(random() * array_length(issues, 1))::int] || ' – ' || dv.name, null, dv.id, dv.customer_id,
      case when st = 'new' then null else techs[1 + floor(random() * 3)::int] end, st::ticket_status,
      (array['low', 'normal', 'normal', 'normal', 'high', 'urgent'])[1 + floor(random() * 6)::int]::ticket_priority,
      t + interval '1 day', t + interval '1 day 3 hour',
      case when st = 'done' then t + ((1 + random() * 6) || ' days')::interval end, mgr, t, t
    from devices dv where dv.id = devs[k];
  end loop;
  -- Vài phiếu quá hạn: lịch đã qua nhưng chưa xong
  update tickets set scheduled_start = now() - interval '3 day', scheduled_end = now() - interval '2 day 20 hour'
    where id in (select id from tickets where status in ('assigned', 'in_progress') order by created_at limit 4);

  -- Kế hoạch bảo trì định kỳ
  for i in 1..18 loop
    insert into maintenance_plans (customer_id, device_id, title, interval_months, next_due, technician_id, created_by)
    select dv.customer_id, dv.id, 'Bảo trì định kỳ ' || dv.name, (array[3, 6, 6, 12])[1 + i % 4], current_date + (i * 5 - 20), techs[1 + i % 3], mgr
    from devices dv where dv.id = devs[1 + (i * 3) % array_length(devs, 1)];
  end loop;

  -- Nhà cung cấp + hàng hóa
  sups := array(select id from suppliers);
  for i in 1..4 loop
    insert into suppliers (name, contact_name, phone, address)
    values ((array['Công ty TNHH Medtech Việt', 'Công ty CP Dược phẩm & TBYT Hà Nội', 'Công ty TNHH Thương mại Đông Á', 'Công ty TNHH Kỹ thuật Y khoa Á Châu'])[i],
      (array['Trần Văn Hùng', 'Phạm Thị Thu', 'Lê Quốc Việt', 'Đặng Minh Châu'])[i], '090' || (1234560 + i * 1111), 'TP.HCM')
    returning suppliers.id into rid;
    sups := sups || rid;
  end loop;
  for i in 1..array_length(items, 1) loop
    insert into product_services (code, name, kind, unit, price, vat_rate, min_stock, supplier_id, warehouse_id)
    values (items[i][1], items[i][2], items[i][3], items[i][4], items[i][5]::numeric, 8,
      case items[i][3] when 'thiet_bi' then 1 when 'linh_kien' then 4 else 10 end, sups[1 + i % array_length(sups, 1)], wh)
    returning product_services.id into rid;
    -- 4 mã cuối: 2 chưa từng nhập (đã hết), 2 nhập ít (dưới định mức); còn lại là hàng thường xuyên
    if i > array_length(items, 1) - 2 then null;
    elsif i > array_length(items, 1) - 4 then low := low || rid;
    else regular := regular || rid; end if;
  end loop;
  insert into product_services (code, name, kind, unit, price, vat_rate)
  values ('DV-HC', 'Hiệu chuẩn thiết bị', 'dich_vu', 'Lần', 1800000, 8), ('DV-LD', 'Lắp đặt, đào tạo sử dụng', 'dich_vu', 'Gói', 3500000, 8);

  -- Phiếu kho: tồn đầu kỳ 13 tháng trước, rồi mỗi tháng 3 phiếu nhập + 4 phiếu xuất
  insert into stock_docs (code, kind, doc_date, supplier_id, reason, partner_name, invoice_no, created_by)
  values ('PN-DEMO-0000', 'in', current_date - 395, sups[1], 'Nhập tồn đầu kỳ', 'Kiểm kê đầu kỳ', 'TDK', keeper) returning stock_docs.id into rid;
  insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id)
  select rid, ps.id, case when ps.id = any(low) then 3 when ps.kind = 'thiet_bi' then 6 else 40 + floor(random() * 30) end, round(ps.price * 0.72, -3), wh
  from product_services ps where ps.id = any(regular) or ps.id = any(low);
  n := 0;
  for m in 0..11 loop
    for k in 1..7 loop
      n := n + 1;
      d := least(current_date, (date_trunc('month', current_date) - (m || ' months')::interval)::date + floor(random() * 27)::int);
      if k <= 3 then
        insert into stock_docs (code, kind, doc_date, supplier_id, reason, partner_name, invoice_no, created_by)
        values ('PN-DEMO-' || lpad(n::text, 4, '0'), 'in', d, sups[1 + floor(random() * array_length(sups, 1))::int], 'Nhập mua hàng', 'Nhân viên giao hàng',
          case when random() < 0.15 then null else 'HĐ' || (10000 + n) end, keeper)
        returning stock_docs.id into rid;
        insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id)
        select rid, ps.id, case when ps.kind = 'thiet_bi' then 1 + floor(random() * 2) else 5 + floor(random() * 20) end, round(ps.price * (0.68 + random() * 0.1)::numeric, -3), wh
        from product_services ps where ps.id = any(regular) order by random() limit 3 + floor(random() * 3)::int;
      else
        insert into stock_docs (code, kind, doc_date, customer_id, reason, partner_name, created_by)
        values ('PX-DEMO-' || lpad(n::text, 4, '0'), 'out', d, custs[1 + floor(random() * array_length(custs, 1))::int],
          (array['Xuất bán theo đơn hàng', 'Xuất bán theo đơn hàng', 'Xuất sửa chữa / bảo hành', 'Xuất sử dụng nội bộ'])[1 + floor(random() * 4)::int], 'Phòng VT-TBYT', keeper)
        returning stock_docs.id into rid;
        insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id)
        select rid, ps.id, case when ps.kind = 'thiet_bi' then 1 else 1 + floor(random() * 4) end, round(ps.price * 0.72, -3), wh
        from product_services ps where ps.id = any(regular) order by random() limit 2 + floor(random() * 3)::int;
      end if;
    end loop;
  end loop;
  update stock_docs s set total = (select coalesce(sum(amount), 0) from stock_doc_items where doc_id = s.id) where s.code like 'P_-DEMO-%';

  -- Cơ hội kinh doanh
  for i in 1..42 loop
    t := now() - (random() * 360 || ' days')::interval;
    insert into sales_opportunities (name, customer_id, owner_id, need, expected_value, expected_close, stage, created_by, created_at, updated_at)
    values ((array['Mua sắm ', 'Thay thế ', 'Hợp đồng bảo trì ', 'Sửa chữa '])[1 + i % 4] || devnames[1 + i % array_length(devnames, 1)] || ' năm ' || extract(year from t),
      custs[1 + floor(random() * array_length(custs, 1))::int], sellers[1 + i % 3], (array['mua_sam', 'mua_sam', 'bao_tri', 'sua_chua'])[1 + i % 4],
      (20 + floor(random() * 880)) * 1000000, (t + ((30 + random() * 120) || ' days')::interval)::date,
      case when t < now() - interval '150 days' then (array['thang', 'thang', 'thua'])[1 + floor(random() * 3)::int]
           else (array['moi', 'tiep_can', 'bao_gia', 'dam_phan', 'thang', 'thua'])[1 + floor(random() * 6)::int] end,
      sellers[1 + i % 3], t, t)
    returning sales_opportunities.id into rid;
    opps := opps || rid;
  end loop;

  -- Báo giá: đủ trạng thái, có dòng hàng
  sellables := array(select id from product_services where kind <> 'dich_vu' and active);
  for i in 1..36 loop
    t := now() - (random() * 360 || ' days')::interval;
    st := (array['draft', 'pending', 'approved', 'rejected', 'sent', 'sent', 'accepted', 'accepted', 'declined', 'cancelled'])[1 + floor(random() * 10)::int];
    insert into quotations (code, customer_id, opportunity_id, subject, issue_date, valid_until, status, owner_id, created_by, approved_by, approved_at, sent_at, decided_at, created_at, updated_at)
    values ('BG-DEMO-' || lpad(i::text, 4, '0'), custs[1 + floor(random() * array_length(custs, 1))::int], opps[1 + floor(random() * array_length(opps, 1))::int],
      'Báo giá ' || devnames[1 + i % array_length(devnames, 1)], t::date, t::date + 30, st, sellers[1 + i % 3], sellers[1 + i % 3],
      case when st in ('approved', 'sent', 'accepted', 'declined') then sellers[1] end,
      case when st in ('approved', 'sent', 'accepted', 'declined') then t + interval '1 day' end,
      case when st in ('sent', 'accepted', 'declined') then t + interval '2 day' end,
      case when st in ('accepted', 'declined') then t + interval '9 day' end, t, t)
    returning quotations.id into rid;
    insert into quotation_items (quotation_id, position, product_service_id, code, name, unit, quantity, unit_price, discount_pct, vat_rate)
    select rid, row_number() over (), ps.id, ps.code, ps.name, ps.unit, 1 + floor(random() * 5), ps.price, (array[0, 0, 3, 5])[1 + floor(random() * 4)::int], 8
    from product_services ps where ps.id = any(sellables) order by random() limit 1 + floor(random() * 4)::int;
    update quotations qq set subtotal = x.a, discount_total = x.dc, tax_total = x.tx, total = x.a - x.dc + x.tx
    from (select sum(amount) a, sum(discount) dc, sum(tax) tx from quotation_items where quotation_id = rid) x where qq.id = rid;
  end loop;

  -- Báo cáo đi viện + hoạt động chăm sóc
  for i in 1..64 loop
    t := now() - (random() * 340 || ' days')::interval;
    insert into sales_visits (code, customer_id, visited_at, department, met_name, met_title, purpose, summary, potential, budget, next_step, next_date, status, created_by, created_at, updated_at)
    values ('TV-DEMO-' || lpad(i::text, 4, '0'), custs[1 + floor(random() * array_length(custs, 1))::int], t,
      (array['Khoa Xét nghiệm', 'Khoa CĐHA', 'Khoa ICU', 'Phòng VT-TBYT', 'Khoa Nội', 'Ban Giám đốc'])[1 + i % 6], 'BS. Khách ' || i,
      (array['Trưởng khoa', 'Phó khoa', 'Trưởng phòng', 'Phó giám đốc'])[1 + i % 4],
      (array['gioi_thieu', 'cham_soc', 'khao_sat', 'bao_gia', 'thu_no', 'xu_ly_su_co'])[1 + floor(random() * 6)::int],
      'Gặp trao đổi nhu cầu thiết bị và tình hình sử dụng máy hiện có', (array['thap', 'trung_binh', 'cao'])[1 + floor(random() * 3)::int],
      (10 + floor(random() * 490)) * 1000000, 'Gửi báo giá và tài liệu kỹ thuật', (t + interval '7 day')::date,
      case when random() < 0.85 then 'hoan_tat' else 'nhap' end, sellers[1 + i % 3], t, t);
  end loop;
  for i in 1..80 loop
    t := now() - (random() * 300 || ' days')::interval;
    insert into sales_activities (customer_id, opportunity_id, kind, content, at, created_by, created_at)
    values (custs[1 + floor(random() * array_length(custs, 1))::int], opps[1 + floor(random() * array_length(opps, 1))::int],
      (array['goi_dien', 'gap_mat', 'email', 'ghi_chu'])[1 + floor(random() * 4)::int], 'Trao đổi tiến độ cơ hội', t, sellers[1 + i % 3], t);
  end loop;

  -- ===== TRÍ ĐỨC ONE: kế toán / công nợ =====
  sups := array(select id from suppliers);
  for i in 1..60 loop
    d := (now() - (random() * 300 || ' days')::interval)::date;
    total := (5 + floor(random() * 400)) * 1000000;
    if i % 3 = 0 then
      insert into invoices (kind, supplier_id, invoice_no, issue_date, due_date, amount, content, created_by)
      values ('tra', sups[1 + floor(random() * array_length(sups, 1))::int], lpad((1000 + i)::text, 7, '0'), d, d + 30, total, 'Nhập hàng linh kiện, vật tư', mgr)
      returning invoices.id into rid;
    else
      insert into invoices (kind, customer_id, invoice_no, issue_date, due_date, amount, content, created_by)
      values ('thu', custs[1 + floor(random() * array_length(custs, 1))::int], lpad((5000 + i)::text, 7, '0'), d, d + (array[15, 30, 45, 60])[1 + i % 4], total,
        (array['Bán thiết bị', 'Hợp đồng bảo trì', 'Sửa chữa thiết bị', 'Bán vật tư tiêu hao'])[1 + i % 4], mgr)
      returning invoices.id into rid;
    end if;
    -- Thanh toán: đủ / một phần / chưa (để có nợ quá hạn)
    q := (array[1, 1, 0.5, 0])[1 + floor(random() * 4)::int];
    if q > 0 then
      insert into cash_vouchers (code, kind, fund, voucher_date, amount, customer_id, supplier_id, invoice_id, reason, created_by)
      select (case when kind = 'thu' then 'PT-DEMO-' else 'PC-DEMO-' end) || lpad(i::text, 4, '0'), case when kind = 'thu' then 'thu' else 'chi' end,
        (array['ngan_hang', 'ngan_hang', 'tien_mat'])[1 + i % 3], least(d + (5 + floor(random() * 40))::int, current_date), round(amount * q),
        customer_id, supplier_id, id, 'Thanh toán hóa đơn ' || invoice_no, mgr
      from invoices where id = rid;
    end if;
  end loop;
  for i in 1..20 loop
    insert into cash_vouchers (code, kind, fund, voucher_date, amount, partner_name, reason, created_by)
    values ('PC-DEMO-K' || lpad(i::text, 3, '0'), 'chi', (array['tien_mat', 'ngan_hang'])[1 + i % 2], (now() - (random() * 180 || ' days')::interval)::date,
      (2 + floor(random() * 60)) * 1000000, (array['Nhân viên', 'Điện lực', 'Chủ nhà', 'Nhà xe Phương Trang'])[1 + i % 4],
      (array['Tạm ứng công tác', 'Tiền điện', 'Thuê văn phòng', 'Cước vận chuyển'])[1 + i % 4], mgr);
  end loop;
  insert into bank_lines (bank, limit_amount, rate, expiry_date, note) values
    ('Vietcombank CN Sài Gòn', 5000000000, 7.2, current_date + 200, 'Hạn mức vốn lưu động'),
    ('BIDV CN Gia Định', 3000000000, 7.8, current_date + 40, 'Sắp hết hạn, cần gia hạn');
  for i in 1..5 loop
    d := current_date - (20 + i * 25);
    insert into loans (bank_line_id, disburse_date, due_date, amount, rate, purpose, status)
    values ((select id from bank_lines order by bank offset (i % 2) limit 1), d, d + (array[90, 120, 180])[1 + i % 3], (300 + i * 150) * 1000000, 7.2 + (i % 2) * 0.6,
      'Thanh toán nhập khẩu lô ' || i, case when i = 5 then 'da_tra' else 'dang_vay' end);
  end loop;
  for i in 1..10 loop
    st := (array['pending', 'pending', 'approved', 'paid', 'rejected'])[1 + i % 5];
    insert into payment_requests (kind, request_date, pay_date, amount, beneficiary, bank_account, bank_name, content, status, approved_by, approved_at, created_by)
    values ((array['chuyen_khoan', 'giai_ngan'])[1 + i % 2], current_date - i * 3, current_date - i * 3 + 5, (20 + floor(random() * 500)) * 1000000,
      (array['Công ty Mindray VN', 'Công ty Sysmex VN', 'Công ty TNHH Vật tư Y tế Hòa Bình'])[1 + i % 3], '0071' || lpad((i * 98765)::text, 9, '0'),
      (array['Vietcombank', 'BIDV', 'Techcombank'])[1 + i % 3], 'Thanh toán đơn hàng nhập khẩu', st,
      case when st <> 'pending' then mgr end, case when st <> 'pending' then now() - (i || ' days')::interval end, mgr);
  end loop;

  -- ===== XNK: đơn nhập khẩu, kế hoạch nhập, sản phẩm mới =====
  for i in 1..12 loop
    d := current_date - i * 18;
    st := (array['nhap', 'da_dat', 'dang_ve', 'thong_quan', 'da_nhan', 'da_nhan'])[1 + i % 6];
    insert into purchase_orders (supplier_id, order_date, eta, status, currency, total, incoterm, bl_no, declaration_no, note, created_by)
    values (sups[1 + i % array_length(sups, 1)], d, d + 45, st, (array['USD', 'USD', 'EUR'])[1 + i % 3], (5000 + floor(random() * 80000)),
      (array['FOB', 'CIF', 'EXW'])[1 + i % 3], case when st in ('dang_ve', 'thong_quan', 'da_nhan') then 'BL' || (202600 + i) end,
      case when st in ('thong_quan', 'da_nhan') then '1056' || lpad((i * 7331)::text, 8, '0') end, 'Đơn nhập khẩu demo ' || i, mgr)
    returning purchase_orders.id into rid;
    insert into import_plans (product_id, quantity, unit_price, plan_month, po_id, created_by)
    select ps.id, 5 + floor(random() * 50), ps.price / 25000, to_char(d, 'YYYY-MM'), rid, mgr
    from product_services ps where ps.kind <> 'dich_vu' order by random() limit 2;
  end loop;
  insert into new_products (name, maker, origin, supplier_id, registration_no, status, note) values
    ('Máy sinh hóa tự động BS-480', 'Mindray', 'Trung Quốc', sups[1], null, 'tim_hieu', 'Đang xin catalogue'),
    ('Máy đông máu CA-600', 'Sysmex', 'Nhật Bản', sups[1 + 1 % array_length(sups, 1)], '230001234/PCBA-HCM', 'dang_ky', 'Nộp hồ sơ số lưu hành'),
    ('Máy điện giải ST-200', 'Sensa Core', 'Ấn Độ', null, '220004567/PCBB-HN', 'da_co_so', null),
    ('Máy HbA1c Lab 001', 'Tosoh', 'Nhật Bản', null, null, 'ngung', 'Giá cao, tạm dừng');

  -- ===== Giao hàng: nhà xe + phiếu gửi =====
  insert into carriers (name, phone, route, address) values
    ('Nhà xe Phương Trang', '1900 6067', 'TP.HCM – Miền Tây', 'Bến xe Miền Tây'),
    ('Nhà xe Thành Bưởi', '1900 6079', 'TP.HCM – Đà Lạt', '266 Lê Hồng Phong, Q.5'),
    ('Viettel Post', '1900 8095', 'Toàn quốc', 'Bưu cục Q.10'),
    ('Giao Hàng Nhanh', '1900 636677', 'Toàn quốc', null);
  for i in 1..30 loop
    insert into shipments (ship_date, customer_id, receiver, phone, address, carrier_id, packages, cod_amount, fee, tracking_no, status, created_by)
    select current_date - floor(random() * 90)::int, c.id, c.contact_name, c.phone, c.address, (select id from carriers order by random() limit 1),
      1 + floor(random() * 5)::int, case when i % 3 = 0 then (2 + floor(random() * 40)) * 1000000 else 0 end, (50 + floor(random() * 400)) * 1000,
      'VD' || lpad((i * 4567)::text, 9, '0'), (array['cho_gui', 'da_gui', 'da_giao', 'da_giao', 'hoan'])[1 + i % 5], keeper
    from customers c where c.id = custs[1 + i % array_length(custs, 1)];
  end loop;

  -- ===== Đề nghị kỹ thuật =====
  for i in 1..16 loop
    st := (array['pending', 'approved', 'done', 'rejected'])[1 + i % 4];
    insert into tech_requests (kind, request_date, device_id, customer_id, product_id, quantity, vendor, cost, content, status, approved_by, approved_at, created_by)
    select (array['sua_ngoai', 'xuat_lk', 'ung_lk', 'thay_the'])[1 + i % 4], current_date - i * 4, dv.id, dv.customer_id,
      (select id from product_services where kind = 'linh_kien' order by random() limit 1), 1 + i % 3,
      case when i % 4 = 0 then 'Trung tâm sửa chữa Hoàng Long' end, (1 + floor(random() * 20)) * 500000,
      (array['Gửi sửa bo nguồn', 'Xuất cảm biến thay thế', 'Ứng linh kiện đi viện', 'Đề nghị thay màn hình'])[1 + i % 4],
      st, case when st <> 'pending' then mgr end, case when st <> 'pending' then now() - (i || ' days')::interval end, techs[1 + i % 3]
    from devices dv where dv.id = devs[1 + i % array_length(devs, 1)];
  end loop;

  -- ===== Kinh doanh: kế hoạch công tác, dự án, bảng giá 4 loại =====
  for i in 1..24 loop
    insert into sales_plans (plan_date, customer_id, purpose, status, owner_id)
    values (current_date + (i - 12), custs[1 + i % array_length(custs, 1)], (array['Giới thiệu sản phẩm mới', 'Thu nợ', 'Khảo sát nhu cầu', 'Chăm sóc khách hàng'])[1 + i % 4],
      case when i < 12 then (array['da_di', 'da_di', 'huy'])[1 + i % 3] else 'ke_hoach' end, sellers[1 + i % 3]);
  end loop;
  for i in 1..10 loop
    insert into sales_projects (name, customer_id, value, stage, start_date, end_date, owner_id)
    values ('Gói thầu ' || devnames[1 + i % array_length(devnames, 1)] || ' ' || hosp[1 + i % array_length(hosp, 1)], custs[1 + i % array_length(custs, 1)],
      (500 + floor(random() * 9500)) * 1000000, (array['tiep_can', 'khao_sat', 'bao_gia', 'dau_thau', 'thang', 'thua'])[1 + i % 6],
      current_date - i * 20, current_date + (60 - i * 5), sellers[1 + i % 3]);
  end loop;
  update product_services p set price_2 = round(p.price * 0.95, -3), price_3 = round(p.price * 0.9, -3), price_4 = round(p.price * 0.85, -3),
    bonus_sales = round(p.price * 0.02, -3), bonus_tech = round(p.price * 0.01, -3) where p.kind <> 'dich_vu' and p.price > 0;
end $$;

set session_replication_role = origin;
