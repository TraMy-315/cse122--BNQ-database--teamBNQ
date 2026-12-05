# Đề xuất dự án — BNQ: Nền tảng học Cơ sở dữ liệu & SQL trực quan

| Hạng mục | Nội dung |
|---|---|
| Tên dự án | BNQ — Nền tảng học Cơ sở dữ liệu & SQL trực quan |
| Loại dự án | Đồ án môn học Cơ sở dữ liệu |
| Nhóm thực hiện | Nhóm ___ (03 thành viên) — xem team-assignment.md |
| Giảng viên hướng dẫn | ___ |
| Phiên bản tài liệu | 1.0 |
| Ngày cập nhật | 05/12/2026 |
| Phạm vi bản demo | Chương 1–6, 3 CSDL mẫu, 7 thử thách SQL, 5 bài lab |

## 1. Tóm tắt

BNQ là một ứng dụng web biến nội dung bài giảng Cơ sở dữ liệu (bộ slide Chương 1–6) thành trải nghiệm học tập tương tác. Sinh viên không chỉ đọc lý thuyết mà còn:

- quan sát sơ đồ động minh hoạ khái niệm trừu tượng;
- làm quiz và nhận giải thích ngay;
- viết và chạy SQL thật trên các CSDL mẫu;
- tự vẽ mô hình ER và chuyển sang lược đồ quan hệ;
- theo dõi tiến độ qua lộ trình, XP và bảng xếp hạng.

Giảng viên có bảng điều khiển để theo dõi lớp, tải bài giảng riêng; quản trị viên quản lý tài khoản và phân quyền. Hệ thống chạy được ở hai chế độ: **standalone** (chỉ trình duyệt, dữ liệu localStorage) và **server đầy đủ** (C++ + SQLite + OAuth).

## 2. Bối cảnh & vấn đề

### 2.1. Bối cảnh

Môn Cơ sở dữ liệu có khối lượng khái niệm lớn: mô hình dữ liệu, ER, đại số quan hệ, SQL, phụ thuộc hàm, chuẩn hóa... Nội dung hiện được truyền đạt chủ yếu qua slide PDF tĩnh và bài tập trên giấy.

### 2.2. Vấn đề

| Vấn đề | Hệ quả |
|---|---|
| Slide tĩnh, nhiều thuật ngữ trừu tượng | Sinh viên khó hình dung luồng dữ liệu, quan hệ giữa bảng |
| Thiếu môi trường thực hành tức thời | Sinh viên phải tự cài DBMS, mất thời gian, dễ nản |
| Bài tập rời rạc, phản hồi chậm | Không biết đúng/sai ngay, khó tự điều chỉnh |
| Không có công cụ vẽ ER trực quan | Khó kiểm chứng quy tắc chuyển ER → quan hệ |
| Giảng viên khó theo dõi tiến độ từng sinh viên | Không kịp hỗ trợ sinh viên yếu |
| Thiếu động lực học tập | Tỉ lệ hoàn thành bài giảng thấp |

### 2.3. Cơ hội

Trình duyệt hiện đại có thể chạy engine SQL, SVG động và lưu trữ cục bộ, cho phép xây dựng môi trường học "mở là dùng" mà không cần cài đặt phức tạp.

## 3. Mục tiêu

### 3.1. Mục tiêu tổng quát

Xây dựng một nền tảng học CSDL trực quan, dễ tiếp cận, gắn lý thuyết với thực hành và hỗ trợ đầy đủ bốn vai trò: Khách, Sinh viên, Giảng viên, Quản trị viên.

### 3.2. Mục tiêu cụ thể

1. Chuyển thể **6 chương / 45 tiết** thành bài đọc có sơ đồ tương tác, quiz và ghi nhớ nhanh.
1. Cung cấp **phòng thực hành SQL** trên 3 CSDL mẫu với **7 thử thách** được chấm tự động.
1. Cung cấp **công cụ vẽ ER** và xuất lược đồ quan hệ sang SQL.
1. Cá nhân hóa bằng **lộ trình học**, XP, streak và tổng kết tiến độ.
1. Hỗ trợ học nhóm qua **chat nhóm + trợ lý @bot**.
1. Cho giảng viên theo dõi lớp và tải bài giảng; cho admin quản lý người dùng/phân quyền.
1. Đảm bảo chạy được **offline tĩnh** và **server đầy đủ** với cùng giao diện.

### 3.3. Chỉ số thành công đề xuất

| Chỉ số | Mục tiêu |
|---|---|
| Tỉ lệ chương có nội dung + quiz đầy đủ | 6/6 |
| Thử thách SQL chấm đúng theo đáp án mẫu | 7/7 |
| Bài lab có biểu mẫu nộp (text/tệp/link) | 5/5 |
| Vai trò truy cập đúng ma trận phân quyền | 4/4 |
| Thời gian tải trang đầu (mạng nội bộ) | < 2 giây |
| Chạy được trên Chrome/Edge/Firefox bản mới | 3/3 |

## 4. Phạm vi

### 4.1. Trong phạm vi

- Nội dung 6 chương theo slide BNQ, quiz, lab, thử thách SQL, 3 CSDL mẫu.
- Đăng ký/đăng nhập nội bộ, OAuth Google/GitHub/Microsoft (khi chạy server).
- Bốn vai trò và ma trận quyền tương ứng.
- Bài giảng do giảng viên tải lên, flashcard tự sinh.
- Chat nhóm, chia sẻ bài giảng/SQL, trợ lý @bot.
- Lộ trình mặc định và lộ trình cá nhân.
- Bảng điều khiển giảng viên và quản trị viên.
- Hai chế độ triển khai: standalone và server.

### 4.2. Ngoài phạm vi (bản 1.0)

- Thanh toán, chứng chỉ, tích hợp LMS bên ngoài.
- Chấm bài tự luận bằng AI, chống gian lận thi.
- Ứng dụng di động native.
- Multi-tenant / nhiều trường cùng lúc.
- HTTPS, rate limiting, audit log, backup tự động (khuyến nghị cho phiên bản thật).

## 5. Người dùng & vai trò

| Vai trò | Mô tả | Quyền chính |
|---|---|---|
| Khách (guest) | Người chưa đăng nhập, học thử | Xem trang chủ, bài giảng, đề lab, chạy SQL, vẽ ER, xem xếp hạng; không vào chat/lộ trình/tổng kết/quản trị |
| Sinh viên (student) | Người học chính | Toàn bộ quyền khách + tổng quan, hồ sơ, lộ trình, nộp lab, tổng kết, chat nhóm, lưu tiến độ/XP |
| Giảng viên (lecturer) | Người dạy | Dashboard lớp, quản lý sinh viên, tải/xóa bài giảng riêng, chat, SQL, ER, hồ sơ |
| Quản trị viên (admin) | Người vận hành | Dashboard hệ thống, quản lý tài khoản & cấp vai trò, cùng các công cụ học tập |

Quyền được kiểm tra ở cả UI (ẩn menu, chặn view) và server (require_roles cho các API nhạy cảm như upload bài giảng, nộp lab, quản trị người dùng).

## 6. Giải pháp & tính năng

### 6.1. Bản đồ module

| Module | Chức năng | Đối tượng |
|---|---|---|
| Học liệu | 6 chương, sơ đồ động, quiz, flashcard, PDF gốc | Khách, SV, GV, Admin |
| Thực hành SQL | Editor đa tab, 3 CSDL, 7 thử thách, gợi ý, xuất/nhập | Khách, SV, GV, Admin |
| Thiết kế ER | Thực thể, thuộc tính, liên kết, lực lượng, xuất SQL | Khách, SV, GV, Admin |
| Luyện tập | 5 bài lab, nộp text/tệp/link, xem bài đã nộp | SV |
| Lộ trình | Lộ trình mẫu + tự tạo, đánh dấu chặng, kích hoạt | SV |
| Tiến độ | XP, streak, tổng kết, xếp hạng | SV (xem), Khách (xem BXH) |
| Cộng đồng | Chat nhóm, mã mời, chia sẻ bài/SQL, @bot | SV, GV |
| Giảng dạy | Dashboard lớp, tìm/lọc sinh viên, tải bài giảng | GV |
| Quản trị | Thống kê, danh sách tài khoản, đổi vai trò | Admin |
| Xác thực | Đăng ký/đăng nhập, session, OAuth PKCE | Tất cả |

### 6.2. Trải nghiệm tiêu biểu

- **Học chủ động:** mỗi bài có mục tiêu, ví dụ đời thường, sơ đồ tương tác, câu hỏi kiểm tra và điều kiện nhận XP (học tối thiểu 7 phút + đọc đến cuối).
- **Thực hành tức thời:** gõ SQL → chạy → xem bảng kết quả và đối chiếu đáp án thử thách.
- **Học nhóm:** tạo nhóm nhận mã mời, chia sẻ bài giảng/SQL, gọi @bot để hỏi nhanh 3NF, JOIN, khóa, chuyển ER.
- **Cá nhân hóa:** chọn lộ trình 45 tiết hoặc cấp tốc 7 ngày, hoặc tự ghép chặng từ bài giảng + SQL + bài tự tải.

## 7. Kiến trúc hệ thống

```
Người dùng (Khách / SV / GV / Admin)
        │
        ▼
Trình duyệt — SPA: index.html + app.js + CSS
(diagrams.js, sql-engine.js)
        │  fetch JSON /api/*
        ▼
C++20 HTTP Server (server.cpp)
   ├─ SQLite: bnq_app.db
   ├─ Tệp: uploads/ + slide CSDL PDF
   └─ OAuth 2.0 + PKCE → Google / GitHub / Microsoft

Chế độ standalone:
Trình duyệt → localStorage + Engine SQL thuần JS
```

### 7.1. Thành phần

1. **Frontend SPA** — một trang index.html chứa 13 view + 6 modal; app.js điều hướng, render, gọi API; js/data.js chứa học liệu; js/sql-engine.js chạy SQL trong trình duyệt; diagrams.js vẽ sơ đồ SVG.
1. **Backend C++20** — HTTP server tự viết trên Winsock2; xử lý REST API, session, OAuth (WinHTTP), upload, chat bot, chấm SQL sandbox; truy cập SQLite qua wrapper RAII.
1. **SQLite** — lưu tài khoản, phiên, OAuth identity, tiến độ, bài nộp, lộ trình, bài giảng, nhóm chat/tin nhắn.
1. **Lưu trữ tệp** — bài lab và bài giảng trong static/uploads.
1. **Chế độ standalone** — frontend tự dùng BNQLocalBackend + localStorage, engine SQL thuần JS.

### 7.2. Luồng dữ liệu

- Khi tải trang, frontend gọi /api/bootstrap để lấy toàn bộ trạng thái cần thiết.
- Thao tác học tập gọi API tương ứng; server cập nhật SQLite và trả state mới.
- Chế độ standalone thay lớp api() bằng backend localStorage, giữ nguyên phần còn lại của UI.

## 8. Công nghệ & lý do chọn

| Công nghệ | Vai trò | Lý do |
|---|---|---|
| Vanilla JS + HTML/CSS | Frontend | Không cần build, dễ đọc, phù hợp đồ án, tải nhanh |
| C++20 + Winsock2 | Backend | Thể hiện kiến thức hệ thống, kiểm soát HTTP/socket, không phụ thuộc framework nặng |
| SQLite3 | CSDL | Nhúng gọn, không cần cài server DB, phù hợp demo |
| WinHTTP | OAuth client | Có sẵn trên Windows, không cần thư viện ngoài |
| SHA-256 + Windows CNG (bcrypt.h) | Băm mật khẩu/token, sinh số ngẫu nhiên cho PKCE | API hệ điều hành, không phụ thuộc OpenSSL (đây là CNG, không phải thuật toán bcrypt) |
| SVG + CSS | Trực quan | Nhẹ, tương tác, không cần canvas phức tạp |
| localStorage | Standalone backend | Cho phép dùng thử không cần server |

## 9. Thiết kế dữ liệu

### 9.1. Bảng hệ thống (SQLite)

| Bảng | Khóa chính | Mục đích |
|---|---|---|
| users | id (+ username unique) | Tài khoản, họ tên, email, mật khẩu băm, XP, streak, vai trò |
| auth_sessions | token_hash | Phiên đăng nhập (token đã băm, hạn dùng) |
| oauth_states | state | State + PKCE cho luồng OAuth |
| oauth_identities | (provider, provider_subject) | Liên kết tài khoản mạng xã hội |
| user_progress | (username, item_type, item_id) | Hoàn thành chương/quiz/SQL, điểm |
| lab_submissions | (username, lab_id) | Bài nộp text/tệp (BLOB)/link |
| custom_roadmaps | id | Lộ trình cá nhân + chặng hoàn thành |
| preset_roadmap_state | (username, roadmap_id) | Trạng thái lộ trình mẫu |
| custom_lectures | id | Bài giảng tải lên, mục nội dung, flashcard |
| chat_groups | id (+ invite_code unique) | Nhóm chat, chủ đề, người tạo |
| chat_members | (group_id, username) | Thành viên nhóm |
| chat_messages | id | Tin nhắn text/SQL/bài giảng/bot + tệp đính kèm |

### 9.2. Dữ liệu học liệu (JSON)

Tệp js/data.js chứa:

- chapters: 6 chương (mục tiêu, sections, sơ đồ, quiz, tài liệu PDF).
- sqlChallenges: 7 thử thách (CSDL, độ khó, đề bài, gợi ý, câu mẫu, đáp án, XP).
- labExercises: 5 bài lab (chương, mô tả, câu hỏi, đáp án, giải thích, XP).
- presetRoadmaps: 2 lộ trình mẫu.
- schemas, sampleDbs: lược đồ + dữ liệu 3 CSDL mẫu.

Server nhúng cùng dữ liệu qua bnq_data.hpp để trả trong /api/bootstrap và chấm SQL.

### 9.3. CSDL mẫu

- **QLHangHoa**: KHACH, LOAIHANG, HANG, HOADON, CHITIETHD.
- **QLSV**: KHOA, LOP, SINHVIEN, MONHOC, DIEMSV, CTHOC.
- **COMPANY**: EMPLOYEE, DEPARTMENT, DEPT_LOCATIONS, PROJECT, WORKS_ON, DEPENDENT.

## 10. Thiết kế API

| Nhóm | Endpoint | Quyền |
|---|---|---|
| Khởi tạo | GET /api/bootstrap | Công khai |
| Xác thực | POST /api/auth/register, /login, /logout | Công khai / phiên |
| OAuth | /auth/{provider}/callback | Công khai (PKCE) |
| Hồ sơ | POST /api/profile/update | Student/GV/Admin |
| Tiến độ | POST /api/progress/toggle | Phiên (kể cả guest) |
| Bài giảng | POST /api/lectures/upload, /api/lectures/delete | GV/Admin |
| Lộ trình | POST /api/roadmaps/custom, /toggle-step, /activate, /delete | Phiên |
| Lab | POST /api/labs/submit, GET /api/labs/submission-file | Student (nộp), phiên (tải) |
| SQL | POST /api/sql/run | Công khai |
| Chat | GET/POST /api/chat/* | Phiên |
| Giảng viên | GET /api/lecturer/overview | GV/Admin |
| Quản trị | GET /api/admin/users, POST /api/admin/users/role | Admin |
| Xếp hạng | GET /api/leaderboard | Công khai |

## 11. Luồng nghiệp vụ chính

1. **Đăng ký / đăng nhập:** tạo tài khoản (student/lecturer) hoặc OAuth → server tạo session token → frontend lưu token, gọi bootstrap → hiển thị menu theo vai trò.
1. **Học bài:** chọn chương → đọc đến cuối, học tối thiểu 7 phút → làm quiz → đạt ≥ 50% → ghi nhận tiến độ + XP.
1. **Thực hành SQL:** chọn CSDL/thử thách → soạn câu lệnh → chạy → so khớp kết quả đáp án → lưu thành tích + XP.
1. **Nộp lab:** sinh viên mở bài → chọn hình thức (text/tệp/link) → gửi → xem trạng thái "Đã nộp".
1. **Lộ trình:** chọn lộ trình mẫu hoặc tạo mới → đánh dấu từng chặng → kích hoạt → tổng kết cập nhật.
1. **Học nhóm:** tạo nhóm/mã mời → chat, chia sẻ bài giảng/SQL → @bot trả lời theo từ khoá (3NF, JOIN, khóa, ER).
1. **Giảng viên:** xem thống kê lớp → tìm/lọc sinh viên → tải bài giảng (tự chia mục + flashcard).
1. **Quản trị:** xem thống kê → tìm/lọc tài khoản → đổi vai trò (có chặn hạ quyền admin cuối cùng).

## 12. Kế hoạch triển khai (8 tuần)

| Tuần | Công việc chính | Kết quả |
|---|---|---|
| 1 | Khảo sát, chốt phạm vi, thiết kế CSDL & wireframe | Tài liệu đề xuất, lược đồ dữ liệu |
| 2 | Khung SPA, điều hướng view, CSS nền, đăng ký/đăng nhập | Bộ khung chạy được |
| 3 | 6 chương học liệu, quiz, sơ đồ động, ghi nhận tiến độ | Module học liệu |
| 4 | Engine SQL, 3 CSDL mẫu, 7 thử thách, công cụ ER | Module thực hành |
| 5 | Lab + nộp bài, lộ trình mẫu/cá nhân, tổng kết | Module luyện tập & lộ trình |
| 6 | Chat nhóm + @bot, xếp hạng, dashboard GV/Admin | Module cộng đồng & quản trị |
| 7 | OAuth, upload bài giảng + flashcard, hoàn thiện UI | Bản tích hợp |
| 8 | Kiểm thử, sửa lỗi, tài liệu, đóng gói demo | Bản phát hành 1.0 |

Phân công chi tiết theo tuần và theo module cho 03 thành viên nằm trong team-assignment.md.

## 13. Kiểm thử & tiêu chí nghiệm thu

### 13.1. Phạm vi kiểm thử

- **Chức năng:** đăng ký/đăng nhập, phân quyền, học/quiz, SQL, ER, lab, lộ trình, chat, upload, admin.
- **Phân quyền:** khách bị chặn khỏi chat/lộ trình/tổng kết/admin; lab chỉ student nộp; upload chỉ GV/Admin.
- **Dữ liệu:** tiến độ/XP cập nhật đúng; bài nộp lưu và tải lại được; xóa bài giảng đúng chủ sở hữu.
- **Giao diện:** responsive cơ bản, menu theo vai trò, thông báo lỗi rõ ràng.
- **Hai chế độ:** standalone không lỗi khi mở file://; server trả JSON đúng.

### 13.2. Tiêu chí nghiệm thu

- 6/6 chương hiển thị đầy đủ nội dung, sơ đồ, quiz.
- 7/7 thử thách SQL chấm đúng đáp án mẫu.
- 5/5 bài lab nộp được theo 3 hình thức.
- Ma trận quyền 4 vai trò đúng như screen-list.md.
- Chat gửi/nhận, tạo/join nhóm, @bot phản hồi.
- Giảng viên tải bài giảng và sinh viên xem được.
- Admin đổi vai trò thành công, không thể hạ quyền admin cuối cùng.
- Chạy ổn trên Chrome, Edge, Firefox bản mới.

## 14. Rủi ro & biện pháp

| Rủi ro | Mức độ | Biện pháp |
|---|---|---|
| Engine SQL JS không hỗ trợ đủ cú pháp | Trung bình | Giới hạn phạm vi câu hỏi; hiển thị gợi ý; ưu tiên chạy server |
| Cấu hình OAuth phức tạp | Trung bình | Tài liệu hoá OAUTH_SETUP.md; cho phép đăng nhập nội bộ |
| Build C++ phụ thuộc thư viện trên máy | Trung bình | Ghi rõ yêu cầu; cung cấp server.exe build sẵn |
| Mất dữ liệu ở chế độ standalone | Cao | Cảnh báo trong UI; khuyến nghị dùng server cho dữ liệu thật |
| Bảo mật chưa đủ mạnh (SHA-256 + salt tĩnh) | Trung bình | Nêu giới hạn; nâng cấp bcrypt/Argon2 nếu triển khai thật |
| Phình phạm vi (scope creep) | Cao | Chốt phạm vi 1.0; đưa ý tưởng mới vào backlog |
| Thiếu thời gian kiểm thử | Cao | Ưu tiên smoke test luồng chính; checklist nghiệm thu |

## 15. Hướng phát triển

- Chấm bài tự luận/SQL nâng cao, phát hiện đạo văn.
- Ngân hàng đề và quiz ngẫu nhiên theo độ khó.
- Đồng bộ đa thiết bị, xuất báo cáo PDF cho giảng viên.
- Phân quyền theo lớp/môn, nhiều giảng viên cùng lớp.
- HTTPS, rate limiting, audit log, backup định kỳ.
- Tích hợp LMS (Moodle/Google Classroom), thông báo email.

## 16. Kết luận

BNQ giải quyết khoảng trống giữa lý thuyết CSDL và thực hành SQL/ER bằng một nền tảng duy nhất, chạy được cả offline lẫn server, phục vụ đủ bốn vai trò. Bản 1.0 tập trung vào trải nghiệm học – luyện – theo dõi tiến độ; các hướng mở rộng về bảo mật, chấm điểm nâng cao và tích hợp LMS sẽ được ưu tiên ở giai đoạn tiếp theo.
