# DataLesson (BNQ) — Hệ thống Hỗ trợ Giảng dạy & Học tập môn Cơ sở dữ liệu (BTL-22 · CSE122)

Nền tảng Web Frontend đa vai trò (**Khách · Sinh viên · Giảng viên · Quản trị viên**) chuyên sâu cho môn **Cơ sở dữ liệu & SQL**, xây dựng chuẩn theo đề tài **BTL-22 (CSE122)**.

## Liên kết chính thức
- **Kho mã nguồn (GitHub):** https://github.com/TraMy-315/cse122--BNQ-database--teamBNQ
- **Thiết kế giao diện (Canva/Figma):** https://canva.link/23esnnrvhrn9egr (lưu tại `design/figma-link.txt` & `design/canva-link.txt`)
- **Bản Demo công khai (GitHub Pages):** https://tramy-315.github.io/cse122--BNQ-database--teamBNQ/ *(tự động triển khai từ nhánh `main` qua `.github/workflows/deploy-pages.yml`)*

---

## 1. Tính năng nổi bật (Mốc 1 – Mốc 4)
- **Đủ 16 màn hình theo 4 vai trò** (Khách, Sinh viên, Giảng viên, Quản trị viên) có điều hướng nhất quán & bao phủ đầy đủ trạng thái (`Loading`, `Empty`, `Success`, `Error`, `Disabled`, `Pending`, `Rejected`, `Passed/Failed`, `Draft/Archived`).
- **ER Diagram Editor** kéo–thả trực tiếp bằng SVG (`pages/student/student-er-diagram-editor.html`).
- **SQL Playground + Trợ lý AI Tutor 7 bước** (`pages/student/student-sql-playground.html`, `js/modules/ai-tutor.js`): chạy truy vấn `SELECT/JOIN/GROUP BY`, giải thích mệnh đề và quy trình AI Human-in-the-loop (`Input → Validation → Processing → Result → Explanation → Accept/Edit/Reject → Save`).
- **Mô phỏng Chuẩn hóa từng bước 1NF → 2NF → 3NF → BCNF** có tiến/lùi, tô màu thuộc tính phụ thuộc và nộp bài (`pages/student/student-normalization-exercise.html`).
- **Thư viện Bài giảng + Flashcard thuật ngữ + Đố nhanh** (`pages/student/student-lesson-library.html`).
- **DataLesson Arcade – Đấu trường tri thức** bảng màu **Nâu – Đỏ – Vàng – Trắng** (`index.html#arcade`, `css/games/arcade.css`).
- **Tầng Mock API chuẩn hóa (`js/api.js`, `js/main.js`, `js/pages-shared.js`, `db.json`)**: hỗ trợ đồng thời **JSON Server** (`http://localhost:3000`) và **LocalStorage fallback** chạy trực tiếp trên bản Demo tĩnh.

---

## 2. Phân công thành viên (Nhóm 3 sinh viên)

| Mã | Thành viên | Vai trò chính | Màn hình & Tệp phụ trách | Trách nhiệm chéo |
|---|---|---|---|---|
| **SV1** | **Nguyễn Thị Trà My** | Khách + Sinh viên | `index.html`, `pages/visitor/*`, `pages/student/*` | ER Editor, SQL Playground, JS/DOM tương tác & responsive |
| **SV2** | **Nguyễn Thị Hải Ánh** | Giảng viên | `pages/teacher/*` | Schema Builder, Bài tập, Chấm bài, Phân tích lớp, dữ liệu `db.json` & review PR |
| **SV3** | **Phạm Bích Ngọc** | Quản trị viên + Tích hợp | `pages/admin/*`, `css/pages-shared.css`, `js/pages-shared.js`, `css/games/arcade.css` | Hệ thống thiết kế & điều hướng, bao phủ trạng thái, báo cáo AI & triển khai Demo |

Chi tiết bảng công việc xem tại [docs/task-board.md](docs/task-board.md) và [docs/team-assignment.md](docs/team-assignment.md).

---

## 3. Cấu trúc kho mã nguồn

```text
BNQ/
├── README.md
├── index.html                                    # [1] Trang chủ & BNQ Hub hợp nhất
├── db.json                                       # Mock API chuẩn JSON Server (9+ entity & 4 bảng SQL mẫu)
├── .github/workflows/deploy-pages.yml            # Tự động deploy GitHub Pages khi merge vào main
├── docs/
│   ├── project-proposal.md                       # Đề xuất dự án (P1–P4, O1–O7)
│   ├── screen-list.md                            # Bảng kiểm kê đủ 16 màn hình bắt buộc
│   ├── team-assignment.md                        # Phân công nhóm 3 sinh viên
│   ├── task-board.md                             # Bảng công việc 5 cột
│   ├── ai-usage-report.md                        # Báo cáo sử dụng AI (Mốc 4)
│   └── obs-video-guide.md                        # Hướng dẫn quay video OBS giảng giải
├── design/
│   ├── figma-link.txt / canva-link.txt
│   └── mockups/
├── pages/
│   ├── visitor/                                  # [2] lesson-preview, [3] topic-feedback
│   ├── student/                                  # [4] dashboard, [5] er-editor, [6] sql-playground, [7] normalization, [8] lesson-library
│   ├── teacher/                                  # [9] dashboard, [10] schema-builder, [11] exercise-build, [12] grading, [13] class-analysis
│   └── admin/                                    # [14] dashboard, [15] user-management, [16] course-config
├── css/
│   ├── style.css / styles.css / responsive.css
│   ├── pages-shared.css                          # Stylesheet dùng chung cho 16 màn hình theo vai trò
│   └── games/arcade.css                          # Bảng màu DataLesson Arcade: Nâu – Đỏ – Vàng – Trắng
├── js/
│   ├── api.js                                    # MockAPI CRUD client (JSON Server / LocalStorage / Backend)
│   ├── main.js                                   # Điều phối ứng dụng, định tuyến 4 vai trò, toast & filter
│   ├── pages-shared.js                           # Điều hướng & Mock Store cho pages/*
│   ├── games/arcade.js                           # 4 trò chơi DataLesson Arcade
│   └── modules/
│       ├── er-editor.js                          # Sơ đồ trực quan & mô phỏng ER / Đại số quan hệ
│       ├── sql-playground.js                     # SQL Engine thuần JS trên trình duyệt
│       └── ai-tutor.js                           # Quy trình AI Tutor 7 bước (Human-in-the-loop)
└── backend/                                      # (Mở rộng) Backend C++20 + SQLite3
```

---

## 4. Hướng dẫn chạy dự án

### Cách 1: Chạy Frontend + Mock API (Khuyên dùng khi chấm bài / Demo)
1. Mở thư mục `BNQ/` bằng **VS Code** → cài tiện ích **Live Server** → chuột phải `index.html` → **Open with Live Server**.
2. *(Tùy chọn dùng JSON Server thật)* Chạy thêm lệnh:
   ```bash
   npx json-server --watch db.json --port 3000
   ```
   Toàn bộ dữ liệu mẫu (`users`, `courses`, `chapters`, `lessons`, `schemaBlueprints`, `sqlQueries`, `exercises`, `submissions`, `aiTutorLogs`, `topicFeedbacks`) được phục vụ tại `http://localhost:3000`. Khi mở trực tiếp trên trình duyệt hoặc GitHub Pages, hệ thống tự động fallback sang `db.json` + `localStorage`.

### Cách 2: Chạy Fullstack (BNQ LMS + SQLite)
- Chạy `run_bnq.bat` và truy cập `http://127.0.0.1:8080`.

---

## 5. Hướng dẫn triển khai Demo công khai (Mốc 4)
1. Merge nhánh `dev` ổn định vào nhánh `main`:
   ```bash
   git checkout main
   git pull origin main
   git merge --no-ff dev -m "release: merge dev into main for public demo"
   git push origin main
   ```
2. Trên GitHub → **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. Workflow `.github/workflows/deploy-pages.yml` sẽ tự động phát hành bản Demo tại `https://tramy-315.github.io/cse122--BNQ-database--teamBNQ/`.
4. Ngoài ra có thể triển khai nhanh bằng **Vercel** hoặc **Netlify** (chọn repo GitHub, Framework: `Other`, Build Command: để trống, Output Directory: `.`).
