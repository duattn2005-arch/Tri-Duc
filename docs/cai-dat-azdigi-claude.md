# Lệnh cho tiện ích Claude (Claude in Chrome): nối GitHub với medicallad.vn

Mở Chrome, đăng nhập sẵn **cPanel AZDIGI**, **GitHub** và **Supabase**, rồi dán toàn bộ đoạn dưới vào tiện ích Claude.

---

Bạn giúp tôi cài tự động cập nhật web medicallad.vn: mỗi lần đẩy code lên GitHub repo `duattn2005-arch/Tri-Duc`, workflow "Deploy medicallad.vn" sẽ build rồi chép lên hosting AZDIGI qua SSH. Việc của bạn là lấy thông tin và dán vào GitHub Secrets. Làm lần lượt, xong bước nào báo bước đó.

Quy tắc:
- Gặp trang đăng nhập, mã xác thực 2 lớp hoặc hộp xác nhận thanh toán thì DỪNG và nhờ tôi làm.
- Khóa bí mật (private key, service_role, mật khẩu DB) chỉ được dán vào ô Secret của GitHub. Không ghi ra chat, không dán vào chỗ khác.
- Không xóa, không sửa app, tên miền hay file nào trên cPanel ngoài những gì ghi dưới đây.

**Bước 1. cPanel AZDIGI → Setup Node.js App**
- Mở app đang chạy cho medicallad.vn. Ghi lại **Application root** (đường dẫn đầy đủ, dạng `/home/<user>/...`): đây là `APP_DIR`. Ghi lại Startup file hiện tại, nhưng CHƯA đổi.
- Xem phần Environment variables có đủ `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` chưa. Thiếu thì báo tôi.

**Bước 2. cPanel → SSH Access** (hoặc Terminal/SSH Keys)
- Ghi lại **SSH host** (tên máy chủ hoặc IP; IP của medicallad.vn là 103.221.221.8), **SSH user** (thường là tên đăng nhập cPanel) và **cổng SSH** (xem trên trang; không ghi thì là 22).
- Manage SSH Keys → Generate a New Key: tên `github-deploy`, loại RSA 4096, để trống passphrase → Generate → quay lại, bấm **Manage** ở khóa public `github-deploy` → **Authorize**.
- Mở khóa private `github-deploy` (View/Download) và giữ nguyên nội dung, từ `-----BEGIN` đến hết `-----END ...-----`, để dán ở Bước 4.
- Nếu gói hosting không có SSH thì DỪNG và báo tôi.

**Bước 3. Supabase** (project đang dùng cho app)
- Project Settings → API: lấy Project URL, anon key, service_role key (giống giá trị trong cPanel ở Bước 1).
- Connect (hoặc Database → Connection string) → URI, chế độ **Session pooler**. Chỗ `[YOUR-PASSWORD]` nhờ tôi điền: đây là `POSTGRES_URL`.

**Bước 4. GitHub → repo `duattn2005-arch/Tri-Duc` → Settings → Secrets and variables → Actions → New repository secret**, tạo đủ 9 secret (đúng tên, chữ in hoa):
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_URL`, `SSH_HOST`, `SSH_PORT`, `SSH_USER`, `SSH_KEY` (khóa private ở Bước 2), `APP_DIR`.

**Bước 5. GitHub → Actions → "Deploy medicallad.vn" → Run workflow (nhánh main)**
- Đợi chạy xong (5–10 phút). Có dấu ✗ đỏ thì mở bước bị đỏ, chép vài dòng lỗi cuối gửi tôi rồi DỪNG.

**Bước 6. Khi Bước 5 có dấu ✓ xanh: quay lại cPanel → Setup Node.js App**
- Đổi **Application startup file** thành `current/server.js` → Save → **Restart**.
- Mở https://medicallad.vn, đăng nhập (nhờ tôi), kiểm tra menu bên trái có nhóm **Kho**. Có thì báo "Xong". Trang báo lỗi thì đổi Startup file về giá trị cũ đã ghi ở Bước 1, bấm Restart, rồi báo tôi.

Cuối cùng báo tôi: APP_DIR, SSH host/user/cổng (không gửi khóa), kết quả Bước 5 và Bước 6.
