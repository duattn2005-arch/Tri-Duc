# Trí Đức KTV – Quản lý kỹ thuật viên sửa chữa thiết bị y tế

Ứng dụng nội bộ của **Công ty TNHH Thương mại Dịch vụ Trí Đức**: quản lý phiếu sửa chữa, thiết bị và tem QR, kiểm soát check-in/check-out của kỹ thuật viên tại hiện trường; phân hệ **Kinh doanh** quản lý khách hàng và lập/duyệt/in báo giá.

**Công nghệ:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + Supabase (Auth, Postgres, Storage). Chạy được trên máy tính và điện thoại, cài được như ứng dụng (PWA).

## Chức năng

| Trang | Nội dung |
|---|---|
| Tổng quan | KPI tính từ dữ liệu thật: phiếu đang mở, quá hạn, hoàn thành trong tháng, thời gian sửa trung bình, lượt quét hôm nay, KTV đang ở hiện trường |
| Phiếu sửa chữa | Tạo/sửa/xóa, phân công KTV, đổi trạng thái, ảnh hiện trường, chữ ký khách hàng ký trên màn hình; **In biên bản** A4 (in hoặc lưu PDF) có logo, thông tin công ty, giờ check-in/out, ảnh, chữ ký. Điền địa chỉ/ĐT/MST công ty trong `config/brand.ts` |
| Thiết bị & Mã QR | Quản lý thiết bị + khách hàng; mỗi thiết bị có token QR ngẫu nhiên, tạo lại được (tem cũ mất hiệu lực); in tem QR có logo |
| Quét QR | Quét bằng camera điện thoại, check-in/check-out kèm giờ + GPS. Khách hàng có đặt tọa độ (Thiết bị & Mã QR → Khách hàng → Sửa → "Lấy vị trí hiện tại") thì KTV phải đứng trong bán kính cho phép (mặc định 600 m), GPS sai số > 200 m bị yêu cầu quét lại |
| Phân quyền quét | Cấp quyền cho KTV theo thiết bị / khách hàng / phiếu, có thời hạn; thu hồi ngay |
| Lịch sử quét | Lọc theo ngày, KTV, thiết bị, thao tác, kết quả; xuất Excel (.xlsx) |
| Nhân viên (`/ky-thuat-vien`) | Danh sách nhân sự, khối lượng việc, trạng thái hiện trường; admin tạo tài khoản, đổi vai trò, khóa tài khoản. KTV **tự đăng ký bằng số điện thoại** ở `/dang-ky` → chờ admin bấm **Duyệt** (admin nhận thông báo). Đăng nhập bằng SĐT hoặc email. **Quên mật khẩu (miễn phí, không SMS)** ở `/quen-mat-khau`: (1) nhập SĐT + **mã khôi phục** (cấp lúc đăng ký, tạo lại ở 🔑 cạnh tên) để tự đặt lại; sai 5 lần khóa 15 phút; (2) gửi yêu cầu → admin bấm **Cấp MK tạm**. Người dùng tự đổi mật khẩu ở 🔑 |
| Lịch làm việc | Lịch tuần theo KTV; kéo thả phiếu để phân công/đổi ngày (trên điện thoại: chạm phiếu rồi chạm ô) |
| Thông báo | Báo khi được giao phiếu, khi có lượt quét bị từ chối, khi báo giá chờ duyệt / được duyệt / bị từ chối |

### Phân hệ Kinh doanh

| Trang | Nội dung |
|---|---|
| Tổng quan kinh doanh | Số báo giá, chờ duyệt, đã gửi, được chấp nhận, tổng giá trị, tỷ lệ chuyển đổi, biểu đồ theo tháng, khách hàng và hoạt động gần đây |
| Báo giá | Tạo, sửa, nhân bản, tạo phiên bản mới (mã gốc `-V2`…), gửi duyệt, duyệt/từ chối (có lý do), đánh dấu đã gửi khách, khách chấp nhận/từ chối, hủy; lọc theo trạng thái, khoảng ngày. **In / Lưu PDF** khổ A4 theo mẫu báo giá của công ty (chưa duyệt thì có chữ BẢN NHÁP). Tổng tiền, chiết khấu, VAT do database tính lại, có số tiền bằng chữ |
| Khách hàng | Mã KH tự sinh, MST, người liên hệ, địa chỉ xuất hóa đơn/giao hàng, ghi chú; **lịch sử liên hệ**; báo giá, thiết bị, phiếu sửa chữa liên quan |
| Hàng hóa & dịch vụ | Danh mục thiết bị, linh kiện, vật tư, dịch vụ: đơn vị tính, đơn giá, thuế VAT riêng từng mặt hàng (hoặc không tính thêm) |
| Cài đặt báo giá (admin) | Thông tin công ty, tài khoản ngân hàng, điều khoản mặc định (giá cả, giao hàng, thanh toán, bảo hành, hiệu lực), tiền tố mã báo giá |

**Cơ hội kinh doanh** (`/co-hoi`) và **Báo cáo kinh doanh** (`/bao-cao-kinh-doanh`) đang được bổ sung.

### Vai trò

- **Quản trị (admin):** toàn quyền, quản lý tài khoản.
- **Quản lý (manager):** quản lý phiếu, thiết bị, khách hàng, phân quyền quét, lịch.
- **Kỹ thuật viên (technician):** chỉ thấy phiếu của mình; chỉ được đổi trạng thái (Đang sửa / Chờ linh kiện / Hoàn thành), thêm ảnh, lấy chữ ký; check-in/check-out khi có quyền còn hạn.
- **Nhân viên kinh doanh (sales):** chỉ dùng trang Kinh doanh + Thông báo; thêm/sửa khách hàng; chỉ thấy báo giá, cơ hội do mình lập/phụ trách; lập báo giá **chỉ chọn hàng trong danh mục với đúng giá và thuế danh mục**; không được duyệt.
- **Trưởng bộ phận kinh doanh (sales_manager):** thấy toàn bộ báo giá của bộ phận; duyệt/từ chối báo giá (**không tự duyệt báo giá do mình lập**, chỉ admin được); sửa danh mục hàng hóa; nhập mặt hàng/giá tự do trên báo giá. Admin có mọi quyền này và sửa Cài đặt báo giá.

Báo giá đã gửi duyệt thì bị khóa nội dung; muốn sửa phải **tạo phiên bản mới**. Trạng thái chỉ đổi qua hàm `quotation_action` (ghi lịch sử duyệt, báo cho người liên quan), không bao giờ tự gửi cho khách. Mọi thay đổi khách hàng, danh mục, cơ hội, báo giá được ghi vào `audit_logs`. Kỹ thuật viên và quản lý kỹ thuật không vào được trang kinh doanh; nhân viên kinh doanh không vào được trang kỹ thuật.

**Tạo tài khoản kinh doanh:** admin vào **Nhân viên → Thêm tài khoản**, chọn vai trò *Nhân viên kinh doanh* hoặc *Trưởng bộ phận kinh doanh*.

Quyền được kiểm tra **hai lớp**: Row Level Security trong Postgres (`supabase/schema.sql`) và kiểm tra vai trò trong server action. Việc quét QR đi qua hàm `perform_scan` trong database: kiểm tra token, vai trò, GPS, quyền còn hạn và thứ tự check-in → check-out; **mọi lượt (kể cả bị từ chối) đều được ghi log**, lượt bị từ chối gửi thông báo cho admin/quản lý.

## Cài đặt

### 1. Tạo Supabase

1. Tạo project tại <https://supabase.com>.
2. Mở **SQL Editor**, chạy lần lượt:
   - `supabase/schema.sql` (bảng, RLS, hàm, bucket Storage `ticket-files`) — chạy lại nhiều lần không sao.
   - `supabase/seed.sql` (dữ liệu mẫu) — chỉ chạy **một lần**.
3. Vào **Project Settings → API** lấy `Project URL`, `anon public key` và `service_role key`.

### 2. Chạy trên máy

```bash
cp .env.example .env.local   # điền 3 khóa Supabase
npm install
npm run dev                  # http://localhost:3000
```

### 3. Tài khoản mẫu

Mật khẩu chung: **TriDuc@123**

| Email | Vai trò |
|---|---|
| admin@triduc.vn | Quản trị |
| quanly@triduc.vn | Quản lý |
| ktv1@triduc.vn | KTV – có quyền quét khách hàng BV Tâm An (TB-0001, TB-0002) |
| ktv2@triduc.vn | KTV – có quyền quét theo phiếu siêu âm (TB-0003) |
| ktv3@triduc.vn | KTV – quyền quét TB-0005 **đã hết hạn** (để thử bị từ chối) |
| truongkd@triduc.vn | Trưởng bộ phận kinh doanh |
| kinhdoanh1@triduc.vn | Nhân viên kinh doanh |
| kinhdoanh2@triduc.vn | Nhân viên kinh doanh |

Các tài khoản này chỉ có khi `seed.sql` chạy trên database **còn trống**; database đang dùng thì tạo tài khoản ở trang Nhân viên.

Đổi mật khẩu các tài khoản mẫu trước khi dùng thật (Supabase → Authentication → Users).

### 4. Triển khai lên medicallad.vn (hosting AZDIGI)

Mỗi lần push lên `main`, GitHub Actions (`.github/workflows/deploy.yml`) kiểm thử DB, build bản standalone rồi đưa lên hosting qua SSH vào `<APP_DIR>/current` và khởi động lại app.

1. cPanel → **Setup Node.js App**: Application root = `<APP_DIR>`, Startup file = `current/server.js`, thêm biến môi trường `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (và `CRON_SECRET` nếu dùng).
2. GitHub → repo → **Settings → Secrets and variables → Actions** thêm: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_URL`, `SSH_HOST`, `SSH_PORT`, `SSH_USER`, `SSH_KEY`, `APP_DIR` (và `CRON_SECRET`).
3. Bảo trì định kỳ: `.github/workflows/cron-bao-tri.yml` gọi `/api/cron/bao-tri` lúc 06:00 giờ VN.

Trong Supabase → **Authentication → URL Configuration**, đặt *Site URL* là `https://medicallad.vn`.

**Lưu ý:** mỗi lần build, GitHub Actions chạy `scripts/db-setup.mjs` để áp `supabase/schema.sql` lên database thật (và `seed.sql` nếu database trống). Vì vậy `schema.sql` phải chạy lại được trên database đã có dữ liệu: đổi tham số một hàm thì phải `drop function if exists <chữ ký cũ>` trước. Nếu không, lệnh `grant` báo "not unique", build hỏng và trang web đứng ở bản cũ.

## Sử dụng nhanh

1. **Quản lý** thêm khách hàng, thiết bị (Thiết bị & Mã QR) → tích chọn → **In tem đã chọn** → dán tem lên máy.
2. Tạo phiếu, chọn KTV → KTV nhận thông báo.
3. **Phân quyền quét** cho KTV (theo thiết bị, cả khách hàng hoặc theo phiếu) kèm thời hạn.
4. KTV đến nơi: bấm nút **Quét QR** giữa thanh dưới (hoặc dùng camera điện thoại quét tem, link mở thẳng app) → **Check-in**. Xong việc → **Check-out**. Cần cho phép trình duyệt dùng camera và vị trí.
5. KTV cập nhật trạng thái, chụp ảnh, cho khách ký trên màn hình.
6. Quản lý xem **Lịch sử quét**, xuất Excel.

**Cài như ứng dụng:** trên điện thoại mở trang bằng Chrome/Safari → *Thêm vào màn hình chính*.

## Cấu trúc

```
app/(app)/        các trang sau đăng nhập (mỗi thư mục có page.tsx + actions.ts)
app/dang-nhap/    đăng nhập
components/       khung giao diện (AppShell), bảng/thẻ, form, QR, chữ ký, upload ảnh
config/brand.ts   tên công ty, logo, màu chủ đạo
config/nav.ts     menu
lib/              Supabase client, kiểm quyền, định dạng ngày giờ, kiểu dữ liệu
supabase/         schema.sql, seed.sql, test.mjs
scripts/          db-setup.mjs (áp schema khi build/deploy), mock-supabase.mjs (Supabase giả lập)
proxy.ts          làm mới phiên đăng nhập, chuyển hướng khi chưa đăng nhập
design-ref/       mã giao diện gốc (AI Studio) để tham khảo, không build
```

Đổi tên/logo/màu: sửa `config/brand.ts` và thay `public/logo.png` (nhớ cập nhật `logoWidth`/`logoHeight`).

## Kiểm thử

```bash
npm run build     # kiểm tra kiểu + build
npm run test:db   # chạy schema + seed trên Postgres nhúng, kiểm RLS, perform_scan, báo giá
```

### Chạy local không cần Docker (Supabase giả lập)

```bash
node scripts/mock-supabase.mjs   # cổng 54321: schema + seed trong PGlite, RLS và hàm chạy thật theo người đăng nhập
# .env.local: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
npm run dev
npx playwright test               # E2E (máy tính 1440px + điện thoại 390px), cần dev server ở cổng 3000
```

Giả lập không có Storage (ảnh, chữ ký) và Realtime; dữ liệu mất khi tắt.
