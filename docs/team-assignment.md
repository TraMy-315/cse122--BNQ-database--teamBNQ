# PHÂN CÔNG NHIỆM VỤ NHÓM 3 SINH VIÊN (TEAM ASSIGNMENT) — BTL-22

- **Kho mã nguồn GitHub**: https://github.com/TraMy-315/cse122--BNQ-database--teamBNQ.git
- **Link thiết kế (Canva/Figma)**: https://canva.link/23esnnrvhrn9egr
- **Bảng công việc nhóm**: Xem chi tiết tại [docs/task-board.md](task-board.md)

| Mã | Thành viên | Vai trò chính | Màn hình & Tệp phụ trách | Trách nhiệm chéo |
|---|---|---|---|---|
| **SV1** | **Nguyễn Thị Trà My** | Khách + Sinh viên | `index.html`, `visitor-lesson-preview.html`, `visitor-topic-feedback.html`, `student-dashboard.html`, `student-er-diagram-editor.html`, `student-sql-playground.html`, `student-normalization-exercise.html`, `student-lesson-library.html` | ER Editor & SQL Playground (JS/DOM), giao diện dùng chung, responsive |
| **SV2** | **Nguyễn Thị Hải Ánh** | Giảng viên | `teacher-dashboard.html`, `teacher-schema-builder.html`, `teacher-exercise-build.html`, `teacher-grading.html`, `teacher-class-analysis.html` | Xây schema mẫu, tạo bài tập, chấm điểm, dữ liệu `db.json` & mock API, review PR |
| **SV3** | **Phạm Bích Ngọc** | Quản trị viên (Admin) + Tích hợp | `admin-dashboard.html`, `admin-user-management.html`, `admin-course-config.html`, DataLesson Arcade (`css/games/arcade.css`) | Hệ thống thiết kế & điều hướng, bao phủ trạng thái, nhất quán toàn dự án, phát hành |

## Quy trình Git & Lát cắt dọc bắt buộc
- Nhánh: `main` ← `dev` ← `feature/<role>-<scope>` (`feature/admin-ui`, `feature/teacher-pages`, `feature/student-pages`).
- Mỗi thành viên hoàn thành đủ chuỗi: *Mockup → HTML → CSS → JS → Mock Data → Responsive → Commit (Conventional Commits) → PR vào `dev`*.
