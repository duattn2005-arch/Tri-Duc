---
description: Đẩy thay đổi lên web pm.ytetriduc.vn (kiểm tra, build, commit, push main để GitHub Actions tự deploy)
argument-hint: "[mô tả ngắn thay đổi, để trống thì tự viết theo nội dung sửa]"
---

Đẩy các thay đổi hiện tại lên web. Mô tả: **$ARGUMENTS**

1. `git status --short` và `git diff --stat`: xem có gì thay đổi. Không có gì thì báo "Không có thay đổi để đẩy" và dừng.
   - Chỉ lấy file của dự án. **Không** commit: thư mục lồng `Tri-Duc-main/`, `.env*`, `test-results/`, file tạm, file chứa mật khẩu/khóa.
2. Kiểm tra (dừng và báo lỗi nếu hỏng, không đẩy):
   - Có sửa `supabase/` → `npm run test:db`.
   - `npm run lint` (bỏ qua lỗi chỉ nằm trong `Tri-Duc-main/`).
   - `npm run build` (nếu chỉ hỏng vì `Tri-Duc-main/` thì tạm thêm `"Tri-Duc-main"` vào `exclude` của tsconfig.json, build, rồi `git checkout tsconfig.json`).
3. Có thay đổi tính năng → thêm/cập nhật 1 dòng trong mục Tiến độ của `CLAUDE.md`.
4. Commit bằng tiếng Việt, liệt kê đúng đường dẫn đã chọn: `git add -- <file>` rồi `git commit -m "..." -- <file>` (để không kéo theo file đang staged khác). Đang không ở nhánh `main` thì hỏi trước.
5. `git push origin main`. Push bị từ chối thì `git pull --rebase origin main` rồi push lại; xung đột thì dừng và báo.
6. Báo lại ≤ 5 dòng: commit gì, kết quả kiểm tra, GitHub Actions "Deploy pm.ytetriduc.vn" sẽ đưa lên pm.ytetriduc.vn trong vài phút (xem `gh run list --workflow deploy.yml --limit 1`; nếu hỏng thì đọc `gh run view --log-failed` và báo), và việc người dùng cần làm.
