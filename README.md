# QuanLy by HuuHiep

App Android quản lý chi tiêu và nhắc lịch, đăng nhập và lưu dữ liệu bằng Supabase.

## Cấu trúc
- `assets/index.html`: giao diện và quy tắc tính tiền
- `assets/cloud.js`: đăng nhập, đồng bộ, hẹn giờ nhắc
- `src/`: phần Android (WebView, thông báo)
- `build.sh`: đóng gói APK

## Đóng gói
Cần JDK, aapt, dalvik-exchange, zipalign, apksigner và android.jar (API 23).

Chép `quanly.keystore` và `matkhau-keystore.txt` vào thư mục này rồi chạy `sh build.sh`.
Hai file này là khoá ký, không đưa lên Git.
Mỗi bản cập nhật nhớ tăng `android:versionCode` trong `AndroidManifest.xml`.
