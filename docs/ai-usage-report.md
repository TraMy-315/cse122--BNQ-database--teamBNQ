# BÁO CÁO KHAI BÁO SỬ DỤNG AI (AI USAGE DISCLOSURE) — BTL-22 (CSE122)

- **Dự án:** DataLesson (BNQ) — Hệ thống Hỗ trợ Giảng dạy & Học tập môn Cơ sở dữ liệu
- **Kho mã nguồn:** https://github.com/TraMy-315/cse122--BNQ-database--teamBNQ
- **Thiết kế giao diện (Canva/Figma):** https://canva.link/23esnnrvhrn9egr
- **Nhóm thực hiện:** SV1 Nguyễn Thị Trà My · SV2 Nguyễn Thị Hải Ánh · SV3 Phạm Bích Ngọc

---

## 1. Các công cụ AI đã sử dụng

| Công cụ | Phạm vi hỗ trợ | Vai trò trong quy trình |
|---|---|---|
| **Antigravity / Gemini** | Rà soát cấu trúc BTL-22, chuẩn hóa `db.json`, gợi ý khung HTML/CSS/JS cho 16 màn hình, thiết kế tầng `MockAPI` và quy trình AI Tutor 7 bước | Trợ lý kỹ thuật, sinh khung ban đầu & gợi ý kiểm thử |
| **Canva AI / Design Tools** | Phác thảo layout, hệ màu **Nâu – Đỏ – Vàng – Trắng** và wireframe tổng thể | Hỗ trợ thiết kế UI/UX |

---

## 2. Các nhóm Prompt chính theo từng mốc

### Mốc 1 — Đề xuất, cấu trúc & thiết kế
1. *"Rà soát yêu cầu đề tài BTL-22 DataLesson và đối chiếu cấu trúc thư mục BNQ hiện có để lập danh sách đủ 16 màn hình theo 4 vai trò (Khách, Sinh viên, Giảng viên, Quản trị viên)."*
2. *"Xây dựng bảng phân công nhóm 3 sinh viên (SV1, SV2, SV3) theo lát cắt dọc và bảng công việc 5 cột."*

### Mốc 2 — HTML/CSS giao diện & Responsive
3. *"Tạo stylesheet dùng chung `css/pages-shared.css` và bộ khung semantic HTML cho 16 màn hình đúng tên tệp theo quy định đề tài."*
4. *"Đổi bảng màu khu vực DataLesson Arcade (`css/games/arcade.css`) sang chủ đạo Nâu – Đỏ – Vàng – Trắng và kiểm tra tương phản chữ trên desktop & mobile."*

### Mốc 3 — JavaScript tương tác, Mock API & AI mở rộng
5. *"Tạo bộ dữ liệu mẫu `db.json` đầy đủ các entity (`users`, `courses`, `chapters`, `lessons`, `schemaBlueprints`, `sqlQueries`, `exercises`, `submissions`, `aiTutorLogs`, `topicFeedbacks`) cùng 4 bảng SQL mẫu (`students`, `courses`, `enrollments`, `grades`)."*
6. *"Xây dựng tầng xử lý `js/api.js`, `js/main.js`, `js/pages-shared.js` hỗ trợ CRUD đầy đủ với JSON Server và LocalStorage fallback."*
7. *"Xây dựng module `js/modules/ai-tutor.js` tuân thủ đúng quy trình 7 bước: Input → Validation → Processing → Result → Explanation → Accept/Edit/Reject → Save."*

### Mốc 4 — Kiểm thử, báo cáo & triển khai Demo
8. *"Lập quy trình kiểm thử đầu-cuối cho 4 vai trò, hoàn thiện `README.md`, hướng dẫn quay video OBS giảng giải và workflow triển khai GitHub Pages."*

---

## 3. Đối chiếu phần AI sinh vs Phần nhóm tự chỉnh sửa & kiểm chứng

| Hạng mục | Phần AI hỗ trợ sinh ban đầu | Phần nhóm tự chỉnh sửa & kiểm chứng |
|---|---|---|
| **Dữ liệu mẫu `db.json`** | Khung JSON các entity chính | Nhóm tự đối chiếu giáo trình CSDL (Chương 1–6), bổ sung bài tập ER/SQL/Chuẩn hóa và dữ liệu tiếng Việt thực tế |
| **Giao diện 16 màn hình (`pages/*`)** | Khung bố cục HTML/CSS cơ bản | Từng thành viên (SV1, SV2, SV3) tự chỉnh sửa đường dẫn CSS/JS, căn chỉnh responsive, kiểm tra toàn bộ trạng thái (`Loading`, `Empty`, `Success`, `Error`, `Disabled`, `Pending`, `Rejected`, `Passed/Failed`) |
| **ER Diagram Editor & SQL Playground** | Khung SVG kéo-thả & parser SQL mẫu | Nhóm tự kiểm thử trực tiếp các câu lệnh `SELECT`, `JOIN`, `WHERE`, `GROUP BY`, `ORDER BY`, kiểm tra lưu lịch sử vào `localStorage` |
| **Mô phỏng Chuẩn hóa 1NF → BCNF** | Cấu trúc dữ liệu từng bước | Nhóm tự kiểm tra đúng lý thuyết phụ thuộc hàm, khóa ghép, phụ thuộc bộ phận & bắc cầu, thêm chức năng nộp bài lưu vào `submissions` |
| **Tầng `js/api.js`, `js/main.js`, `ai-tutor.js`** | Khung hàm CRUD & stepper 7 bước | Nhóm kiểm chứng tất cả 7 bước AI Tutor (nhập ngắn bị báo lỗi Validation, chặn `DROP TABLE`, chọn Chấp nhận/Sửa/Từ chối và kiểm tra lưu `aiTutorLogs`) |
| **Quản trị viên (`pages/admin/*`)** | Khung bảng KPI & quản lý tài khoản | SV3 tự chỉnh luồng duyệt/từ chối góp ý, đổi vai trò, vô hiệu hóa tài khoản, cấu hình chương & tách gọn sang `css/pages-shared.css` |

---

## 4. Phương pháp kiểm chứng & Nhật ký kiểm thử (Checklist)

Nhóm đã tự kiểm chứng thủ công trên trình duyệt (Chrome/Edge) ở cả màn hình Desktop (`1366×768`) và Mobile (`390×844`):
- [x] **Khách (`visitor`)**: Xem thử bài giảng chuẩn hóa, gửi góp ý chủ đề mới (validation tối thiểu ký tự) → lưu trạng thái `pending` và hiển thị ngay trong danh sách.
- [x] **Sinh viên (`student`)**:
  - Kéo-thả thực thể trong `student-er-diagram-editor.html` và lưu nháp/lưu chính thức.
  - Chạy đủ 3 truy vấn mẫu và truy vấn tự viết trong `student-sql-playground.html`, xem giải thích từng mệnh đề.
  - Chạy trọn vẹn **7 bước AI Tutor** (`Input → Validation → Processing → Result → Explanation → Accept/Edit/Reject → Save`), xác nhận dữ liệu lưu vào `aiTutorLogs`.
  - Tiến/lùi 4 bước chuẩn hóa `1NF → 2NF → 3NF → BCNF` và nộp bài tập trong `student-normalization-exercise.html`.
  - Lật Flashcard và làm Đố nhanh trong `student-lesson-library.html`.
- [x] **Giảng viên (`teacher`)**: Tạo/cập nhật Schema mẫu, thêm/sửa/vô hiệu hóa bài tập, chấm bài `pending → passed/failed` kèm điểm & nhận xét, xem biểu đồ phân tích lớp.
- [x] **Quản trị viên (`admin`)**: Xem KPI tổng quan, duyệt/từ chối góp ý từ Khách, tìm kiếm/lọc/đổi vai trò/vô hiệu hóa người dùng, cấu hình chương học & dataset mẫu.
- [x] **DataLesson Arcade (`index.html#arcade`)**: Kiểm tra hiển thị tone màu Nâu – Đỏ – Vàng – Trắng và chơi thử các mini-game.

---

## 5. Minh bạch tính năng Mock vs Backend thật
- **Chế độ Mock API / Demo công khai (mặc định trên GitHub Pages / Vercel / Netlify)**: Toàn bộ 16 màn hình đọc dữ liệu khởi tạo từ `db.json` và lưu thay đổi CRUD vào `localStorage` (`datalesson_btl22_store_v1`), hoặc kết nối trực tiếp **JSON Server** (`npx json-server --watch db.json --port 3000`).
- **Chế độ Backend mở rộng (tùy chọn khi chạy local)**: Khởi chạy `run_bnq.bat` (`backend/server.exe`) để dùng Backend C++20 + SQLite (`backend/bnq_app.db`).
