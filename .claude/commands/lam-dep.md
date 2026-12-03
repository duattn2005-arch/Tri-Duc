---
description: Làm đẹp trang theo kiểu MedEQ (thẻ 1 gradient, thẻ 2 viền màu, bộ lọc) + nút Xem trước / In chuẩn A4, rồi đẩy lên
argument-hint: "[đường dẫn trang, ví dụ: /kho/ton-kho /kho/phieu — để trống = các trang danh sách chưa có thẻ số]"
---

Trang cần làm: **$ARGUMENTS** (để trống thì tìm các trang `app/(app)/**/page.tsx` dạng danh sách chưa có hàng thẻ số, liệt kê ra rồi làm lần lượt).

Chỉ đổi **giao diện + bộ lọc + xem trước/in**. Không đổi dữ liệu, server action, quyền, RLS, schema.

## 1. Đọc trước

- `CLAUDE.md` (Giao diện v3, quy tắc), `app/globals.css` (token `text-fg/muted`, `bg-surface/soft`, `border-line`, `bg-primary-soft`, `.card .btn-primary .btn-outline .input .label`).
- `components/ui.tsx`, `components/PageHeader.tsx`, `components/ListToolbar.tsx` (SearchInput + bảng lọc), `app/(app)/_dash/Client.tsx` (KpiCard, CountUp).
- `app/(app)/bao-cao-kinh-doanh/ExportExcel.tsx` (nút Excel, nhận `header` + `rows`).
- `app/(print)/layout.tsx`, `app/(print)/in/kho/[id]/page.tsx` (mẫu tờ A4, tiêu đề công ty từ `config/brand.ts`).
- Trang cần sửa: đọc hết, nắm các số đang tính và bộ lọc `searchParams` đang có.
- `AGENTS.md`: API Next.js lạ thì đọc `node_modules/next/dist/docs/` trước.

## 2. Thành phần dùng chung (chỉ tạo nếu chưa có; có rồi thì dùng lại)

### `components/StatTiles.tsx`

- **`StatTile`** (thẻ 1) — `{ label, value, note, icon: LucideIcon, tone, href? }`: `rounded-2xl bg-gradient-to-br ${tone} p-5 text-white shadow-md hover:-translate-y-0.5 hover:shadow-lg transition`, 2 vòng tròn trang trí `bg-white/10` góc phải, nhãn `text-xs font-semibold text-white/85`, số `text-3xl font-extrabold tabular-nums`, icon trong ô `h-11 w-11 rounded-xl bg-white/20 ring-1 ring-white/25`, ghi chú `text-xs text-white/90`. Có `href` thì bọc `Link`.
- **`MiniStat`** (thẻ 2) — `{ label, value, note, icon, tone, href, alert? }`: thẻ `card card-hover relative flex items-center gap-3 p-4 pl-5 overflow-hidden` có vạch màu trái `before:absolute before:inset-y-0 before:left-0 before:w-1.5 before:bg-<màu>-500`, ô icon `h-10 w-10 rounded-xl bg-<màu>-50 text-<màu>-600`, số `text-xl font-extrabold tabular-nums text-<màu>-700`, ghi chú `text-[11px] text-muted`; `alert` thì chấm đỏ nhấp nháy cạnh nhãn. `tone` ∈ `primary | emerald | amber | rose | violet | sky | slate` — viết bảng màu đầy đủ tên class (Tailwind không nhận class ghép chuỗi), có biến thể `dark:`.
- Số dùng `CountUp` có sẵn.

### `components/PrintPreview.tsx` (client) — xem trước & in chuẩn như MedEQ

Props: `{ title, subtitle?, header: string[], rows: (string|number)[][], fileName, landscape? }` — **cùng `header`/`rows` truyền cho `ExportExcel`**, không tính lại dữ liệu.

- Nút `btn-outline` "Xem trước / In" (icon `Printer`) → mở hộp thoại (gắn vào `document.body` bằng `createPortal`, `z-[100]`, nền `bg-black/50`, đóng bằng Esc / bấm nền / nút Đóng).
- Trong hộp: tiêu đề "Xem trước: {title}", nút chọn khổ **A4 Dọc / A4 Ngang** (mặc định ngang nếu > 7 cột), `iframe srcDoc` hiển thị **tờ A4 trắng trên nền xám, có bóng, tự thu nhỏ vừa khung** (`zoom = min(1, (innerWidth-24)/trang.offsetWidth)` bằng script nhỏ trong srcDoc), cao `70vh`.
- Nút cuối hộp: **Đóng**, **In** (`btn-primary`: ghi HTML vào iframe ẩn rồi `contentWindow.print()`, không mở tab mới, xóa iframe sau 1s), **Tải Word** (Blob `application/msword` có BOM `﻿`, tên file bỏ dấu, đuôi `.doc`).
- HTML tờ in: `@page { size: A4 portrait|landscape; margin: 12mm }`, font Times New Roman 12pt; đầu trang có tên công ty + địa chỉ/điện thoại/MST từ `config/brand.ts` (trường trống thì bỏ), tiêu đề in hoa đậm căn giữa, dòng phụ (kỳ, ngày lập); bảng viền 0.5pt đen, đầu cột đậm nền xám nhạt, số căn phải; cột STT tự thêm; cuối trang "Ngày … tháng … năm …" và 2 ô ký (Người lập / Thủ kho hoặc Quản lý). Mọi giá trị qua hàm escape HTML.
- **Cấm `window.print()` cả trang** để in danh sách. `PrintButton` cũ chỉ để lại cho các trang `/in/...`.

## 3. Bố cục trang đích

```
<PageHeader title subtitle actions={<><PrintPreview …/><ExportExcel …/><nút chính/></>} />
băng chào: <HeroBanner …/> (components/StatTiles.tsx — tên công ty, nhãn trang, dòng phụ, số tiền nổi bật, vòng %)
thẻ 1: <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">   4 × StatTile
thẻ 2: <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">           MiniStat (4 hoặc 8 ô)
biểu đồ: <div className="grid lg:grid-cols-3 gap-4">  Card cột (lg:col-span-2) + Card tròn — dùng lại biểu đồ recharts sẵn có (vd app/(app)/kho/Charts.tsx), không vẽ mới nếu đã có
tab xem (nếu có) + ListToolbar (ô tìm + Lọc)
chip "Đang lọc: … ×" khi có bộ lọc, dòng tổng "Hiển thị x / y"
DataTable
```

**Màu thẻ 1 theo ý nghĩa, đúng thứ tự:**

| Ý nghĩa | `tone` |
|---|---|
| Tổng số | `from-cyan-600 to-sky-500` (gần màu chính) |
| Tốt / đủ / đang chạy | `from-emerald-600 to-teal-500` |
| Cần chú ý / sắp hết / sắp hạn | `from-amber-500 to-orange-500` |
| Nguy hiểm / đã hết / quá hạn | `from-rose-600 to-pink-500` |

Ví dụ `/kho/ton-kho`: thẻ 1 = Tổng mã hàng · Còn đủ hàng · Dưới tồn tối thiểu · Đã hết; thẻ 2 = Giá trị tồn · Tổng nhập tháng · Tổng xuất tháng · Lô sắp hết hạn (nếu có dữ liệu lô). `note` đổi câu khi số = 0 ("Không có mã nào hết hàng"). Không có số thật thì bỏ ô, không bịa cho đủ.

**Bộ lọc:** mỗi thẻ có `href` về chính trang kèm tham số lọc **đang có sẵn** (vd `?duoi=1`); thiếu tham số cho thẻ đó thì thêm 1 tham số đọc trong `searchParams` (vd `?tinh_trang=het`), giữ nguyên các tham số khác. Bộ lọc cũ giữ trong `ListToolbar`; không thêm tiêu chí mà dữ liệu không có.

## 4. Quy tắc

- Màu chữ/nền/viền thường dùng token (để chế độ tối đẹp); chỉ thẻ gradient dùng màu Tailwind.
- lucide nét 1.75; chữ tiếng Việt có dấu, ngắn; điện thoại: lưới 2 cột, không cuộn ngang, nút ≥ 44px.
- Thành phần lặp lại thì sửa trong `components/`, không vá từng trang.

## 5. Kiểm tra, đẩy lên, báo cáo

1. Chụp trước/sau bằng `node scripts/shot.mjs truoc|sau <trang>` nếu đăng nhập được (như lệnh `/dep`); không được thì nói rõ.
2. `npm run lint` sạch, `npm run build` đạt.
3. Commit + push `main` (GitHub Actions tự deploy lên pm.ytetriduc.vn).
4. Báo ≤ 6 dòng tiếng Việt: trang đã làm, thẻ 1/thẻ 2 hiện gì, bấm thẻ nào lọc gì, xem trước/in đã thử chưa, mã commit.
