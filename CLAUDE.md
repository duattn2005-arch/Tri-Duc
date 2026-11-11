# TriDuc – App nội bộ quản lý KTV sửa thiết bị y tế

Nguồn duy nhất cho yêu cầu. Không đọc lại lệnh gốc dài.

## Thương hiệu
- Tên công ty: **Công ty TNHH Thương mại Dịch vụ Trí Đức** (TRÍ ĐỨC).
- Logo `public/logo.png`; tên/logo/màu đặt trong `config/brand.ts`. Hiện ở: sidebar, header mobile, trang đăng nhập, favicon, tem QR.
- Màu chính `#0E7C86`, font Be Vietnam Pro + JetBrains Mono. Giữ nguyên ngôn ngữ thiết kế Stitch/AI Studio (tham khảo `design-ref/`, `public/assets/aistudio/`). Toàn bộ chữ tiếng Việt.

## Stack
Next.js App Router + TypeScript + Tailwind v4 + Supabase (Auth, Postgres, Storage).

## Vai trò
admin, quản lý (manager), kỹ thuật viên (technician). Kiểm quyền 2 lớp: RLS trong Postgres + kiểm tra phía server.

## Chức năng (chạy thật với DB)
- Tổng quan: KPI từ dữ liệu thật.
- Phiếu sửa chữa: CRUD, phân công, đổi trạng thái, ảnh (Storage), chữ ký khách.
- Thiết bị & Mã QR: sinh token ngẫu nhiên, in tem (có logo + tên công ty).
- Quét QR bằng camera: chỉ KTV có quyền còn hạn mới check-in/check-out; ghi giờ + GPS; bị từ chối thì chặn và ghi log.
- Phân quyền quét theo thiết bị / khách hàng / phiếu, có thời hạn.
- Lịch sử quét (xuất Excel).
- Kỹ thuật viên, Lịch làm việc, Thông báo.
- Responsive desktop + mobile (mobile: bottom nav, nút Quét QR ở giữa), PWA, dữ liệu mẫu, README tiếng Việt.

## Quy tắc làm việc
- 6 phần, xong mỗi phần: chạy `npm run build`, cập nhật Tiến độ, commit + push `main` lên repo `duattn2005-arch/Tri-Duc` (code ở thư mục gốc; GitHub Actions deploy.yml tự build + đưa lên medicallad.vn trên hosting AZDIGI qua SSH; không dùng Vercel nữa), dừng chờ người dùng gõ "tiếp".
- Chỉ đọc file liên quan phần đang làm; sửa từng đoạn; không in lại code; không thêm tính năng ngoài yêu cầu.
- Báo cáo mỗi phần ≤ 5 dòng: đã làm gì, file nào, người dùng cần làm gì.

## Tiến độ
- [x] (1) Khung dự án + giao diện + logo — Next 16, `app/(app)/*` (trang placeholder: /, phieu, thiet-bi, quet, phan-quyen, lich-su-quet, ky-thuat-vien, lich, thong-bao), `app/dang-nhap`, `components/AppShell.tsx` (sidebar + header/drawer mobile + bottom nav), `BrandLogo`, `PageHeader`, `config/{brand,nav}.ts`, class dùng chung `.card .btn-primary .btn-outline .input .label` trong `app/globals.css`, favicon `app/icon.png`. Mã Vite cũ ở `design-ref/` (bị loại khỏi tsconfig).
- [x] (2) Database + RLS + đăng nhập — supabase/schema.sql (RLS, trigger, perform_scan), seed.sql, test.mjs (npm run test:db), lib/auth.ts, proxy.ts, app/dang-nhap
- [x] (3) Phiếu sửa chữa — app/(app)/phieu (+[id]), PhotoUpload, SignaturePad
- [x] (4) QR + phân quyền + log — thiet-bi (+tem), quet (Scanner, jsQR), phan-quyen, lich-su-quet (xuất Excel)
- [x] (5) Tổng quan + KTV + lịch (kéo thả) + thông báo
- [x] (6) Responsive (DataTable: bảng→thẻ), PWA (app/manifest.ts, public/sw.js), README.md
- [x] (7) Hoàn thiện Phân quyền, Quét QR, Kiểm thử tự động (RLS + Playwright E2E) — Toàn bộ 15 phân hệ đã kiểm tra và sửa lỗi; `npm run test` (test:db + test:e2e) 100% đạt; `npm run lint` và `npm run build` 0 lỗi.
- Sidebar: chỉ logo (cao 56px, padding gọn); tên đầy đủ chỉ ở đăng nhập, footer, tooltip logo.
- Việc người dùng cần làm: tạo Supabase, chạy schema.sql + seed.sql, điền 3 biến env (local + cPanel Node.js App + GitHub Secrets).
- Biên bản sửa chữa A4: app/(print)/in/phieu/[id] (in/lưu PDF); thông tin công ty (address, phone, email, website, taxCode) trong config/brand.ts, đang để trống.
- Chữ ký điện tử 3 bên (khách / KTV được giao / quản lý-admin), trigger chặn ký thay; biên bản có quốc hiệu, @page margin 0 để trình duyệt không in URL.
- KTV tự đăng ký /dang-ky bằng SĐT (lib/phone.ts: email nội bộ <sđt>@sdt.triduc.vn, tạo qua service role, không gửi mail); vai trò chỉ lấy từ raw_app_meta_data; chờ duyệt active=false không đọc được dữ liệu; admin Duyệt + đặt lại mật khẩu ở /ky-thuat-vien; tự đổi mật khẩu ở sidebar.
- Quy trình quét bắt buộc (schema.sql): ticket_checked_in(); KTV chỉ sang "Đang sửa" khi đã check-in, "Hoàn thành" cần chữ ký khách + check-out; check-in hợp lệ tự chuyển phiếu sang in_progress. test.mjs đã cập nhật, npm run test:db qua.
- Linh kiện thay thế: bảng ticket_parts (RLS), UI ở app/(app)/phieu/[id]/page.tsx, actions addPart/deletePart. Người dùng cần chạy lại schema.sql trên Supabase.
- Giao diện: nền phẳng #F3F7F9, .card trắng bo 20px bóng rất mềm, icon lucide nét 1.75 (globals.css), bảng tiêu đề chữ thường nền xám nhạt, mức độ = pill có icon; --text-xs 13px, text-sm 15px trên điện thoại; bỏ truncate toàn app (trừ tem in); lỗi Postgres → tiếng Việt trong lib/action.ts must().
- Lịch: kiểu xem ?kieu=tuan|thang|quy|nam|khoang (&ngay, &tu, &den); tuần (máy tính) = lưới giờ ngày×giờ (mặc định, thẻ dài theo giờ, vạch giờ hiện tại) hoặc ?xem=ktv lưới KTV×ngày kéo thả; tháng = lịch tháng (Calendar.tsx Month); quý/năm = tháng mini tô theo số phiếu + danh sách; tùy chọn = danh sách. Màu thẻ = statusStyle/statusDot (lib/types). Phiếu: 3 chip nhanh, trạng thái chi tiết trong Bộ lọc.
- Ngoại tuyến (chỉ xem): public/sw.js lưu HTML trang đã xem + trang chính (cache triduc-pages-v1), components/Offline.tsx (dải báo, tải trang thật khi mất mạng, nhờ SW lưu trang), xóa cache khi về /dang-nhap (RegisterSW). Quét QR/lưu thay đổi vẫn cần mạng.
- Quên mật khẩu không SMS: /quen-mat-khau; mã khôi phục hash scrypt trong account_recovery (RLS không policy, chỉ service role), lib/recovery.ts; yêu cầu → profiles.reset_requested_at + báo admin; admin Cấp MK tạm (TempPasswordButton).
- Offline-first: Dexie lib/offline/db.ts (pull.ts tải theo RLS, queue.ts hàng đợi + startAutoSync qua components/OfflineBoot), /api/sync (chống trùng sync_ops, gộp xung đột theo base), quét QR offline với quyền ký Ed25519 (/api/offline/grants, lib/offline/grants.ts, quet/offlineScan.ts) + server kiểm lại perform_scan_offline(p_at); đăng nhập offline PBKDF2 (lib/offline/auth.ts); SyncStatus + trang /dong-bo; form phiếu offline ở phieu/OfflineForms.tsx. test.mjs có "offline flow". Chữ ký/ảnh/xóa vẫn cần mạng.
- Chip/chú thích: KHÔNG vuốt ngang, không chip lẻ: điện thoại dùng lưới chia đều (chú thích Lịch 3 cột, chip Phiếu = số chip), màn rộng 1 hàng; Pill không xuống dòng.
- Tổng quan: app/(app)/_dash/{data.ts (buildDashboard: KPI + sparkline 7 ngày + so tuần trước, hiệu suất theo tuần của tháng, top KTV, dải 7 ngày lịch), View.tsx (hero gradient + ECG + minh họa isometric SVG), Client.tsx (Topbar lời chào gradient + tóm tắt, KpiCard, PerfCard, QueueCard tab lọc)}; ?thang=YYYY-MM, ?ngay=YYYY-MM-DD.
- Giao diện v2: tokens trong globals.css (kính 72% + blur, mesh + lưới chấm, --grad-brand/--grad-hero/--grad-text, dark navy, @utility bg-grad/bg-hero/text-grad/icon-tile; điện thoại bỏ blur); màu trạng thái: phân công=xanh dương, đang sửa=tím, xong=xanh lá, khẩn/quá hạn=đỏ, cao=cam (lib/types). Sidebar nhóm Vận hành/Thiết bị & QR/Hệ thống (config/nav.ts group), thu gọn được (localStorage "sidebar"), badge Phiếu/Thông báo/Chờ đồng bộ, avatar viền gradient + chấm đồng bộ (useSyncState), banner Cài ứng dụng tắt được; Ctrl K = components/CommandPalette; ThemeButton ở header; ui.tsx có Card, StatCard, Empty/EmptyState; PageHeader tự lấy icon theo nav. Test: tests/ui.spec.ts.
- Tài khoản: /ky-thuat-vien có Xem thông tin (modal), Xóa tài khoản (admin, không tự xóa; auth.admin.deleteUser), ảnh đại diện (bucket công khai avatars/<uid>/, profiles.avatar_path, components/AvatarUpload + UserAvatar; tự đổi ảnh trong menu tài khoản).
- Thông báo đẩy: bảng push_subscriptions, trigger notifications_push gọi /api/push/send qua pg_net (app_settings push_url/push_secret do db-setup.mjs ghi khi build production); khóa VAPID + secret suy ra từ SUPABASE_SERVICE_ROLE_KEY (lib/push.ts); SW xử lý push/notificationclick; nút bật/tắt components/PushToggle ở /thong-bao (iPhone cần cài PWA).
- Bảo trì định kỳ /bao-tri: bảng maintenance_plans (viện hoặc thiết bị, chu kỳ tháng, next_due, lead_days, KTV), tickets.maintenance_plan_id; hàm generate_maintenance_tickets() tạo phiếu khi tới hạn (1 phiếu mở/kế hoạch, dời kỳ sau), gọi bởi GitHub Actions cron-bao-tri.yml → /api/cron/bao-tri (06:00 VN) + khi mở trang/lưu kế hoạch; test.mjs "maintenance ok".
- Trang chi tiết thiết bị /thiet-bi/[id]: thông tin, bảo trì định kỳ, lịch sử sửa chữa.
- Sản phẩm (bảng products, tab "Sản phẩm" ở /thiet-bi?tab=san-pham: thêm/sửa/xóa, ảnh tải lên bucket products, nút Thêm thiết bị; seed 25 máy): lib/catalog.ts giữ loại máy + mẫu bảo dưỡng + hàm nhận dạng (nhận products), lib/products.ts getProducts; trước đây 25 dòng máy (sinh hóa, huyết học, nước tiểu, điện giải, HbA1c, miễn dịch, đông máu) tên + ảnh theo thietbiytegroup.com (ảnh webp trong public/devices/), mẫu bảo dưỡng theo loại (chu kỳ + checklist). devices.catalog_id (chọn trong form thiết bị; trống thì đoán theo mã máy trong tên/model). DeviceImage (components/ui) ở danh sách/chi tiết thiết bị, Bảo trì định kỳ; PlanTemplate điền sẵn kế hoạch theo loại máy.
- Giao diện v3 (Medical SaaS, theo ảnh mẫu): tokens phẳng trong globals.css (nền #F4F8FB, primary #0891B2, medical #0D9488, chữ #102A43, viền #E2E8F0, .card trắng bo 16px không blur; mặc định giao diện sáng); sidebar trắng, mục đang chọn nền primary-soft. Tổng quan viết lại: _dash/data.ts (KPI mở/quá hạn/hoàn thành tháng/thiết bị hoạt động; tình trạng thiết bị suy từ phiếu mở; 6 tháng; bảo trì sắp hạn; thiết bị cần chú ý; hoạt động KTV; lịch hôm nay), Client.tsx (Topbar, KpiCard, TrendChart, DeviceDonut, RecentTable tab/tìm/sắp xếp/phân trang), View.tsx. /phieu?tao=1 mở form tạo phiếu (Modal defaultOpen).
- [x] (P2) Kinh doanh – nền tảng: vai trò sales (Nhân viên KD) + sales_manager (Trưởng bộ phận KD) trong user_role (so sánh vai trò mới bằng ::text vì enum vừa thêm); hàm can_sell()/is_sales_lead(); customers thêm code KH-xxxx, kind, MST, email, địa chỉ HĐ/giao hàng, owner; bảng product_services, sales_opportunities, sales_activities, quotations (mã <quote.prefix>-YYMM-xxxx từ sequence, phiên bản -V2), quotation_items (cột tiền generated, làm tròn tới đồng), quotation_approval_history, audit_logs (trigger audit_row); tổng tiền do trigger tính lại, trạng thái chỉ đổi qua quotation_action(), nhân bản/phiên bản qua quotation_copy(); NVKD chỉ chọn hàng trong danh mục + giá danh mục; không tự duyệt; app_settings company.*/quote.* đọc được, admin ghi. App: lib/auth canSell/isSalesLead/requireTech (trang kỹ thuật chuyển NVKD về /kinh-doanh), proxy chặn chéo 2 phía, nav nhóm Kinh doanh + roles, bottom nav theo vai trò, đổi vai trò cập nhật app_metadata; /kinh-doanh (Tổng quan kinh doanh); "Kỹ thuật viên" đổi tên "Nhân viên". Seed: truongkd@, kinhdoanh1@, kinhdoanh2@ (TriDuc@123), 5 hàng hóa/dịch vụ. Sửa .animate-page-in fill backwards (nút .fab bị đẩy khỏi màn hình điện thoại).
- Kế hoạch tiếp: (P3) Khách hàng + Cơ hội; (P4) Báo giá (form, duyệt, lịch sử, in/PDF A4); (P5) Tổng quan + Báo cáo kinh doanh, danh mục hàng hóa & dịch vụ; (P6) nghiệm thu.
- schema.sql phải chạy lại được trên DB đã có dữ liệu (deploy.yml chạy db-setup.mjs khi build): đổi tham số hàm thì `drop function if exists <chữ ký cũ>` trước, nếu không grant báo "not unique" và build hỏng (đã xảy ra 27–30/10 với perform_scan). test.mjs có kiểm tra này.
- [x] (K1) Kho: vai trò warehouse (Thủ kho; so sánh ::text), can_stock() = admin/manager/warehouse, is_stock_keeper() = admin/warehouse; bảng suppliers (NCC-xxx), stock_docs (PN-/PX-YYMM-xxxx) + stock_doc_items, product_services thêm min_stock + supplier_id; ghi phiếu chỉ qua stock_doc_create(jsonb) → uuid (khóa dòng hàng, chặn tồn âm) / stock_doc_delete; stock_report(from,to) (đầu kỳ, nhập, xuất, cuối kỳ, giá vốn BQ, xuất 90 ngày), stock_monthly. App: lib/stock.ts (loadStock), app/(app)/kho/{page (bảng điều khiển), ton-kho (Excel, Định mức), lap-phieu (StockForm), phieu, dat-hang (theo NCC → phiếu nhập điền sẵn), nha-cung-cap}, bản in /in/kho/[id] mẫu 01-VT/02-VT; thủ kho sửa được /hang-hoa; proxy + nav nhóm "Kho" + thanh dưới riêng; DataTable cột `label` (nhãn trên thẻ điện thoại). Seed thukho@triduc.vn. Chưa làm: kiểm kê, báo cáo giao hàng (nhà xe/COD).
- [x] (P3) Phân hệ Đi viện & App Di động Native: Đi viện (Báo cáo) /di-vien ghi nhận gặp mặt, GPS, đối thủ, nhu cầu tại viện; chuyển 1-click sang cơ hội (visit_to_opportunity) và phiếu SC (visit_request_repair); bản in A4 /in/di-vien/[id]. Android APK Capacitor (vn.triduc.ktv) tự động build qua GitHub Actions (.github/workflows/android.yml) xuất tri-duc.apk; trang /cai-dat-app tải APK và hướng dẫn Safari PWA; thông báo đẩy FCM HTTP v1 (/api/push/send, /api/push/register) qua node:crypto JWT; toàn bộ test DB và E2E đạt 100%.
- Đăng nhập Google: nút ở LoginForm (signInWithOAuth, redirectTo = origin/auth/callback), app/auth/callback/route.ts (exchangeCodeForSession; tài khoản mới qua handle_new_user = technician active=false → chờ admin duyệt). Cần bật provider Google trên Supabase + Site URL/Redirect URLs medicallad.vn.
