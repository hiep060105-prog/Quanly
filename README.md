# QuanLy by HuuHiep

App Android quản lý chi tiêu và nhắc lịch, đăng nhập và lưu dữ liệu bằng Supabase.

## Cấu trúc
- `assets/index.html`: giao diện và quy tắc tính tiền
- `assets/cloud.js`: đăng nhập, đồng bộ, hẹn giờ nhắc
- `src/`: phần Android (WebView, thông báo)
- `build.sh`: đóng gói APK

## Ngân hàng
`BankListener.java` đọc thông báo Techcombank (`vn.com.techcombank.bb.app`), `assets/bank.js` hỏi người dùng rồi mới ghi vào quỹ.

## Khoản vay
`assets/loans.js`: người dùng kê khai, app suy ra lãi suất theo dư nợ giảm dần, lập lịch trả, gắn lịch nhắc và vẽ biểu đồ.

## Hồ sơ và khôi phục
`assets/profile.js`: tên hiển thị, ảnh đại diện (lưu trong dữ liệu người dùng), đổi mật khẩu, khôi phục sau khi xoá tiền.

## Mục tiêu hôm nay
Lần mở app đầu tiên trong ngày phải nhập ít nhất 1 mục tiêu (`assets/goals.js`). Mục tiêu chưa xong tự chuyển sang hôm sau, mục đã xong được bỏ. Mục tiêu không nằm trong phần chia sẻ.

## Chia sẻ (chỉ xem)
Bảng `chia_se`, hàm `moi_xem` và `xem_so`: chủ sổ chọn phần được xem (`chitieu`, `vay`, `lich`), máy chủ chỉ trả đúng phần đó. Bảng `du_lieu` vẫn chỉ chủ sổ đọc được. `assets/share.js` chỉ hiển thị, không lưu dữ liệu người khác.

## Bảo trì và cập nhật
Bảng `cau_hinh` trên Supabase (một dòng duy nhất):
- `bao_tri`: bật để khoá app với thông báo trong `thong_bao`
- `ban_moi`: số `versionCode` mới nhất, app thấp hơn bắt buộc cập nhật
- `link_tai`: link file APK trong thư mục `phat-hanh/`

Khi phát hành: tăng `versionCode`, đóng gói, đẩy APK vào `phat-hanh/`, kiểm tra link tải được rồi mới sửa `ban_moi` và `link_tai`.

## Đóng gói
Cần JDK, aapt, dalvik-exchange, zipalign, apksigner và android.jar (API 23).

Chép `quanly.keystore` và `matkhau-keystore.txt` vào thư mục này rồi chạy `sh build.sh`.
Hai file này là khoá ký, không đưa lên Git.
Mỗi bản cập nhật nhớ tăng `android:versionCode` trong `AndroidManifest.xml`.
