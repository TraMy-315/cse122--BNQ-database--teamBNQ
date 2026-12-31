# BẢNG KIỂM KÊ MÀN HÌNH BẮT BUỘC (SCREEN LIST) — BTL-22

> Quy tắc: Đủ 4 vai trò và 16 màn hình nền tảng theo yêu cầu đề tài **DataLesson**, kèm DataLesson Arcade (tone **Nâu – Đỏ – Vàng – Trắng**).

| # | Vai trò | Màn hình | Tệp HTML | CRUD / Trạng thái | Người phụ trách |
|---|---|---|---|---|---|
| 1 | Khách | Trang chủ | `index.html` | R | SV1 — Nguyễn Thị Trà My |
| 2 | Khách | Xem thử bài giảng | `pages/visitor/visitor-lesson-preview.html` | R | SV1 — Nguyễn Thị Trà My |
| 3 | Khách | Góp ý chủ đề | `pages/visitor/visitor-topic-feedback.html` | C/R — Đang chờ/Đã tiếp nhận | SV1 — Nguyễn Thị Trà My |
| 4 | Sinh viên | Bảng điều khiển SV | `pages/student/student-dashboard.html` | R | SV1 — Nguyễn Thị Trà My |
| 5 | Sinh viên | ER Diagram Editor | `pages/student/student-er-diagram-editor.html` | C/R/U — Lưu/Lưu nháp | SV1 — Nguyễn Thị Trà My |
| 6 | Sinh viên | SQL Playground | `pages/student/student-sql-playground.html` | C/R — Lịch sử truy vấn | SV1 — Nguyễn Thị Trà My |
| 7 | Sinh viên | Bài tập chuẩn hóa | `pages/student/student-normalization-exercise.html` | C/R/U — Nộp, Tiến/Lùi 1NF–BCNF | SV1 — Nguyễn Thị Trà My |
| 8 | Sinh viên | Thư viện bài giảng | `pages/student/student-lesson-library.html` | R — Flashcard & Đố nhanh | SV1 — Nguyễn Thị Trà My |
| 9 | Giảng viên | Bảng điều khiển GV | `pages/teacher/teacher-dashboard.html` | R | SV2 — Nguyễn Thị Hải Ánh |
| 10 | Giảng viên | Xây schema mẫu | `pages/teacher/teacher-schema-builder.html` | C/R/U — Lưu trữ | SV2 — Nguyễn Thị Hải Ánh |
| 11 | Giảng viên | Xây bài tập | `pages/teacher/teacher-exercise-build.html` | C/R/U/D — Vô hiệu hóa | SV2 — Nguyễn Thị Hải Ánh |
| 12 | Giảng viên | Chấm bài | `pages/teacher/teacher-grading.html` | R/U — Đang chờ/Đạt/Chưa đạt | SV2 — Nguyễn Thị Hải Ánh |
| 13 | Giảng viên | Phân tích lớp | `pages/teacher/teacher-class-analysis.html` | R | SV2 — Nguyễn Thị Hải Ánh |
| 14 | Quản trị viên | Bảng điều khiển Admin | `pages/admin/admin-dashboard.html` | R/U — Duyệt/Từ chối góp ý | SV3 — Phạm Bích Ngọc |
| 15 | Quản trị viên | Quản lý người dùng | `pages/admin/admin-user-management.html` | C/R/U/D — Phân quyền & Vô hiệu hóa | SV3 — Phạm Bích Ngọc |
| 16 | Quản trị viên | Cấu hình khóa học | `pages/admin/admin-course-config.html` | C/R/U — Chương, Dataset & Quyền | SV3 — Phạm Bích Ngọc |
| + | Mở rộng | DataLesson Arcade | `index.html#arcade` (`css/games/arcade.css`) | Gamification (Nâu–Đỏ–Vàng–Trắng) | Nhóm BNQ |

## Bao phủ trạng thái bắt buộc
- Đang tải (`Loading`), Rỗng (`Empty`), Thành công (`Success`), Lỗi (`Error`), Vô hiệu hóa (`Disabled`), Đang chờ (`Pending`), Bị từ chối (`Rejected`), Đạt/Chưa đạt (`Passed/Failed`), Lưu nháp/Lưu trữ (`Draft/Archived`).
