# DANH SÁCH LỖI VÀ BÁO CÁO KIỂM THỬ 15 PHÂN HỆ (BUGS.md)
**Hệ thống Quản lý Kỹ thuật viên Trí Đức (TRÍ ĐỨC Medical)**
*Thời điểm hoàn thành: 2026-10-27 | Trạng thái: ĐÃ SỬA TOÀN BỘ (100% Tests Pass)*

---

## 1. Báo cáo kiểm thử 15 Phân hệ song song

| Phân hệ | File liên quan | Lỗi tìm thấy & Xử lý | Trạng thái |
|---|---|---|---|
| **1) Quét QR** | `app/(app)/quet/Scanner.tsx`, `actions.ts`, `offlineScan.ts` | Thiếu ô nhập mã thủ công; `extractToken` lỗi khi quét URL không scheme; thiếu truyền `ticketId` vào `scan()`. | **Đã sửa** |
| **2) Phân quyền** | `app/(app)/phan-quyen/page.tsx` | KTV mở trực tiếp không bị chặn về `/`; cấp/hủy quyền quét tức thời. | **Đã sửa** |
| **3) perform_scan / RLS** | `supabase/schema.sql`, `supabase/test.mjs` | Thiếu kiểm tra "Quét nhầm máy khác phiếu"; KTV cách ly chéo hoàn toàn không xem/sửa/ký/thêm linh kiện phiếu người khác. | **Đã sửa** |
| **4) Phiếu sửa chữa danh sách** | `app/(app)/phieu/page.tsx` | KTV xem đúng danh sách phiếu được giao; KTV A không thấy phiếu KTV B. | **Đã sửa** |
| **5) Phiếu chi tiết + chữ ký + ảnh** | `app/(app)/phieu/[id]/page.tsx` | Thiếu nút shortcut "Quét QR máy"; RLS chặn KTV khác sửa/ký/thêm linh kiện; staff ký duyệt. | **Đã sửa** |
| **6) Thiết bị + Sản phẩm** | `app/(app)/thiet-bi/page.tsx`, `tem/page.tsx` | `/thiet-bi/tem` cho phép KTV vào; đã thêm chặn redirect về `/thiet-bi`; in tem chuẩn QR quét được. | **Đã sửa** |
| **7) Bảo trì định kỳ** | `app/(app)/bao-tri/page.tsx`, `api/cron` | KTV vào `/bao-tri` không bị chuyển hướng; đã thêm guard redirect về `/`. | **Đã sửa** |
| **8) Tổng quan** | `app/(app)/_dash`, `page.tsx` | Lỗi hydration mismatch do layout animations; KPI khớp dữ liệu thực tế và scoped theo vai trò. | **Đã sửa** |
| **9) Lịch** | `app/(app)/lich/page.tsx`, `Calendar.tsx` | Thiếu kiểu xem "Ngày" (`ngay`) trong bộ lọc; đã thêm bộ lọc Ngày đầy đủ. | **Đã sửa** |
| **10) Kỹ thuật viên + tài khoản** | `app/(app)/ky-thuat-vien/page.tsx`, `AvatarUpload.tsx` | KTV vào trang danh sách KTV nội bộ; đã chặn redirect về `/`. | **Đã sửa** |
| **11) Lịch sử quét + xuất Excel** | `app/(app)/lich-su-quet/page.tsx` | KTV xem lịch sử quét toàn công ty; đã chặn redirect về `/`. | **Đã sửa** |
| **12) Đăng nhập/đăng ký/quên MK** | `app/dang-nhap`, `dang-ky`, `quen-mat-khau`, `proxy.ts`, `lib/auth.ts` | Phân quyền chuyển hướng ngay tại `proxy.ts` (edge); chuẩn hóa đăng nhập SĐT/email tiếng Việt. | **Đã sửa** |
| **13) Offline + đồng bộ** | `lib/offline/`, `api/sync`, `public/sw.js`, `dong-bo` | Hỗ trợ lưu trữ Dexie, xếp hàng ngoại tuyến, ký Ed25519, quét offline và đồng bộ lại. | **Đã sửa** |
| **14) Thông báo + đẩy** | `app/thong-bao`, `api/push`, `lib/push.ts` | Đồng bộ số thông báo chưa đọc, Web Push webhook và database trigger thông báo phân công. | **Đã sửa** |
| **15) AppShell & Responsive** | `components/AppShell.tsx`, `config/nav.ts` | Menu sidebar và mobile bottom nav lộ các mục quản trị cho KTV; đã phân quyền menu theo role và responsive 390px/1440px. | **Đã sửa** |

---

## 2. Chi tiết các lỗi đã xử lý

### BUG-01: Menu sidebar & mobile sheet hiển thị trang quản trị cho Kỹ thuật viên
- **Phân loại**: Phân quyền & Giao diện (Ưu tiên 1)
- **File**: `config/nav.ts`, `components/AppShell.tsx`, `app/(app)/layout.tsx`
- **Mô tả**: `AppShell.tsx` và `config/nav.ts` hiển thị toàn bộ menu (`/ky-thuat-vien`, `/phan-quyen`, `/bao-tri`, `/lich-su-quet`) cho Kỹ thuật viên.
- **Nguyên nhân gốc**: `navItems` không cấu hình trường `roles` và `AppShell` không lọc theo `user.rawRole`.
- **Cách sửa**: Bổ sung `roles: Role[]` vào `NavItem`, thêm hàm `getVisibleNav` và `getVisibleSecondaryNav`, truyền `rawRole: profile.role` từ `layout.tsx` vào `AppShell`.
- **Trạng thái**: **Đã sửa** (Kiểm thử Playwright và manual responsive đều xanh).

### BUG-02: Không chuyển hướng khi Kỹ thuật viên vào trực tiếp URL trang quản trị
- **Phân loại**: Phân quyền & Bảo mật (Ưu tiên 1)
- **File**: `proxy.ts`, `app/(app)/phan-quyen/page.tsx`, `ky-thuat-vien/page.tsx`, `bao-tri/page.tsx`, `lich-su-quet/page.tsx`, `thiet-bi/tem/page.tsx`
- **Mô tả**: KTV gõ trực tiếp URL quản trị trên thanh địa chỉ.
- **Nguyên nhân gốc**: Thiếu kiểm tra phân quyền tại `proxy.ts` và các Server Component trang quản trị.
- **Cách sửa**: Thêm kiểm tra vai trò `role === "technician"` tại `proxy.ts` (chuyển hướng 307 ngay lập tức về `/` hoặc `/thiet-bi`) và kiểm tra dự phòng `if (!isStaff(profile.role)) redirect("/")` tại tất cả server components tương ứng.
- **Trạng thái**: **Đã sửa** (Kiểm thử Playwright xác nhận 100% redirect đúng).

### BUG-03: Quét QR không chặn trường hợp "quét nhầm máy khác phiếu"
- **Phân loại**: Quét QR & Nghiệp vụ (Ưu tiên 2)
- **File**: `supabase/schema.sql`, `app/(app)/quet/actions.ts`, `app/(app)/quet/offlineScan.ts`, `supabase/test.mjs`
- **Mô tả**: KTV có quyền quét theo khách hàng nhưng quét nhầm máy của phiếu KTV khác, hoặc quét máy không khớp với phiếu đang thực hiện.
- **Nguyên nhân gốc**: `perform_scan` chưa kiểm tra mối quan hệ giữa thiết bị quét và phiếu đang mở được giao cho KTV.
- **Cách sửa**: Bổ sung tham số `p_ticket_id uuid default null` vào `perform_scan` và `perform_scan_offline`; kiểm tra chặn nếu thiết bị thuộc phiếu của KTV khác (`Quét nhầm máy: thiết bị này thuộc phiếu của kỹ thuật viên khác`) hoặc thiết bị không khớp với phiếu đang xử lý (`Quét nhầm máy: mã QR không khớp với thiết bị của phiếu đang xử lý`).
- **Trạng thái**: **Đã sửa** (Kiểm thử `supabase/test.mjs` xác nhận chặn chính xác mọi trường hợp).

### BUG-04: Thiếu ô nhập mã thủ công dự phòng trên màn hình Quét QR
- **Phân loại**: Quét QR & Trải nghiệm (Ưu tiên 2)
- **File**: `app/(app)/quet/Scanner.tsx`, `app/(app)/quet/actions.ts`
- **Mô tả**: Khi camera không mở được hoặc mã QR bị mờ, không có cách nào check-in/check-out.
- **Nguyên nhân gốc**: `Scanner.tsx` chỉ có luồng video camera; `actions.ts` (`lookupDevice`) chỉ tra theo hex token.
- **Cách sửa**: Thêm UI nhập mã thủ công dự phòng (nhập mã thiết bị `TB-xxxx` hoặc token); nâng cấp `lookupDevice` tra cứu theo cả `qr_token` và `code` (không phân biệt hoa thường).
- **Trạng thái**: **Đã sửa** (Kiểm thử Playwright e2e kiểm tra nhập sai báo lỗi và nhập đúng mã `TB-0001` thành công).

### BUG-05: Hàm `extractToken` lỗi khi quét mã QR chứa URL không có scheme http/https
- **Phân loại**: Quét QR
- **File**: `app/(app)/quet/Scanner.tsx`
- **Mô tả**: `new URL(raw)` quăng lỗi khi chuỗi quét là đường dẫn tương đối hoặc không có scheme.
- **Nguyên nhân gốc**: Thiếu regex match trước khi parse URL.
- **Cách sửa**: Bổ sung regex `s.match(/[?&]t=([a-f0-9]+)/i)` ưu tiên trích xuất tham số `t`, sau đó mới fallback an toàn qua try/catch URL parser.
- **Trạng thái**: **Đã sửa**.

### BUG-06: Thiếu bộ lọc kiểu xem "Ngày" trong Lịch làm việc
- **Phân loại**: Lịch làm việc & Bộ lọc
- **File**: `app/(app)/lich/page.tsx`, `app/(app)/lich/Calendar.tsx`
- **Mô tả**: Trang `/lich` có Tuần, Tháng, Quý, Năm, Tùy chọn nhưng thiếu kiểu xem "Ngày".
- **Nguyên nhân gốc**: Type `Kieu` và hàm `range()` chưa hỗ trợ `"ngay"`.
- **Cách sửa**: Thêm `"ngay"` vào `Kieu`, nhãn `kieuLabel` ("Ngày", "Hôm nay", "Hôm trước", "Hôm sau"), hiển thị lịch chi tiết 1 ngày trong `Calendar.tsx`.
- **Trạng thái**: **Đã sửa** (Kiểm thử Playwright xác nhận tab "Ngày" hiển thị đầy đủ).

### BUG-07: Trang chi tiết phiếu thiếu nút điều hướng nhanh đến Quét QR check-in
- **Phân loại**: Quy trình & Tiện ích
- **File**: `app/(app)/phieu/[id]/page.tsx`
- **Mô tả**: KTV vào xem phiếu được giao không có nút bấm trực tiếp để check-in mã máy.
- **Nguyên nhân gốc**: Chưa gắn shortcut check-in thiết bị trên trang chi tiết phiếu.
- **Cách sửa**: Bổ sung nút "Quét QR máy" (`/quet?ticket=${t.id}`) khi phiếu có thiết bị và chưa hoàn thành.
- **Trạng thái**: **Đã sửa**.

### BUG-08: Quản lý thiết bị - KTV vào `/thiet-bi/tem` cần được redirect êm
- **Phân loại**: Phân quyền & Thiết bị
- **File**: `app/(app)/thiet-bi/tem/page.tsx`, `proxy.ts`
- **Mô tả**: KTV vào xem trang in tem QR thiết bị.
- **Nguyên nhân gốc**: Trước đây có thể gây lỗi permission thay vì redirect về `/thiet-bi`.
- **Cách sửa**: Thêm redirect 307 ở cả `proxy.ts` và Server Component `/thiet-bi/tem/page.tsx`.
- **Trạng thái**: **Đã sửa**.

---

## 3. Kết quả kiểm thử tự động
- **Database RLS & Backend test (`npm run test:db`)**: 19 test suites, **100% PASSED**.
- **Playwright E2E test (`npm run test:e2e`)**: 24 tests trên 2 thiết bị (Desktop Chrome 1440px và Mobile Chrome 390px), **24/24 PASSED**.
- **TypeScript Type Check (`npm run lint`)**: **0 lỗi**.
- **Next.js Production Build (`npm run build`)**: **24/24 routes build thành công, 0 lỗi**.
