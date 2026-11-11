# Hướng dẫn Cấu hình Firebase Cloud Messaging (FCM HTTP v1) - Trí Đức

Hệ thống Trí Đức sử dụng giao thức chuẩn **FCM HTTP v1** kết hợp chữ ký bảo mật Service Account JWT (thực hiện thuần qua module `node:crypto` của Node.js, không phụ thuộc bộ thư viện nặng của bên thứ ba).

---

## 1. Tạo Dự án Firebase & Kích hoạt Cloud Messaging

1. Truy cập [Firebase Console](https://console.firebase.google.com/) và chọn / tạo dự án: **Trí Đức KTV**.
2. Thêm ứng dụng **Android**:
   - Tên gói Android: `vn.triduc.ktv`
   - Tải file cấu hình `google-services.json` và lưu vào thư mục `android/app/google-services.json`.
3. Vào **Cài đặt dự án (Project Settings)** → **Tài khoản dịch vụ (Service accounts)**.
4. Bấm **Tạo khóa riêng tư mới (Generate new private key)** để tải về file JSON chứa thông tin xác thực.

---

## 2. Cấu hình Biến Môi trường trên hosting (cPanel Node.js App) / Production

Hệ thống hỗ trợ 2 cách khai báo:

### Cách 1: Sử dụng chuỗi JSON hoàn chỉnh (Khuyên dùng)
Đặt toàn bộ nội dung file JSON service account vừa tải về vào biến:
```env
FIREBASE_SERVICE_ACCOUNT='{"type":"service_account","project_id":"triduc-ktv","private_key_id":"...","private_key":"-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n","client_email":"firebase-adminsdk-...@triduc-ktv.iam.gserviceaccount.com"}'
```

### Cách 2: Tách thành các biến riêng biệt
```env
FIREBASE_PROJECT_ID="triduc-ktv"
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-...@triduc-ktv.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

---

## 3. Luồng Hoạt động Khi Gửi Thông báo

1. Khi có sự kiện mới (tạo phiếu sửa chữa, duyệt báo giá, nhắc việc sau đi viện), Supabase trigger gọi endpoint:
   `POST /api/push/send` kèm header `x-push-secret`.
2. Máy chủ Next.js kiểm tra người nhận:
   - Nếu đăng ký là trình duyệt web (`platform = 'web'`) → Gửi qua **Web Push** chuẩn VAPID.
   - Nếu đăng ký từ app Android (`fcm_token` có giá trị) → Tự động tạo JWT và gọi API **FCM HTTP v1**:
     `POST https://fcm.googleapis.com/v1/projects/{projectId}/messages:send`
3. Nếu thiết bị đã gỡ app hoặc token hết hạn (mã lỗi `UNREGISTERED` hoặc `404`), hệ thống tự động dọn dẹp bản ghi trong bảng `push_subscriptions`.

