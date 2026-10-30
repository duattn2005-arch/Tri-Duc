# Hướng dẫn Build App Android (Capacitor APK) - Trí Đức

Tài liệu này hướng dẫn cách build và phát hành file APK nội bộ cho nhân viên kỹ thuật và kinh doanh Công ty Trí Đức.

---

## 1. Kiến trúc Ứng dụng Android

- **Nền tảng:** Capacitor bọc Web App Next.js (`https://triduc-theta.vercel.app`).
- **Mã định danh App (Package Name):** `vn.triduc.ktv`
- **Tên hiển thị:** `Trí Đức`
- **Tính năng Native:**
  - Định vị GPS độ chính xác cao (`@capacitor/geolocation`).
  - Quét mã QR bằng máy ảnh phần cứng (`@capacitor-mlkit/barcode-scanning` / `@capacitor/barcode-scanner`).
  - Nhận thông báo đẩy tức thì qua Firebase Cloud Messaging (`@capacitor/push-notifications`).
  - Bắt phím Back phần cứng của Android để đóng dialog hoặc quay lại trang trước.

---

## 2. Quy trình Tự động (GitHub Actions)

Mỗi khi có commit đẩy lên nhánh `main` (hoặc kích hoạt thủ công qua tab **Actions** trên GitHub):
1. GitHub Workflow `.github/workflows/android.yml` tự động khởi chạy môi trường Ubuntu.
2. Thiết lập Node.js 22, JDK 21, Android SDK Tools.
3. Chạy `npx cap sync android` và biên dịch bằng `./gradlew assembleDebug`.
4. Xuất file APK `tri-duc.apk` vào bản phát hành **GitHub Release: `latest`**.
5. Nhân viên tải trực tiếp tại đường dẫn:
   `https://github.com/duattn2005-arch/Tri-Duc/releases/latest/download/tri-duc.apk`

---

## 3. Build Cục bộ trên Máy tính (Local Build)

### Yêu cầu tiên quyết:
- Đã cài đặt **Node.js 20+**.
- Đã cài đặt **Android Studio** (kèm Android SDK & Command-line Tools).
- Đã cài đặt **JDK 17 hoặc 21**.

### Các bước thực hiện:
```bash
# 1. Cài đặt các thư viện Capacitor
npm install @capacitor/cli @capacitor/core @capacitor/android @capacitor/push-notifications @capacitor/geolocation

# 2. Khởi tạo thư mục android (nếu chưa có)
npx cap add android

# 3. Đồng bộ cấu hình và tài nguyên
npx cap sync android

# 4. Mở dự án trong Android Studio để chạy thử trên máy ảo hoặc thiết bị thật
npx cap open android
```

### Build APK Debug từ dòng lệnh:
```bash
cd android
./gradlew assembleDebug
# File APK xuất ra tại: android/app/build/outputs/apk/debug/app-debug.apk
```

---

## 4. Ký số APK Bản Release (Production Keystore)

Để tạo bản APK Release có chữ ký chính thức:
```bash
# Tạo keystore mới (nếu chưa có)
keytool -genkey -v -keystore triduc-release.keystore -alias triduc -keyalg RSA -keysize 2048 -validity 10000

# Biên dịch Release APK
cd android
./gradlew assembleRelease
```
Cấu hình thông tin keystore trong file `android/app/build.gradle` hoặc thông qua các biến môi trường bí mật trên CI/CD.

