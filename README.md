# BNQ — Nền tảng học Cơ sở dữ liệu & SQL trực quan

> BNQ là đồ án môn Cơ sở dữ liệu: chuyển bộ slide bài giảng Chương 1–6 thành một nền tảng học trực tuyến gồm bài đọc tương tác, quiz trắc nghiệm, phòng thực hành SQL, công cụ vẽ mô hình ER, lộ trình học cá nhân, lớp học nhóm và bảng điều khiển cho giảng viên/quản trị viên.

| Thông tin | Giá trị |
|---|---|
| Phiên bản | 1.0 (demo học thuật) |
| Nền tảng | Windows 10/11 (backend), trình duyệt hiện đại (frontend) |
| Ngôn ngữ giao diện | Tiếng Việt |
| Mô hình | Ứng dụng web SPA + HTTP API + SQLite |

## 1. Tính năng chính

### Dành cho người học (Khách / Sinh viên)

- **6 chương bài giảng BNQ** (45 tiết theo đề cương): tóm tắt, mục tiêu, ví dụ trực quan, sơ đồ tương tác, ghi nhớ nhanh và **23 câu quiz** trắc nghiệm có giải thích.
- **Flashcard tự động** sinh từ bài giảng do giảng viên tải lên (PDF/Markdown/TXT/HTML).
- **Phòng thực hành SQL**: trình soạn thảo nhiều tab, chạy câu lệnh trên 3 CSDL mẫu, chấm điểm **7 thử thách SQL**, xem cấu trúc bảng, gợi ý, nhập/xuất tệp .sql.
- **Công cụ vẽ ER**: thêm thực thể, thuộc tính, liên kết, lực lượng (1:1, 1:N, N:M); lưu tự động trên trình duyệt; xuất lược đồ quan hệ sang SQL.
- **Lộ trình học**: 2 lộ trình mặc định (Chuẩn 45 tiết, Cấp tốc 7 ngày) và công cụ tự tạo lộ trình cá nhân.
- **Bài tập & thực hành**: 5 bài lab theo chương, nộp bài dạng văn bản, tệp (tối đa 2 MB) hoặc liên kết.
- **Tổng kết tiến độ**: chương đã học, điểm SQL, lộ trình hiện tại, ước tính điểm quá trình.
- **Trò chuyện nhóm**: tạo nhóm bằng mã mời, chia sẻ bài giảng/câu SQL, gọi trợ lý bằng @bot (3NF, JOIN, tìm khóa, chuyển ER...).
- **Bảng xếp hạng XP**, chuỗi ngày học (streak), hồ sơ cá nhân.

### Dành cho giảng viên

- Bảng điều khiển giảng dạy: số sinh viên, sinh viên đang học, lượt hoàn thành SQL, số bài giảng đã tải.
- Quản lý sinh viên: tìm kiếm, lọc theo tiến độ, xem chương/bài SQL/XP.
- Tải bài giảng riêng (PDF/MD/TXT/HTML hoặc dán nội dung), hệ thống tự chia mục và tạo flashcard.

### Dành cho quản trị viên

- Tổng quan nền tảng: tổng tài khoản, số sinh viên/giảng viên/quản trị, số chương.
- Quản lý tài khoản: tìm kiếm, lọc theo vai trò, cấp/thay đổi vai trò (Khách, Sinh viên, Giảng viên, Quản trị viên).

### Nền tảng

- Đăng nhập/đăng ký nội bộ, ghi nhớ tài khoản, **đăng nhập OAuth** (Google, GitHub, Microsoft — Authorization Code + PKCE).
- Hai chế độ chạy: **standalone** (mở file, dữ liệu localStorage) và **server đầy đủ** (SQLite, OAuth, quản trị).
- Tìm kiếm toàn cục, thông báo toast, trình xem PDF slide gốc.

## 2. Công nghệ sử dụng

| Lớp | Công nghệ | Ghi chú |
|---|---|---|
| Frontend | HTML5, CSS3, JavaScript thuần (ES2020) | Không dùng framework, không bước build |
| Backend | C++20, Winsock2 (HTTP server), WinHTTP (OAuth client) | static/server.cpp |
| Cơ sở dữ liệu | SQLite3 | static/bnq_app.db, tự khởi tạo/migrate khi chạy |
| Lưu trữ tệp | Thư mục static/uploads | Bài nộp lab, tệp bài giảng |
| Xác thực | Session token (băm SHA-256), OAuth 2.0 PKCE, mật khẩu băm SHA-256 + salt | crypto_utils.hpp |
| SQL sandbox | Engine SQL thuần JS (standalone) + SQLite (server) | js/sql-engine.js |
| Trực quan | SVG động, CSS animation | diagrams.js |
| Font | Google Fonts (Baloo 2, Be Vietnam Pro, JetBrains Mono) |  |

## 3. Cấu trúc thư mục

```
BNQ/
├─ README.md
├─ OAUTH_SETUP.md
├─ docs/
│  ├─ project-proposal.md
│  ├─ team-assignment.md
│  └─ screen-list.md
└─ static/
   ├─ index.html
   ├─ app.js
   ├─ diagrams.js
   ├─ css/styles.css
   ├─ js/data.js
   ├─ js/sql-engine.js
   ├─ server.cpp
   ├─ server.exe
   ├─ build.bat
   ├─ bnq_data.hpp
   ├─ crypto_utils.hpp
   ├─ http_client.hpp
   ├─ json.hpp
   ├─ bnq_app.db
   ├─ CSDL/ (slide PDF)
   ├─ uploads/
   └─ catSQL.png
```

## 4. Hướng dẫn chạy

### 4.1. Chế độ standalone (không cần backend)

1. Mở trực tiếp static/index.html bằng trình duyệt (giao thức file://).
1. Ứng dụng tự chuyển sang backend localStorage (khóa bnq_standalone_db_v1) và engine SQL chạy trong trình duyệt.
1. Phù hợp để demo nhanh, học thử, hoặc khi chưa cài môi trường C++.

**Giới hạn của chế độ này**

- Không có OAuth (nút mạng xã hội báo cần chạy server).
- Khu vực Quản trị bị ẩn/khóa (yêu cầu server + tài khoản admin).
- Dữ liệu chỉ nằm trong trình duyệt; xóa dữ liệu trình duyệt là mất tiến độ.

### 4.2. Chế độ server đầy đủ (Windows)

**Yêu cầu môi trường**

- MinGW-w64 g++ hỗ trợ C++20 (đã có trong PATH).
- Thư viện phát triển SQLite3 và zlib (sqlite3.h, zlib.h, các file .a/.lib).

**Build**

```
cd static
build.bat
```

Tương đương lệnh:

```
g++ -std=c++20 -O2 -static server.cpp -o server.exe -lsqlite3 -lz -lws2_32 -lwinhttp -lbcrypt
```

**Chạy**

```
cd static
server.exe
```

Mở trình duyệt tại http://127.0.0.1:8080.

**Ghi chú**

- Cổng mặc định 8080, đổi bằng biến môi trường PORT.
- bnq_app.db và thư mục uploads/ được tạo/cập nhật cạnh server.exe.
- Lần chạy đầu tiên tự tạo bảng và seed tài khoản/nhóm chat mẫu.
- OAuth chỉ hoạt động khi chạy qua HTTP(S) — xem OAUTH_SETUP.md.

### 4.3. Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| PORT | Cổng HTTP server (mặc định 8080) |
| BNQ_PUBLIC_BASE_URL | Origin công khai, dùng tạo callback OAuth (VD: http://127.0.0.1:8080) |
| BNQ_GOOGLE_CLIENT_ID / BNQ_GOOGLE_CLIENT_SECRET | Thông tin OAuth Google |
| BNQ_GITHUB_CLIENT_ID / BNQ_GITHUB_CLIENT_SECRET | Thông tin OAuth GitHub |
| BNQ_MICROSOFT_CLIENT_ID / BNQ_MICROSOFT_CLIENT_SECRET | Thông tin OAuth Microsoft |
| BNQ_ADMIN_USERNAME | Tài khoản được cấp quyền admin (tự động khi server khởi động/đăng ký) |

## 5. Tài khoản demo

| Tài khoản | Mật khẩu | Vai trò | XP / Streak |
|---|---|---|---|
| guest | 123456 | Khách (học thử) | 180 / 4 |
| gialinh | 123456 | Sinh viên | 620 / 12 |
| vananh | 123456 | Sinh viên | 540 / 9 |
| hoacuc | 123456 | Sinh viên | 470 / 7 |
| ngocbinh | 123456 | Sinh viên | 390 / 5 |

**Tạo quản trị viên:** đặt BNQ_ADMIN_USERNAME=<tên_tài_khoản> trước khi chạy server, sau đó đăng ký/đăng nhập tài khoản đó. Ngoài ra, admin hiện có thể cấp quyền admin cho tài khoản khác trong màn hình Quản trị.

## 6. Nội dung học vụ đi kèm

### 6 chương (tổng 45 tiết)

| Chương | Nội dung | Số tiết |
|---|---|---|
| 1 | Tổng quan Hệ thống Cơ sở dữ liệu | 2 |
| 2 | Thiết kế CSDL & mô hình ER | 5 |
| 3 | Mô hình quan hệ & đại số quan hệ | 8 |
| 4 | Ngôn ngữ SQL (DDL, DML, Subquery) | 14 |
| 5 | Phụ thuộc hàm, bao đóng & tìm khóa | 7 |
| 6 | Chuẩn hóa 1NF → 3NF/BCNF & ôn BTL | 9 |

### Học liệu tương tác

- **23 câu quiz** trắc nghiệm (có đáp án + giải thích).
- **7 thử thách SQL** trải trên 3 CSDL mẫu.
- **5 bài lab** theo chương (ER, đại số quan hệ, chuyển lược đồ, tìm khóa, chuẩn hóa).
- **2 lộ trình mẫu**: Chuẩn 45 tiết và Cấp tốc 7 ngày.

### 3 cơ sở dữ liệu mẫu

| CSDL | Bảng chính | Dùng cho |
|---|---|---|
| QLHangHoa | KHACH, LOAIHANG, HANG, HOADON, CHITIETHD | Lọc, sắp xếp, GROUP BY, subquery |
| QLSV | KHOA, LOP, SINHVIEN, MONHOC, DIEMSV, CTHOC | JOIN, thống kê sĩ số, điểm |
| COMPANY | EMPLOYEE, DEPARTMENT, DEPT_LOCATIONS, PROJECT, WORKS_ON, DEPENDENT | JOIN nhiều bảng, tổng hợp giờ làm |

## 7. API chính

| Nhóm | Endpoint | Mô tả |
|---|---|---|
| Khởi tạo | GET /api/bootstrap | Nạp user, chương, roadmap, lab, bài giảng, tiến độ... |
| Xác thực | POST /api/auth/register, /api/auth/login, /api/auth/logout | Đăng ký, đăng nhập, đăng xuất |
| OAuth | /auth/{google\|github\|microsoft}/callback | Callback Authorization Code + PKCE |
| Hồ sơ | POST /api/profile/update | Cập nhật họ tên, email |
| Tiến độ | POST /api/progress/toggle | Ghi nhận hoàn thành chương/quiz/SQL, cộng XP |
| Bài giảng | POST /api/lectures/upload, /api/lectures/delete | Tải/xóa bài giảng (GV, Admin) |
| Lộ trình | POST /api/roadmaps/custom, /toggle-step, /activate, /delete | Quản lý lộ trình cá nhân |
| Lab | POST /api/labs/submit, GET /api/labs/submission-file | Nộp/tải bài làm (Sinh viên) |
| SQL | POST /api/sql/run | Chạy SQL trên CSDL mẫu, chấm thử thách |
| Chat | GET /api/chat/groups, /api/chat/messages; POST /api/chat/create, /join, /send | Nhóm chat, tin nhắn, @bot |
| Giảng viên | GET /api/lecturer/overview | Thống kê lớp + danh sách sinh viên |
| Quản trị | GET /api/admin/users, POST /api/admin/users/role | Danh sách tài khoản, đổi vai trò |
| Xếp hạng | GET /api/leaderboard | Top 20 theo XP |

## 8. Bảo mật & giới hạn đã biết

- Client secret OAuth chỉ đặt ở biến môi trường server, không nằm trong mã trình duyệt.
- Session token được băm trước khi lưu DB; token OAuth state/PKCE có thời hạn.
- Mật khẩu đang băm bằng SHA-256 + salt tĩnh (bnq_salt_2026::), phù hợp đồ án nhưng nên nâng cấp bcrypt/Argon2 nếu triển khai thật.
- Upload lab giới hạn 2 MB; bài giảng hỗ trợ PDF/MD/TXT/HTML.
- Chế độ standalone lưu toàn bộ dữ liệu trong localStorage, không đồng bộ giữa thiết bị.
- Đây là dự án học thuật, chưa có HTTPS, rate limiting, audit log hay backup tự động.

## 9. Tài liệu dự án

- **project-proposal.md** — Đề xuất / thuyết minh dự án.
- **team-assignment.md** — Phân công 3 thành viên & tiến độ.
- **screen-list.md** — Kiểm kê màn hình theo vai trò.
- **OAUTH_SETUP.md** — Hướng dẫn cấu hình OAuth.
