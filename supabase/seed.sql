-- Dữ liệu mẫu. Chạy SAU schema.sql. Mật khẩu mọi tài khoản: TriDuc@123
do $$
declare
  u record;
begin
  for u in select * from (values
    ('00000000-0000-0000-0000-0000000000a1'::uuid, 'admin@triduc.vn',  'Trần Quản Trị',   'admin'),
    ('00000000-0000-0000-0000-0000000000b1'::uuid, 'quanly@triduc.vn', 'Nguyễn Văn Quản', 'manager'),
    ('00000000-0000-0000-0000-0000000000c1'::uuid, 'ktv1@triduc.vn',   'Lê Minh Tuấn',    'technician'),
    ('00000000-0000-0000-0000-0000000000c2'::uuid, 'ktv2@triduc.vn',   'Phạm Thu Hà',     'technician'),
    ('00000000-0000-0000-0000-0000000000c3'::uuid, 'ktv3@triduc.vn',   'Đỗ Quốc Bảo',     'technician'),
    ('00000000-0000-0000-0000-0000000000e1'::uuid, 'truongkd@triduc.vn', 'Hoàng Thị Lan',  'sales_manager'),
    ('00000000-0000-0000-0000-0000000000e2'::uuid, 'kinhdoanh1@triduc.vn', 'Vũ Minh Khoa', 'sales'),
    ('00000000-0000-0000-0000-0000000000e3'::uuid, 'kinhdoanh2@triduc.vn', 'Ngô Bảo Ngọc', 'sales'),
    ('00000000-0000-0000-0000-0000000000f1'::uuid, 'thukho@triduc.vn', 'Trịnh Văn Kho', 'warehouse'),
    ('00000000-0000-0000-0000-0000000000f2'::uuid, 'ketoan@triduc.vn', 'Lý Thị Toán', 'accountant'),
    ('00000000-0000-0000-0000-0000000000f3'::uuid, 'xnk@triduc.vn', 'Mai Văn Khẩu', 'import_export')
  ) as t(id, email, full_name, role)
  loop
    if not exists (select 1 from auth.users where id = u.id) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change, email_change_token_new)
      values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
        crypt('TriDuc@123', gen_salt('bf')), now(),
        json_build_object('provider', 'email', 'providers', json_build_array('email'), 'role', u.role),
        json_build_object('full_name', u.full_name, 'role', u.role), now(), now(), '', '', '', '');
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), u.id, u.id::text,
        json_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now());
    end if;
  end loop;
end $$;

update profiles set phone = v.phone from (values
  ('00000000-0000-0000-0000-0000000000c1'::uuid, '0903 111 222'),
  ('00000000-0000-0000-0000-0000000000c2'::uuid, '0903 333 444'),
  ('00000000-0000-0000-0000-0000000000c3'::uuid, '0903 555 666'),
  ('00000000-0000-0000-0000-0000000000b1'::uuid, '0903 777 888')
) v(id, phone) where profiles.id = v.id;

insert into customers (id, name, address, contact_name, phone) values
  ('10000000-0000-0000-0000-000000000001', 'Bệnh viện Đa khoa Tâm An', '12 Nguyễn Trãi, Q.5, TP.HCM', 'BS. Hoàng Lan', '028 3812 3456'),
  ('10000000-0000-0000-0000-000000000002', 'Phòng khám Đa khoa Minh Đức', '45 Lê Lợi, Q.1, TP.HCM', 'Chị Mai', '028 3822 7788'),
  ('10000000-0000-0000-0000-000000000003', 'Bệnh viện Quận Bình Thạnh', '112 Đinh Tiên Hoàng, Bình Thạnh', 'Anh Khoa', '028 3841 0000')
on conflict (id) do nothing;

insert into devices (id, code, name, model, serial, customer_id, location) values
  ('20000000-0000-0000-0000-000000000001', 'TB-0001', 'Máy thở Servo-u', 'Servo-u', 'SVU-882103', '10000000-0000-0000-0000-000000000001', 'Khoa ICU, giường 03'),
  ('20000000-0000-0000-0000-000000000002', 'TB-0002', 'Monitor theo dõi bệnh nhân', 'IntelliVue MX450', 'MX4-551920', '10000000-0000-0000-0000-000000000001', 'Khoa Cấp cứu'),
  ('20000000-0000-0000-0000-000000000003', 'TB-0003', 'Máy siêu âm', 'LOGIQ P9', 'LP9-330181', '10000000-0000-0000-0000-000000000002', 'Phòng siêu âm 1'),
  ('20000000-0000-0000-0000-000000000004', 'TB-0004', 'Máy xét nghiệm sinh hóa', 'AU480', 'AU4-771002', '10000000-0000-0000-0000-000000000002', 'Phòng xét nghiệm'),
  ('20000000-0000-0000-0000-000000000005', 'TB-0005', 'Máy X-quang di động', 'Mobilett Mira Max', 'MMM-120457', '10000000-0000-0000-0000-000000000003', 'Khoa Chẩn đoán hình ảnh'),
  ('20000000-0000-0000-0000-000000000006', 'TB-0006', 'Bơm tiêm điện', 'Perfusor Space', 'PFS-908812', '10000000-0000-0000-0000-000000000003', 'Khoa Nội')
on conflict (id) do nothing;

insert into tickets (id, title, description, device_id, customer_id, technician_id, status, priority, scheduled_start, scheduled_end, created_by) values
  ('30000000-0000-0000-0000-000000000001', 'Máy thở báo lỗi cảm biến lưu lượng', 'Báo động Flow sensor liên tục', '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'in_progress', 'urgent', date_trunc('day', now()) + interval '8 hour', date_trunc('day', now()) + interval '11 hour', '00000000-0000-0000-0000-0000000000b1'),
  ('30000000-0000-0000-0000-000000000002', 'Bảo trì định kỳ monitor', 'Kiểm tra SpO2, NIBP, ECG', '20000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'assigned', 'normal', date_trunc('day', now()) + interval '1 day 9 hour', date_trunc('day', now()) + interval '1 day 11 hour', '00000000-0000-0000-0000-0000000000b1'),
  ('30000000-0000-0000-0000-000000000003', 'Đầu dò siêu âm bị nhiễu ảnh', null, '20000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c2', 'waiting_parts', 'high', date_trunc('day', now()) + interval '2 day 14 hour', date_trunc('day', now()) + interval '2 day 16 hour', '00000000-0000-0000-0000-0000000000b1'),
  ('30000000-0000-0000-0000-000000000004', 'Hiệu chuẩn máy sinh hóa', null, '20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c2', 'done', 'normal', date_trunc('day', now()) - interval '2 day' + interval '9 hour', date_trunc('day', now()) - interval '2 day' + interval '12 hour', '00000000-0000-0000-0000-0000000000b1'),
  ('30000000-0000-0000-0000-000000000005', 'X-quang không phát tia', 'Lỗi E-213', '20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c3', 'assigned', 'high', date_trunc('day', now()) + interval '13 hour', date_trunc('day', now()) + interval '16 hour', '00000000-0000-0000-0000-0000000000a1'),
  ('30000000-0000-0000-0000-000000000006', 'Bơm tiêm điện báo tắc nghẽn', null, '20000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000003', null, 'new', 'normal', null, null, '00000000-0000-0000-0000-0000000000b1')
on conflict (id) do nothing;
update tickets set completed_at = scheduled_end where id = '30000000-0000-0000-0000-000000000004';

insert into scan_permissions (technician_id, scope, device_id, customer_id, ticket_id, valid_from, valid_to, note, created_by) values
  ('00000000-0000-0000-0000-0000000000c1', 'customer', null, '10000000-0000-0000-0000-000000000001', null, now() - interval '1 day', now() + interval '30 day', 'Hợp đồng bảo trì Tâm An', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000c2', 'ticket', null, null, '30000000-0000-0000-0000-000000000003', now() - interval '1 day', now() + interval '7 day', null, '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000c3', 'device', '20000000-0000-0000-0000-000000000005', null, null, now() - interval '10 day', now() - interval '1 day', 'Đã hết hạn', '00000000-0000-0000-0000-0000000000b1');

insert into scan_logs (technician_id, device_id, ticket_id, action, allowed, reason, lat, lng, accuracy, created_at) values
  ('00000000-0000-0000-0000-0000000000c1', '20000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'check_in', true, null, 10.7553, 106.6669, 12, date_trunc('day', now()) + interval '8 hour 5 minute'),
  ('00000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000004', 'check_in', true, null, 10.7731, 106.7005, 9, date_trunc('day', now()) - interval '2 day' + interval '9 hour'),
  ('00000000-0000-0000-0000-0000000000c2', '20000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000004', 'check_out', true, null, 10.7731, 106.7005, 8, date_trunc('day', now()) - interval '2 day' + interval '11 hour 40 minute'),
  ('00000000-0000-0000-0000-0000000000c3', '20000000-0000-0000-0000-000000000005', '30000000-0000-0000-0000-000000000005', 'check_in', false, 'Không có quyền quét còn hạn cho thiết bị này', 10.8105, 106.7091, 15, now() - interval '3 hour');

insert into notifications (user_id, title, body, link) values
  ('00000000-0000-0000-0000-0000000000a1', 'Lượt quét bị từ chối', 'Đỗ Quốc Bảo – Máy X-quang di động: Không có quyền quét còn hạn cho thiết bị này', '/lich-su-quet?ket_qua=tu_choi'),
  ('00000000-0000-0000-0000-0000000000b1', 'Lượt quét bị từ chối', 'Đỗ Quốc Bảo – Máy X-quang di động: Không có quyền quét còn hạn cho thiết bị này', '/lich-su-quet?ket_qua=tu_choi');

-- Danh mục hàng hóa & dịch vụ mẫu (giá tham khảo, admin/trưởng bộ phận KD sửa trong app)
insert into product_services (id, code, name, kind, unit, description, price, vat_rate) values
  ('50000000-0000-0000-0000-000000000001', 'DV-SC', 'Công sửa chữa thiết bị', 'dich_vu', 'Lần', 'Kiểm tra, chẩn đoán, sửa chữa tại chỗ', 1500000, 8),
  ('50000000-0000-0000-0000-000000000002', 'DV-BT', 'Bảo trì định kỳ máy xét nghiệm', 'dich_vu', 'Lần', 'Vệ sinh, hiệu chỉnh, kiểm tra an toàn theo checklist hãng', 2500000, 8),
  ('50000000-0000-0000-0000-000000000003', 'LK-LAMP', 'Đèn Halogen 12V 20W', 'linh_kien', 'Cái', 'Dùng cho máy sinh hóa', 850000, 10),
  ('50000000-0000-0000-0000-000000000004', 'VT-CUV', 'Cuvette phản ứng', 'vat_tu', 'Hộp', 'Hộp 1.000 cái', 1200000, 5),
  ('50000000-0000-0000-0000-000000000005', 'TB-H100', 'Máy xét nghiệm nước tiểu DIRUI H-100', 'thiet_bi', 'Bộ', '60/120 que/giờ, in kết quả ngay', 45000000, null)
on conflict (id) do nothing;


-- Báo cáo đi viện mẫu
insert into sales_visits (id, code, customer_id, department, met_name, met_title, met_phone, purpose, summary, equipment_notes, competitor, budget, decision_time, potential, next_step, next_date, status, created_by) values
  ('60000000-0000-0000-0000-000000000001', 'TV-2610-0001', '10000000-0000-0000-0000-000000000001', 'Khoa Xét nghiệm', 'BS. Nguyễn Văn An', 'Trưởng khoa', '0912 345 678', 'cham_soc', 'Thăm khoa Xét nghiệm, máy sinh hóa hoạt động tốt, khoa có nhu cầu mua thêm máy xét nghiệm nước tiểu và thay bóng đèn sinh hóa', 'Máy sinh hóa CS-600B đang chạy ổn định, bóng đèn sắp hết tuổi thọ', 'Mindray đang chào dòng UA-66', 50000000, 'Tháng 11/2026', 'cao', 'Lập báo giá máy nước tiểu và linh kiện gửi bác sĩ An', current_date + interval '3 day', 'hoan_tat', '00000000-0000-0000-0000-0000000000e2'),
  ('60000000-0000-0000-0000-000000000002', 'TV-2610-0002', '10000000-0000-0000-0000-000000000002', 'Khoa CĐHA', 'BS. Trần Thị Mai', 'Phó giám đốc', '0983 111 222', 'khao_sat', 'Khảo sát nhu cầu nâng cấp máy siêu âm 4D và gói bảo trì định kỳ', 'Máy siêu âm Sonoscape đang dùng tốt nhưng thiếu đầu dò tim', 'GE Healthcare', 200000000, 'Quý 1/2027', 'trung_binh', 'Gửi tài liệu kỹ thuật đầu dò tim và bảng giá bảo trì', current_date + interval '7 day', 'nhap', '00000000-0000-0000-0000-0000000000e3')
on conflict (id) do nothing;
select setval('sales_visit_seq', 10);

insert into sales_visit_needs (id, visit_id, kind, product_service_id, description, quantity, priority) values
  ('70000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'mua_moi', '50000000-0000-0000-0000-000000000005', 'Máy xét nghiệm nước tiểu DIRUI H-100 cho phòng khám vệ tinh', 1, 'cao'),
  ('70000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 'thay_the', '50000000-0000-0000-0000-000000000003', 'Đèn Halogen 12V 20W dự phòng cho máy sinh hóa', 2, 'trung_binh'),
  ('70000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000002', 'bao_tri', '50000000-0000-0000-0000-000000000002', 'Gói bảo trì định kỳ năm cho toàn bộ máy siêu âm', 1, 'trung_binh')
on conflict (id) do nothing;

-- Kho mẫu: nhà cung cấp, định mức tồn, vài phiếu nhập/xuất
insert into suppliers (id, code, name, contact_name, phone, address) values
  ('80000000-0000-0000-0000-000000000001', 'NCC-001', 'Công ty TNHH Thiết bị Y tế Phương Nam', 'Nguyễn Thanh Bình', '028 3999 1111', '45 Lý Thường Kiệt, Q.10, TP.HCM'),
  ('80000000-0000-0000-0000-000000000002', 'NCC-002', 'Công ty CP Vật tư Xét nghiệm Sài Gòn', 'Lê Minh Khang', '028 3888 2222', '120 Cộng Hòa, Q. Tân Bình, TP.HCM')
on conflict (id) do nothing;
select setval('supplier_seq', 2);
insert into product_services (id, code, name, kind, unit, description, price, vat_rate, min_stock, supplier_id) values
  ('50000000-0000-0000-0000-000000000006', 'LK-PUMP', 'Bơm nhu động máy sinh hóa', 'linh_kien', 'Cái', null, 3200000, 10, 2, '80000000-0000-0000-0000-000000000001'),
  ('50000000-0000-0000-0000-000000000007', 'VT-HC', 'Dung dịch rửa Hypoclean', 'vat_tu', 'Chai', 'Chai 500 ml', 450000, 5, 10, '80000000-0000-0000-0000-000000000002'),
  ('50000000-0000-0000-0000-000000000008', 'VT-GIAY', 'Giấy in nhiệt 57 mm', 'vat_tu', 'Cuộn', null, 25000, 8, 50, '80000000-0000-0000-0000-000000000002')
on conflict (id) do nothing;
update product_services set min_stock = 5, supplier_id = '80000000-0000-0000-0000-000000000001' where id = '50000000-0000-0000-0000-000000000003';
update product_services set min_stock = 10, supplier_id = '80000000-0000-0000-0000-000000000002' where id = '50000000-0000-0000-0000-000000000004';
update product_services set min_stock = 1, supplier_id = '80000000-0000-0000-0000-000000000001' where id = '50000000-0000-0000-0000-000000000005';
insert into stock_docs (id, code, kind, doc_date, supplier_id, customer_id, reason, partner_name, created_by) values
  ('90000000-0000-0000-0000-000000000001', 'PN-0000-0001', 'in', current_date - 40, '80000000-0000-0000-0000-000000000001', null, 'Nhập mua hàng', 'Nguyễn Thanh Bình', '00000000-0000-0000-0000-0000000000f1'),
  ('90000000-0000-0000-0000-000000000002', 'PN-0000-0002', 'in', current_date - 20, '80000000-0000-0000-0000-000000000002', null, 'Nhập mua hàng', 'Lê Minh Khang', '00000000-0000-0000-0000-0000000000f1'),
  ('90000000-0000-0000-0000-000000000003', 'PX-0000-0001', 'out', current_date - 5, null, '10000000-0000-0000-0000-000000000001', 'Xuất sửa chữa / bảo hành', 'BS. Hoàng Lan', '00000000-0000-0000-0000-0000000000f1')
on conflict (id) do nothing;
insert into stock_doc_items (doc_id, item_id, quantity, unit_price)
select v.doc::uuid, v.item::uuid, v.q, v.price from (values
  ('90000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000003', 8, 700000),
  ('90000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000006', 3, 2800000),
  ('90000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000005', 2, 38000000),
  ('90000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000004', 12, 1000000),
  ('90000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000007', 20, 380000),
  ('90000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000008', 60, 20000),
  ('90000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 4, 700000),
  ('90000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000007', 14, 380000),
  ('90000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000008', 15, 20000)
) v(doc, item, q, price)
where not exists (select 1 from stock_doc_items where doc_id = v.doc::uuid);
update stock_docs d set total = (select coalesce(sum(amount), 0) from stock_doc_items where doc_id = d.id) where id::text like '90000000-%';

-- K2.1: hóa chất theo lô + hạn dùng (1 lô sắp hết hạn, 1 lô đã hết hạn), máy theo serial; kho mặc định từng mặt hàng
update product_services set warehouse_id = 'a0000000-0000-0000-0000-000000000002' where id = '50000000-0000-0000-0000-000000000005' and warehouse_id is null;
insert into product_services (id, code, name, kind, unit, description, price, vat_rate, min_stock, supplier_id, track_lot, track_serial, warehouse_id) values
  ('50000000-0000-0000-0000-000000000009', 'HC-GLU', 'Thuốc thử Glucose (GOD-PAP)', 'vat_tu', 'Hộp', 'Hộp 4 x 50 ml', 650000, 5, 6, '80000000-0000-0000-0000-000000000002', true, false, 'a0000000-0000-0000-0000-000000000003'),
  ('50000000-0000-0000-0000-000000000010', 'HH-DIL', 'Dung dịch pha loãng huyết học', 'vat_tu', 'Can', 'Can 20 lít', 1100000, 5, 3, '80000000-0000-0000-0000-000000000002', true, false, 'a0000000-0000-0000-0000-000000000004'),
  ('50000000-0000-0000-0000-000000000011', 'TB-BA88', 'Máy sinh hóa bán tự động BA-88 (mẫu)', 'thiet_bi', 'Máy', null, 52000000, null, 0, '80000000-0000-0000-0000-000000000001', false, true, 'a0000000-0000-0000-0000-000000000002')
on conflict (id) do nothing;
insert into stock_docs (id, code, kind, doc_date, supplier_id, reason, partner_name, created_by) values
  ('90000000-0000-0000-0000-000000000004', 'PN-0000-0003', 'in', current_date - 30, '80000000-0000-0000-0000-000000000002', 'Nhập mua hàng', 'Lê Minh Khang', '00000000-0000-0000-0000-0000000000f1')
on conflict (id) do nothing;
insert into stock_doc_items (doc_id, item_id, quantity, unit_price, warehouse_id, lot_no, expiry_date, serial)
select '90000000-0000-0000-0000-000000000004'::uuid, v.item::uuid, v.q, v.price, v.wh::uuid, v.lot, v.exp, v.sn from (values
  ('50000000-0000-0000-0000-000000000009', 4, 520000, 'a0000000-0000-0000-0000-000000000003', 'GLU2401', current_date + 45, ''),
  ('50000000-0000-0000-0000-000000000009', 10, 520000, 'a0000000-0000-0000-0000-000000000003', 'GLU2409', current_date + 400, ''),
  ('50000000-0000-0000-0000-000000000009', 2, 520000, 'a0000000-0000-0000-0000-000000000003', 'GLU2312', current_date - 10, ''),
  ('50000000-0000-0000-0000-000000000010', 5, 900000, 'a0000000-0000-0000-0000-000000000004', 'DIL2405', current_date + 150, ''),
  ('50000000-0000-0000-0000-000000000011', 1, 47000000, 'a0000000-0000-0000-0000-000000000002', '', null::date, 'BA88-0001'),
  ('50000000-0000-0000-0000-000000000011', 1, 47000000, 'a0000000-0000-0000-0000-000000000002', '', null::date, 'BA88-0002')
) v(item, q, price, wh, lot, exp, sn)
where not exists (select 1 from stock_doc_items where doc_id = '90000000-0000-0000-0000-000000000004');
update stock_docs d set total = (select coalesce(sum(amount), 0) from stock_doc_items where doc_id = d.id) where id = '90000000-0000-0000-0000-000000000004';
