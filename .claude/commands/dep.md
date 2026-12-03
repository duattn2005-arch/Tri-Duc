---
description: Làm giao diện đẹp hơn (theo hệ thống giao diện v3 của Trí Đức), soát bằng ảnh chụp máy tính + điện thoại rồi đẩy lên
argument-hint: "[trang cần làm đẹp, ví dụ: /phieu /lich, hoặc để trống = các trang chính]"
---

Làm đẹp giao diện cho: **$ARGUMENTS** (để trống thì làm lần lượt các trang trong menu, ưu tiên trang dùng nhiều: `/`, `/phieu`, `/lich`, `/thiet-bi`, `/quet`, `/kinh-doanh`, `/bao-gia`).

Chỉ sửa **giao diện** (bố cục, khoảng cách, màu, chữ, thẻ, bảng, biểu đồ, hiệu ứng). Không đổi dữ liệu, server action, quyền, RLS, schema; không thêm tính năng.

## 1. Đọc hệ thống giao diện trước

- `CLAUDE.md`: các mục "Giao diện v2", "Giao diện v3 (Medical SaaS)", "Chip/chú thích", quy tắc làm việc.
- `app/globals.css`: token màu (`--c-primary #0891B2`, `--c-medical`, `--c-bg #F4F8FB`, `--c-fg #102A43`, `--c-muted`, `--c-line`…, bản tối trong `.dark`), class dùng chung `.card .card-hover .btn-primary .btn-outline .btn-danger .input .label .fab .glass .hero-soft .skeleton`, utility `bg-grad bg-hero text-grad icon-tile`, hiệu ứng `animate-page-in .stagger`.
- `components/ui.tsx` (Card, StatCard, DataTable, Pill, StatusBadge, PriorityBadge, Empty, UserAvatar, DeviceImage), `components/PageHeader.tsx`, `components/forms.tsx` (Modal, ActionForm, Field), `components/Motion.tsx`, `lib/types` (màu trạng thái).
- Trang mẫu đẹp nhất hiện có: Tổng quan `app/(app)/_dash/*` (KpiCard, TrendChart, DeviceDonut, RecentTable).
- `AGENTS.md`: dùng API Next.js lạ thì đọc tài liệu trong `node_modules/next/dist/docs/` trước.

## 2. Chụp ảnh hiện trạng

Chạy `npm run dev` (chạy nền) rồi `node scripts/shot.mjs truoc <các trang>`, mở các ảnh trong `test-results/shots/` để xem bằng mắt cả bản máy tính và điện thoại. Script báo "Đăng nhập không được" (DB thật không có tài khoản mẫu) thì hỏi người dùng một tài khoản quản trị để chạy với `SHOT_USER=… SHOT_PASS=…`; không có thì nói rõ và làm theo đọc code. Không ghi mật khẩu vào file nào.

## 3. Soát và sửa theo danh sách

1. **Phân cấp rõ:** mỗi trang có `PageHeader` (tiêu đề + mô tả ngắn + nút chính bên phải); số liệu quan trọng lên đầu bằng `StatCard`/KPI; nhóm nội dung trong `.card` (bo 16px, viền `--c-line`, bóng mềm), tiêu đề thẻ có `icon-tile`.
2. **Khoảng cách đều:** lưới `gap-4`/`gap-6`, thẻ `p-5`, không có chỗ dính sát hoặc hổng to; căn trái/phải thẳng hàng.
3. **Màu chỉ từ token:** dùng `text-fg/muted/subtle`, `bg-surface/soft`, `border-line`, `text-primary`, `bg-primary-soft`; không mã màu cứng, không `slate-*`/`gray-*` lẻ (để chế độ tối vẫn đẹp). Trạng thái dùng đúng màu trong `lib/types` (phân công xanh dương, đang sửa tím, xong xanh lá, khẩn/quá hạn đỏ, cao cam). Đỏ logo `--c-accent` chỉ làm điểm nhấn nhỏ.
4. **Chữ:** Be Vietnam Pro; tiêu đề đậm, nhãn `.label`, số dùng `tabular-nums`; không `truncate` (trừ tem in); chữ phụ đủ tương phản (≥ 4.5:1).
5. **Bảng & danh sách:** dùng `DataTable` (điện thoại tự thành thẻ); tiêu đề cột chữ thường nền xám nhạt; trạng thái là Pill có icon; danh sách trống dùng `Empty` có hướng dẫn và nút hành động.
6. **Biểu đồ (recharts):** màu theo token, lưới mờ, tooltip tiếng Việt, số rút gọn (tr, tỷ), có chú thích.
7. **Form:** `Field` + `.label` + `.input` (ô nhập ≥ 16px trên điện thoại), nút chính `btn-primary`, phụ `btn-outline`, xóa `btn-danger`; nhóm ô liên quan theo lưới 2 cột trên máy tính.
8. **Điện thoại:** không cuộn ngang, không chip vuốt ngang (dùng lưới chia đều), nút bấm ≥ 44px, nút chính dễ với tay (`.fab` khi hợp).
9. **Icon & hiệu ứng:** lucide nét 1.75, cùng cỡ trong một nhóm; vào trang `animate-page-in`, danh sách `StaggerList`, thẻ bấm được `card-hover`; không hiệu ứng rườm rà.
10. **Chế độ tối:** bật thử (ThemeButton) xem không còn chữ mất màu, viền chói.

Thành phần lặp lại ở nhiều trang thì sửa một lần trong `components/` thay vì vá từng trang.

## 4. Kiểm tra

1. `node scripts/shot.mjs sau <các trang>` và so ảnh `truoc-*` với `sau-*` (máy tính + điện thoại); còn chỗ xấu thì sửa tiếp.
2. `npm run lint` (tsc) sạch; `npx playwright test tests/ui.spec.ts` đạt nếu môi trường chạy được.
3. `npm run build` đạt.

## 5. Đẩy lên và báo cáo

Commit + push nhánh `main` (GitHub Actions tự deploy lên pm.ytetriduc.vn). Cập nhật 1 dòng vào mục Tiến độ của `CLAUDE.md` nếu đổi quy ước giao diện. Báo cáo ≤ 5 dòng bằng tiếng Việt: đã làm đẹp trang nào, thay đổi chính, phần nào chưa soát được bằng ảnh.
