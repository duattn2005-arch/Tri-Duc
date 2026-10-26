# Trí Đức KTV – Quản lý kỹ thuật viên sửa chữa thiết bị y tế

Ứng dụng nội bộ của **Công ty TNHH Thương mại Dịch vụ Trí Đức**: quản lý phiếu sửa chữa, thiết bị và tem QR, kiểm soát check-in/check-out của kỹ thuật viên tại hiện trường.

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
| Kỹ thuật viên | Danh sách nhân sự, khối lượng việc, trạng thái hiện trường; admin tạo tài khoản, đổi vai trò, khóa tài khoản. KTV **tự đăng ký bằng số điện thoại** ở `/dang-ky` → chờ admin bấm **Duyệt** (admin nhận thông báo). Đăng nhập bằng SĐT hoặc email. **Quên mật khẩu (miễn phí, không SMS)** ở `/quen-mat-khau`: (1) nhập SĐT + **mã khôi phục** (cấp lúc đăng ký, tạo lại ở 🔑 cạnh tên) để tự đặt lại; sai 5 lần khóa 15 phút; (2) gửi yêu cầu → admin bấm **Cấp MK tạm**. Người dùng tự đổi mật khẩu ở 🔑 |
| Lịch làm việc | Lịch tuần theo KTV; kéo thả phiếu để phân công/đổi ngày (trên điện thoại: chạm phiếu rồi chạm ô) |
| Thông báo | Báo khi được giao phiếu và khi có lượt quét bị từ chối |

### Vai trò

- **Quản trị (admin):** toàn quyền, quản lý tài khoản.
- **Quản lý (manager):** quản lý phiếu, thiết bị, khách hàng, phân quyền quét, lịch.
- **Kỹ thuật viên (technician):** chỉ thấy phiếu của mình; chỉ được đổi trạng thái (Đang sửa / Chờ linh kiện / Hoàn thành), thêm ảnh, lấy chữ ký; check-in/check-out khi có quyền còn hạn.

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

Đổi mật khẩu các tài khoản mẫu trước khi dùng thật (Supabase → Authentication → Users).

### 4. Triển khai Vercel

Repo đã có `vercel.json`. Trong Vercel → Project → **Settings → Environment Variables** thêm:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, rồi **Redeploy**. Mỗi lần push lên `main` Vercel tự triển khai.

Trong Supabase → **Authentication → URL Configuration**, đặt *Site URL* là địa chỉ Vercel.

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
proxy.ts          làm mới phiên đăng nhập, chuyển hướng khi chưa đăng nhập
design-ref/       mã giao diện gốc (AI Studio) để tham khảo, không build
```

Đổi tên/logo/màu: sửa `config/brand.ts` và thay `public/logo.png` (nhớ cập nhật `logoWidth`/`logoHeight`).

## Kiểm thử

```bash
npm run build     # kiểm tra kiểu + build
npm run test:db   # chạy schema + seed trên Postgres nhúng, kiểm RLS và perform_scan
```
