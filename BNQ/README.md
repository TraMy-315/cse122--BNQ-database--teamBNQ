# BNQ — Hệ thống Học tập Cơ sở dữ liệu (LMS) & DataLesson Arcade

Nền tảng quản lý học tập trực tuyến (**Learning Management System – LMS**) chuyên sâu cho môn **Cơ sở dữ liệu & SQL**, tích hợp phòng thực hành SQL trực tiếp, công cụ thiết kế mô hình ER, Chatbot hỗ trợ học tập và khu trò chơi trí tuệ **DataLesson Arcade – Đấu trường tri thức**.

Toàn bộ hệ thống vận hành hợp nhất trên **một domain duy nhất**, dùng chung Backend, Database, hệ thống xác thực và phân quyền RBAC giữa 3 nhóm người dùng: **Quản trị viên (Admin)**, **Giảng viên** và **Sinh viên**.

---

## 1. Công nghệ sử dụng

- **Backend**: C++20 (`g++` MSYS2 UCRT64), WinSock2, WinHTTP, BCrypt, Zlib ([static/server.cpp](static/server.cpp)).
- **Cơ sở dữ liệu**: SQLite3 ([static/bnq_app.db](static/bnq_app.db)) — lưu trữ đồng bộ người dùng, lớp học, bài giảng, lộ trình, đề cương, bài tập, bài kiểm tra, bảng điểm, nhật ký bảo mật và yêu cầu truy cập.
- **Frontend**: HTML5, CSS3, JavaScript ES6+, kết hợp **Bootstrap 5.3.9** & **Bootstrap Icons 1.11.3** (CDN).
- **Xác thực**: Đăng nhập tài khoản mật khẩu (băm an toàn), phiên đăng nhập token `X-BNQ-Session`, hỗ trợ OAuth 2.0 PKCE (Google, GitHub, Microsoft — xem [OAUTH_SETUP.md](OAUTH_SETUP.md)).

---

## 2. Đường dẫn chính trên hệ thống

| Đường dẫn | Chức năng |
|---|---|
| `/` | Trang chủ học tập BNQ (bài giảng, thực hành SQL, mô hình ER, lộ trình, xếp hạng) |
| `/student` | Cổng học tập Sinh viên (Lớp học LMS, bài tập, kiểm tra, bảng điểm thang 10, Chatbot) |
| `/lecturer` | Không gian quản lý Giảng viên (Quản lý lớp, sinh viên, học liệu, chấm bài, điểm số) |
| `/admin` | Bảng điều khiển Quản trị hệ thống (tách biệt hoàn toàn khỏi khu vực học tập; người chưa có quyền Admin sẽ thấy giao diện gửi yêu cầu cấp quyền) |
| `/arcade` | **DataLesson Arcade – Đấu trường tri thức** (4 trò chơi tương tác, XP, huy hiệu, bảng xếp hạng, AI Trợ giảng) |
| `/login` hoặc `/dang-nhap` | Mở trực tiếp giao diện Đăng nhập |
| `/register` hoặc `/dang-ky` | Mở trực tiếp giao diện Đăng ký |
| `/register/student` | Đăng ký nhanh với vai trò **Sinh viên** |
| `/register/lecturer` | Đăng ký nhanh với vai trò **Giảng viên** |

---

## 3. Tính năng nổi bật theo vai trò

### 3.1. Quản trị viên (`/admin`)
- **Dashboard thống kê & biểu đồ**: Tổng số sinh viên, giảng viên, người dùng hoạt động 24h, lớp học, bài tập, bài kiểm tra; biểu đồ thời gian hoạt động thực tế (đo qua heartbeat khi tab hiển thị & có tương tác), lượt truy cập theo khung `7 ngày / 30 ngày / 90 ngày`.
- **Quản lý tài khoản**: Tìm kiếm, lọc theo vai trò/trạng thái, tạo mới, đổi vai trò, **khóa/mở khóa tài khoản** (tự động thu hồi phiên đăng nhập ngay lập tức khi khóa).
- **Phê duyệt yêu cầu truy cập `/admin`**: Tiếp nhận, xem lý do và **Chấp nhận / Từ chối** yêu cầu cấp quyền quản trị kèm ghi nhật ký thay đổi quyền.
- **Giám sát bảo mật & IP**: Ghi nhận đăng nhập/đăng xuất, cảnh báo khi nhiều tài khoản đăng nhập cùng IP trong 24h (không tự khóa tài khoản, không công khai IP cho người dùng thường).
- **Quyền riêng tư**: Admin không thể xem nội dung trò chuyện riêng tư giữa sinh viên và Chatbot học tập.

### 3.2. Giảng viên (`/lecturer`)
- **Quản lý nhiều lớp học từ dữ liệu thật**: Tạo lớp mới, tìm kiếm và chọn trực tiếp sinh viên từ danh sách tài khoản hiện có (hỗ trợ *Chọn tất cả / Bỏ chọn tất cả*), thêm/xóa thành viên, lưu trữ/khôi phục lớp.
- **Duyệt yêu cầu xin tham gia lớp**: Xem danh sách sinh viên xin tham gia lớp (khi không có mã lớp), **Chấp nhận** (tự động thêm vào lớp) hoặc **Từ chối**.
- **Quản lý học liệu**: Tạo/sửa/xóa/ẩn-hiện Bài giảng, Lộ trình học theo chương, Đề cương ôn tập (soạn trực tuyến hoặc đính kèm PDF/DOCX/MD/TXT).
- **Bài tập có thời hạn & Bàn chấm bài**: Kiểm tra hạn nộp bằng **giờ máy chủ**, cấu hình 3 chính sách nộp trễ (*trừ %, không tính điểm, chặn nộp sau hạn*), tải bài nộp, chấm điểm, ghi chú lỗi sai, trả bài để sinh viên sửa, công bố điểm và lưu lịch sử chỉnh sửa điểm.
- **Bài kiểm tra & Giám sát**: Tạo câu hỏi trắc nghiệm 1 đáp án, nhiều đáp án (chấm tự động) và tự luận (chấm thủ công); xem nhật ký sự kiện bất thường (`tab_switch`, `page_leave`, `page_reload`, `multi_session`).
- **Hệ thống tính điểm tổng kết thang 10**: Cấu hình 4 trọng số (Bài tập, Lý thuyết, Tiến độ lộ trình, Tham gia ≤ 25%, tổng = 100%), xem bảng điểm toàn lớp, điều chỉnh điểm có lý do và lưu lịch sử.

### 3.3. Sinh viên (`/student` & BNQ Hub)
- **Tham gia lớp học theo 2 cách**:
  1. Nhập **mã lớp** → kiểm tra thông tin lớp → xác nhận tham gia.
  2. Tìm kiếm các lớp đang mở → nhấn **Xin tham gia** và theo dõi trạng thái (*Đang chờ duyệt / Đã chấp nhận / Đã từ chối*).
- **Học tập & Đánh giá đồng bộ**: Học bài giảng, đánh dấu tiến độ lộ trình, tải đề cương, nộp bài tập (văn bản/link/tệp), làm bài kiểm tra có đếm ngược và xem chi tiết bảng điểm thang 10 công khai công thức.
- **Công cụ thực hành trực quan**: Sandbox chạy câu lệnh **SQL trực tiếp** trên 3 CSDL mẫu (`QLHangHoa`, `QLSV`, `COMPANY`), công cụ vẽ **Mô hình ER**, Trò chuyện nhóm học tập.
- **Chatbot hỗ trợ học tập**: Ưu tiên truy xuất học liệu lớp học được phép → nguồn URL bên ngoài đã cấp phép (có chống SSRF, chặn mạng nội bộ/localhost/metadata, không vượt paywall) → giáo trình BNQ; hỗ trợ tùy chọn kết nối Gemini API qua biến môi trường `GEMINI_API_KEY`.

### 3.4. DataLesson Arcade – Đấu trường tri thức (`/arcade`)
- **SQL Master**: 3 cấp độ (*Beginner, Intermediate, Advanced* – 10 câu/màn), đồng hồ đếm ngược, chuỗi đúng (streak), gợi ý từng bước và giải thích chi tiết.
- **Database Puzzle**: Kéo thả (và chạm-chọn trên di động) ghép thuộc tính vào thực thể, phân loại Khóa chính/Khóa ngoại, thuộc tính đơn/phức hợp/đa trị.
- **SQL Detective**: Phân tích và sửa lỗi cú pháp/logic trong các câu truy vấn SQL thực tế.
- **Database Escape Room**: Hành trình 5 căn phòng tri thức (*Tổng quan → ERD → Quan hệ → SQL → Chuẩn hóa*) mở khóa bằng mã phòng.
- **Gamification & AI Trợ giảng**: 6 cấp độ (`Newbie` → `Database Expert`), 6 huy hiệu, chống cộng trùng XP, bảng xếp hạng (`Theo tuần / Theo tháng / Toàn thời gian`), lịch sử chơi và AI Trợ giảng gợi ý từng bước.

---

## 4. Cấu trúc thư mục

```text
BNQ/
├── README.md                    # Tài liệu giới thiệu dự án
├── DEPLOY.md                    # Hướng dẫn triển khai công khai (Domain + HTTPS)
├── OAUTH_SETUP.md               # Hướng dẫn cấu hình OAuth (Google/GitHub/Microsoft)
├── .env.example                 # Mẫu biến môi trường máy chủ
├── run_bnq.bat                  # Khởi chạy nhanh server & mở trình duyệt
├── .vscode/                     # Cấu hình chạy/build (F5, Tasks, Live Server)
└── static/
    ├── server.cpp               # Máy chủ HTTP/REST API C++20
    ├── server.exe               # Tệp thực thi máy chủ đã biên dịch
    ├── build.bat                # Script biên dịch server.exe
    ├── bnq_app.db               # Cơ sở dữ liệu SQLite3
    ├── lms_schema.hpp           # Lược đồ & migration an toàn các bảng LMS
    ├── lms_security.hpp         # Bảo mật IP, cảnh báo trùng IP, SSRF-safe URL fetcher & Gemini
    ├── lms_grades.hpp           # Bộ tính điểm tổng kết tự động thang 10
    ├── lms_api_admin_classes.hpp# API Quản trị, Lớp học, Bài giảng, Lộ trình, Đề cương
    ├── lms_api_assess_chat.hpp  # API Bài tập, Chấm bài, Kiểm tra, Bảng điểm, Chatbot
    ├── lms_api_requests.hpp     # API Tham gia lớp, Duyệt vào lớp & Yêu cầu quyền /admin
    ├── index.html               # Giao diện chính hợp nhất
    ├── app.js                   # Logic lõi BNQ (Học liệu, SQL Sandbox, ER, Chat)
    ├── css/
    │   ├── styles.css           # Giao diện BNQ & Responsive Header
    │   ├── lms.css              # Giao diện Admin, Giảng viên, Sinh viên LMS
    │   └── games/arcade.css     # Giao diện riêng DataLesson Arcade
    ├── js/
    │   ├── lms-core.js          # Định tuyến SPA, Heartbeat, Thông báo, Cổng /admin
    │   ├── lms-admin.js         # Giao diện Quản trị viên
    │   ├── lms-lecturer.js      # Giao diện Giảng viên
    │   ├── lms-student.js       # Giao diện Sinh viên
    │   └── games/
    │       ├── game-data.js     # Ngân hàng câu hỏi & màn chơi Arcade
    │       └── arcade.js        # Engine 4 trò chơi, Gamification & AI Trợ giảng
    └── CSDL/                    # Tài liệu PDF giáo trình Cơ sở dữ liệu (Chương 1–6)
```

---

## 5. Hướng dẫn chạy & biên dịch

### Chạy nhanh (Windows)
1. Bấm đúp tệp [run_bnq.bat](run_bnq.bat) (hoặc mở thư mục `BNQ` trong VS Code và nhấn **F5**).
2. Mở trình duyệt truy cập: `http://127.0.0.1:8080`.

### Biên dịch lại Backend (khi chỉnh sửa mã nguồn C++)
Yêu cầu trình biên dịch `g++` (MSYS2 UCRT64) có sẵn thư viện `sqlite3`, `zlib`, `winhttp`, `bcrypt`:
```bat
cd static
build.bat
```

### Triển khai công khai & Biến môi trường
- Cấu hình các biến môi trường (`PORT`, `BNQ_HOST`, `BNQ_PUBLIC_BASE_URL`, `GEMINI_API_KEY`, OAuth Secrets) theo mẫu trong [.env.example](.env.example). **Tuyệt đối không đưa khóa bí mật vào mã nguồn công khai.**
- Xem hướng dẫn gắn Domain & HTTPS (Cloudflare Tunnel hoặc Caddy/Nginx trên VPS) tại [DEPLOY.md](DEPLOY.md).
