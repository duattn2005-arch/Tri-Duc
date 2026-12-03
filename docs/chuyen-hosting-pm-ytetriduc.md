# Lệnh cho tiện ích Claude (Claude in Chrome): nối GitHub với hosting mới pm.ytetriduc.vn

**Trước khi dán lệnh:** code mới (đổi tên miền + trang Biểu mẫu) phải có trên GitHub nhánh `main`. Chưa có thì lên repo → **Add file → Upload files**, kéo thả các file/thư mục đã sửa (giữ đúng đường dẫn) → Commit. Nếu không, Bước 5 sẽ đưa bản code cũ lên.

Mở Chrome, đăng nhập sẵn **cPanel của hosting mới (pm.ytetriduc.vn)**, **GitHub** và **Supabase**, rồi dán toàn bộ đoạn dưới vào tiện ích Claude.

---

Bạn giúp tôi chuyển tự động cập nhật web sang hosting mới **pm.ytetriduc.vn**. Mỗi lần đẩy code lên GitHub repo `duattn2005-arch/Tri-Duc`, workflow "Deploy pm.ytetriduc.vn" sẽ build rồi chép lên hosting qua SSH. Việc của bạn: lấy thông tin SSH của hosting mới, cập nhật GitHub Secrets và Supabase. Làm lần lượt, xong bước nào báo bước đó.

Quy tắc:
- Gặp trang đăng nhập, mã xác thực 2 lớp hoặc hộp xác nhận thanh toán thì DỪNG và nhờ tôi làm.
- Khóa bí mật (private key, service_role, mật khẩu) chỉ được dán vào ô Secret của GitHub. Không ghi ra chat, không dán vào chỗ khác.
- Không xóa, không sửa app, tên miền hay file nào trên cPanel ngoài những gì ghi dưới đây.

**Bước 1. cPanel hosting mới → Setup Node.js App**
- Tìm app gắn với tên miền **pm.ytetriduc.vn**. Ghi lại **Application root** (đường dẫn đầy đủ, dạng `/home/<user>/...`): đây là `APP_DIR`. Ghi lại Startup file hiện tại, nhưng CHƯA đổi.
- Chưa có app thì bấm **Create Application**: Node.js version 22 (hoặc bản cao nhất ≥ 20), Application mode Production, Application root `pm-app`, Application URL `pm.ytetriduc.vn`, Startup file `current/server.js` → Create. Khi đó `APP_DIR` = `/home/<user>/pm-app`.
- Không có mục Setup Node.js App thì DỪNG và báo tôi (gói hosting không chạy được Node.js).

**Bước 2. cPanel → SSH Access** (hoặc Terminal / SSH Keys)
- Ghi lại **SSH host** (tên máy chủ hoặc IP của hosting mới), **SSH user** (thường là tên đăng nhập cPanel) và **cổng SSH** (xem trên trang; không ghi thì là 22).
- Manage SSH Keys → Generate a New Key: tên `github-deploy`, loại RSA 4096, để trống passphrase → Generate → quay lại, bấm **Manage** ở khóa public `github-deploy` → **Authorize**.
- Mở khóa private `github-deploy` (View/Download) và giữ nguyên nội dung, từ `-----BEGIN` đến hết `-----END ...-----`, để dán ở Bước 3.
- Nếu gói hosting không có SSH thì DỪNG và báo tôi.

**Bước 3. GitHub → repo `duattn2005-arch/Tri-Duc` → Settings → Secrets and variables → Actions**
Sửa (bấm biểu tượng bút ở secret đã có → Update) hoặc tạo mới nếu chưa có, đúng tên chữ in hoa:
- `SSH_HOST`, `SSH_PORT`, `SSH_USER` (Bước 2)
- `SSH_KEY` (khóa private ở Bước 2)
- `APP_DIR` (Bước 1)
- Xóa `SSH_PASSPHRASE` nếu có (khóa mới không có passphrase).
- KHÔNG đụng các secret Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `POSTGRES_URL`, `ANTHROPIC_API_KEY`), trừ khi chúng chưa có: khi đó báo tôi.

**Bước 4. Supabase → project đang dùng cho app → Authentication → URL Configuration**
- **Site URL**: `https://pm.ytetriduc.vn` → Save.
- **Redirect URLs** → Add URL: `https://pm.ytetriduc.vn/auth/callback` và `https://pm.ytetriduc.vn/**` → Save. Giữ nguyên các URL cũ.

**Bước 5. GitHub → Actions → "Deploy pm.ytetriduc.vn" → Run workflow (nhánh main)**
- Đợi chạy xong (5–10 phút). Có dấu ✗ đỏ thì mở bước bị đỏ, chép vài dòng lỗi cuối gửi tôi rồi DỪNG.
- Lỗi ở bước "Chuẩn bị SSH" (không SSH được) thường do hosting chặn IP GitHub: báo tôi để nhờ nhà cung cấp hosting mở firewall cổng SSH.

**Bước 6. Khi Bước 5 có dấu ✓ xanh: quay lại cPanel → Setup Node.js App**
- Đổi **Application startup file** thành `current/server.js` (nếu chưa) → Save → **Restart**.
- Mở https://pm.ytetriduc.vn, đăng nhập (nhờ tôi), kiểm tra menu bên trái nhóm **Hệ thống** có mục **Biểu mẫu Excel** và tải thử 1 file. Được thì báo "Xong". Trang báo lỗi thì đổi Startup file về giá trị cũ đã ghi ở Bước 1, bấm Restart, rồi báo tôi.

Cuối cùng báo tôi: APP_DIR, SSH host/user/cổng (không gửi khóa), kết quả Bước 5 và Bước 6.
