# Phân công thành viên & kế hoạch thực hiện — BNQ

> Tài liệu quy định ai làm gì trong dự án BNQ (nhóm 03 thành viên). Mã TV1–TV3 được dùng lại trong screen-list.md ở cột "Người phụ trách". Trước khi nộp, thay các ô ___ bằng họ tên, MSSV và liên hệ thật.

## 1. Quy ước

| Ký hiệu | Ý nghĩa |
|---|---|
| Owner (O) | Người chịu trách nhiệm chính, hoàn thành và bàn giao hạng mục |
| Support (S) | Người phối hợp, review hoặc hỗ trợ khi cần |
| TV1–TV3 | Mã thành viên, ánh xạ sang tên thật ở mục 2 |
| screen-list.md | Danh sách màn hình chi tiết + owner từng màn hình |

## 2. Thành viên & vai trò

| Mã | Họ và tên | MSSV | Vai trò | Phụ trách chính |
|---|---|---|---|---
| TV1 | Nguyễn Thị Trà My | 2552161057 | Nhóm trưởng · Backend & Hạ tầng | server.cpp, auth/session/OAuth, SQLite schema, chat bot, upload, build
| TV2 | Phạm Bích Ngọc | 2551261060 | Frontend & UX | index.html, app.js, styles.css, router/view, đa số màn hình UI | ___ |
| TV3 | Nguyễn Thị Hải Ánh | 2551260988 | Nội dung & Dữ liệu · QA/Tài liệu | js/data.js, js/sql-engine.js, diagrams.js, CSDL mẫu, slide/quiz/lab/challenge; kiểm thử, tài liệu, demo | ___ |

### Trách nhiệm chéo

- **TV1 + TV2:** thống nhất hợp đồng API (request/response) trước khi làm UI.
- **TV3 + TV2:** thống nhất cấu trúc dữ liệu chương/quiz/challenge để render.
- **TV3 kiểm thử và review** trước khi merge vào nhánh chính; có quyền chặn phát hành nếu checklist nghiệm thu chưa đạt.
- Cả nhóm cùng soát đáp án quiz/lab/SQL trước khi chốt.

## 3. Phân công theo module

| Module | Phạm vi mã nguồn | Owner | Support | Ghi chú |
|---|---|---|---|---|
| Khung ứng dụng & điều hướng | index.html, app.js (router, switchView, render chung), styles.css | TV2 | TV3 | Nền tảng cho mọi màn hình |
| Xác thực & phiên | server.cpp (register/login/logout, session, crypto_utils.hpp), #authModal | TV1 | TV2 | Gồm OAuth Google/GitHub/Microsoft |
| OAuth & cấu hình | server.cpp (routes /auth/*), OAUTH_SETUP.md | TV1 | TV3 | Cần kiểm thử callback |
| Học liệu 6 chương | js/data.js (chapters, quiz), app.js (renderLectures), diagrams.js | TV3 | TV2 | Nội dung bám slide Chương 1–6 |
| Flashcard & bài giảng tải lên | server.cpp (/api/lectures/*), app.js (renderMyLectures) | TV1 | TV3, TV2 | Tự chia mục + sinh flashcard |
| Thực hành SQL | js/sql-engine.js, js/data.js (schemas, sampleDbs, sqlChallenges), app.js (renderSqlWorkbench), server.cpp (/api/sql/run) | TV3 | TV1, TV2 | Engine JS + SQLite sandbox server |
| Công cụ ER | app.js (renderErModel), index.html (#view-er) | TV2 | TV3 | Lưu localStorage, xuất SQL |
| Bài lab & nộp bài | app.js (renderLabs, modal nộp), server.cpp (/api/labs/*) | TV2 | TV1 | 3 hình thức nộp |
| Lộ trình học | app.js (renderRoadmaps, modal tạo), server.cpp (/api/roadmaps/*), js/data.js (preset) | TV2 | TV1, TV3 | Mẫu + cá nhân |
| Tổng kết & XP/streak | app.js (renderSummary, renderStudentDashboard), server.cpp (/api/progress/toggle) | TV2 | TV1 | Điều kiện 7 phút + đọc hết bài |
| Chat nhóm & @bot | server.cpp (chat routes, generate_bot_reply), app.js (renderChatGroups, loadChatMessages), index.html (#view-chat) | TV1 | TV2 | Poll 3 giây/lần |
| Dashboard giảng viên | server.cpp (/api/lecturer/overview), app.js (loadLecturerDashboard) | TV2 | TV1 | Bảng + tìm/lọc sinh viên |
| Dashboard quản trị | server.cpp (/api/admin/users, role), app.js (loadAdminUsers) | TV1 | TV2 | Chặn hạ quyền admin cuối |
| Xếp hạng | server.cpp (/api/leaderboard), app.js (loadLeaderboard) | TV2 | TV1 | Top 20 theo XP |
| Hồ sơ cá nhân | app.js (renderProfile), server.cpp (/api/profile/update) | TV2 | TV1 | Họ tên/email |
| Tìm kiếm & tiện ích | app.js (global search, toast), index.html | TV2 | TV3 | Tìm bài giảng/SQL/khái niệm |
| Đóng gói & build | build.bat, server.exe, bnq_app.db khởi tạo | TV1 | TV3 | Windows MinGW-w64 |
| Kiểm thử & tài liệu | docs/*, checklist QA, kịch bản demo | TV3 | Cả nhóm | Chặn phát hành nếu thiếu |

## 4. Phân công theo màn hình (tóm tắt)

Chi tiết đầy đủ nằm trong screen-list.md. Bảng dưới là ánh xạ nhanh owner:

| Nhóm màn hình | Owner | Support |
|---|---|---|
| Trang chủ, Tổng quan SV, Hồ sơ, Lộ trình, Lab, ER, Tổng kết, Xếp hạng, Dashboard GV | TV2 | TV1/TV3 tuỳ màn hình |
| Bài giảng BNQ, tab Bài giảng giảng viên (nội dung + PDF) | TV3 | TV2 |
| Thực hành SQL (engine + 7 thử thách + 3 CSDL) | TV3 | TV2, TV1 |
| Chat nhóm, Tổng quan quản trị, Modal xác thực, Modal dán bài giảng | TV1 | TV2 |
| Modal nộp lab, Modal tạo lộ trình, Modal tạo nhóm, Modal xem PDF | TV2 | TV1/TV3 |
| Nội dung quiz/lab/challenge/sơ đồ | TV3 | TV1/TV2 (soát chéo) |
| Kiểm thử toàn bộ màn hình | TV3 | Cả nhóm |

## 5. Kế hoạch theo tuần (WBS)

| Tuần | Hạng mục | Owner | Sản phẩm bàn giao |
|---|---|---|---|
| 1 | Khảo sát, chốt phạm vi, thiết kế CSDL, wireframe | TV1 (điều phối), cả nhóm | project-proposal.md, lược đồ dữ liệu, wireframe |
| 2 | Khung SPA + router + CSS nền | TV2 | Điều hướng 13 view, layout cơ bản |
| 2 | Schema SQLite + API bootstrap + auth nội bộ | TV1 | Đăng ký/đăng nhập/session chạy được |
| 3 | Nội dung 6 chương + 23 quiz + sơ đồ động | TV3 | data.js, diagrams.js hoàn chỉnh |
| 3 | Render bài giảng, quiz, ghi nhận tiến độ | TV2 | renderLectures, gọi /api/progress/toggle |
| 4 | Engine SQL + 3 CSDL + 7 thử thách | TV3 | sql-engine.js, dữ liệu challenge |
| 4 | SQL workbench UI (tab, editor, kết quả) | TV2 | #view-sql hoạt động |
| 4 | ER editor + xuất SQL | TV2 | #view-er hoạt động |
| 5 | Lab + modal nộp 3 hình thức | TV2 (UI), TV1 (API) | #view-lab, /api/labs/submit |
| 5 | Lộ trình mẫu + cá nhân + tổng kết | TV2 | #view-roadmap, #view-summary |
| 6 | Chat nhóm + @bot | TV1 (API), TV2 (UI) | #view-chat, bot phản hồi |
| 6 | Dashboard GV + Admin + phân quyền | TV2 (GV), TV1 (Admin) | 2 dashboard, đổi vai trò |
| 7 | Upload bài giảng + flashcard | TV1 | /api/lectures/upload, tab "Bài giảng của tôi" |
| 7 | OAuth 3 nhà cung cấp + cấu hình | TV1 | Callback PKCE, OAUTH_SETUP.md |
| 7 | Rà soát UI responsive, tìm kiếm, toast | TV2 | Bản UI hoàn thiện |
| 8 | Kiểm thử chức năng + phân quyền + 2 chế độ | TV3 | Báo cáo test, danh sách lỗi |
| 8 | Sửa lỗi, đóng gói, tài liệu, kịch bản demo | Cả nhóm | Bản 1.0 + bộ tài liệu Markdown |

Mốc kiểm soát: cuối tuần 4 (demo phần học + SQL), cuối tuần 6 (demo chat + dashboard), cuối tuần 8 (demo tổng).

## 6. Quy trình cộng tác

### 6.1. Git & nhánh

- Nhánh chính: main (luôn chạy được).
- Nhánh tính năng: feat/<module>-<mô-tả>, ví dụ feat/sql-challenge-checker.
- Nhánh sửa lỗi: fix/<mô-tả>, tài liệu: docs/<mô-tả>.
- Mỗi thay đổi đi qua pull request và cần ít nhất 1 reviewer (không tự merge PR của mình).

### 6.2. Commit message

```
<type>(<scope>): <mô tả ngắn>

type: feat | fix | docs | refactor | test | chore
scope: auth | lectures | sql | er | lab | roadmap | chat | lecturer | admin | ui
```

Ví dụ: feat(chat): thêm phản hồi @bot cho câu hỏi 3NF

### 6.3. Review checklist

- Chạy được ở cả standalone và server (nếu thay đổi ảnh hưởng).
- Không phá vỡ phân quyền 4 vai trò.
- Không lộ secret/OAuth client secret trong mã.
- Dữ liệu mẫu/đáp án quiz, lab, SQL vẫn đúng.
- Cập nhật tài liệu nếu thay đổi API/hành vi.

### 6.4. Quản lý công việc

- Mỗi hạng mục là một issue với nhãn: module:*, priority:*, owner:*.
- Trạng thái: Todo → In Progress → Review → Done.
- Lỗi phát hiện khi test ghi kèm: màn hình, vai trò, bước tái hiện, ảnh chụp.

## 7. Definition of Done (DoD)

Một hạng mục chỉ được coi là hoàn thành khi:

1. Chức năng chạy đúng luồng chính và các trường hợp biên đã liệt kê.
1. Phân quyền đúng với screen-list.md.
1. Không có lỗi console nghiêm trọng; thông báo lỗi thân thiện.
1. Đã được review bởi ít nhất 1 thành viên khác.
1. Tài liệu/hướng dẫn liên quan được cập nhật.
1. TV3 xác nhận đạt checklist kiểm thử tương ứng.

## 8. Họp & báo cáo

| Hoạt động | Tần suất | Nội dung |
|---|---|---|
| Stand-up ngắn | 2–3 lần/tuần (15 phút) | Đã làm, sẽ làm, đang vướng |
| Review tiến độ | Cuối mỗi tuần | Demo hạng mục, cập nhật issue |
| Họp mốc | Cuối tuần 4, 6, 8 | Nghiệm thu phần, chốt phát hành |
| Kênh liên lạc | ___ (Zalo/Discord/Teams) | Trao đổi hằng ngày, ghim tài liệu |

## 9. Bảng theo dõi tiến độ

| Hạng mục | Owner | Hạn | Trạng thái | Ghi chú |
|---|---|---|---|---|
| Khung SPA + router | TV2 | Tuần 2 | Chưa bắt đầu |  |
| Auth nội bộ + session | TV1 | Tuần 2 | Chưa bắt đầu |  |
| Học liệu 6 chương + quiz | TV3 | Tuần 3 | Chưa bắt đầu |  |
| SQL engine + 7 thử thách | TV3 | Tuần 4 | Chưa bắt đầu |  |
| ER editor | TV2 | Tuần 4 | Chưa bắt đầu |  |
| Lab + nộp bài | TV2/TV1 | Tuần 5 | Chưa bắt đầu |  |
| Lộ trình + tổng kết | TV2 | Tuần 5 | Chưa bắt đầu |  |
| Chat + @bot | TV1/TV2 | Tuần 6 | Chưa bắt đầu |  |
| Dashboard GV + Admin | TV2/TV1 | Tuần 6 | Chưa bắt đầu |  |
| Upload bài giảng + flashcard | TV1 | Tuần 7 | Chưa bắt đầu |  |
| OAuth 3 nhà cung cấp | TV1 | Tuần 7 | Chưa bắt đầu |  |
| Kiểm thử & đóng gói | TV3 | Tuần 8 | Chưa bắt đầu |  |
