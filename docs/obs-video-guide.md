# HƯỚNG DẪN QUAY VIDEO OBS GIẢNG GIẢI (MỐC 4 — BTL-22 CSE122)

> **Mục tiêu chấm điểm:** Chứng minh sinh viên thực sự hiểu thiết kế, hiểu mã nguồn HTML/CSS/JS và có khả năng tự chỉnh sửa trực tiếp + commit lên GitHub.

---

## 1. Cài đặt OBS Studio chuẩn (Chỉ mất 3 phút)

1. Mở **OBS Studio** → vào **Settings → Output → Recording**:
   - **Recording Format:** `mp4` (hoặc `mkv` rồi vào *File → Remux Recordings* sang `.mp4` để không hỏng file nếu mất điện).
   - **Video Encoder:** `x264` hoặc `NVENC H.264`, Bitrate `3500–5000 Kbps`.
2. Vào **Settings → Video**:
   - **Base & Output Resolution:** `1920x1080` (hoặc `1280x720`), **FPS:** `30`.
3. Tạo **Scene** gồm 3 Sources bắt buộc:
   - **Display Capture** (quay toàn màn hình để chuyển mượt giữa Trình duyệt, Canva/Figma và VS Code).
   - **Video Capture Device** (Webcam đặt góc dưới bên phải, kích thước ~20% màn hình — **bắt buộc thấy rõ khuôn mặt**).
   - **Audio Input Capture** (Micro — nói thử kiểm tra thanh âm lượng nhảy xanh/vàng trước khi bấm *Start Recording*).

---

## 2. Quy tắc đặt tên file Video (Bắt buộc)

Format chuẩn: `SV<số>-<STT>-<ten-man-hinh>.mp4`

### Danh sách video của SV3 — Phạm Bích Ngọc (Admin + Tích hợp)
| Tên file chuẩn | Màn hình trình bày | Tệp code liên quan |
|---|---|---|
| `SV3-01-admin-dashboard.mp4` | Bảng điều khiển Admin | `pages/admin/admin-dashboard.html`, `css/pages-shared.css`, `js/pages-shared.js` |
| `SV3-02-admin-user-management.mp4` | Quản lý người dùng & phân quyền | `pages/admin/admin-user-management.html`, `js/api.js` |
| `SV3-03-admin-course-config.mp4` | Cấu hình khóa học, chương & dataset | `pages/admin/admin-course-config.html`, `db.json` |
| `SV3-04-arcade-and-ai-tutor.mp4` | *(Tùy chọn cộng điểm)* DataLesson Arcade & AI Tutor 7 bước | `css/games/arcade.css`, `js/modules/ai-tutor.js` |

### Danh sách tham khảo cho SV1 & SV2
- **SV1 (Nguyễn Thị Trà My):** `SV1-01-home.mp4`, `SV1-02-visitor-lesson-preview.mp4`, `SV1-03-visitor-topic-feedback.mp4`, `SV1-04-student-dashboard.mp4`, `SV1-05-student-er-diagram-editor.mp4`, `SV1-06-student-sql-playground.mp4`, `SV1-07-student-normalization-exercise.mp4`, `SV1-08-student-lesson-library.mp4`
- **SV2 (Nguyễn Thị Hải Ánh):** `SV2-01-teacher-dashboard.mp4`, `SV2-02-teacher-schema-builder.mp4`, `SV2-03-teacher-exercise-build.mp4`, `SV2-04-teacher-grading.mp4`, `SV2-05-teacher-class-analysis.mp4`

---

## 3. Kịch bản quay chuẩn cho mỗi video (4 – 6 phút / màn hình)

### Bước 1 — Giới thiệu (20 giây)
- Nói rõ: *"Xin chào thầy/cô, em là Phạm Bích Ngọc (SV3) thuộc nhóm BNQ — đề tài BTL-22 DataLesson. Trong video này em sẽ giảng giải màn hình `<tên màn hình>`."*

### Bước 2 — Giải thích thiết kế Canva/Figma (45 giây)
- Mở link thiết kế `https://canva.link/23esnnrvhrn9egr` (hoặc wireframe trong `design/mockups/`).
- Chỉ rõ bố cục: Thanh điều hướng vai trò (`dl-topbar`), khu vực KPI/bảng chính, hệ màu **Nâu – Đỏ – Vàng – Trắng**, và các trạng thái dữ liệu (`Loading`, `Empty`, `Success`, `Error`).

### Bước 3 — Giải thích code HTML / CSS / JS trong VS Code (1,5 – 2 phút)
- Mở file HTML tương ứng + `css/pages-shared.css` + `js/pages-shared.js` (hoặc `js/api.js`):
  - **HTML:** Chỉ cấu trúc semantic (`<header>`, `<main>`, `<section>`, `<form>`, `<table>`) và các ID gắn với JS.
  - **CSS:** Chỉ các biến màu `:root` trong `css/pages-shared.css` và media query responsive (`@media`).
  - **JS:** Giải thích hàm `DataLessonMock.load()` đọc từ `db.json` / `localStorage`, hàm render dữ liệu ra bảng và hàm xử lý sự kiện (duyệt/từ chối, tìm kiếm, lọc, đổi vai trò, lưu `DataLessonMock.save(db)`).

### Bước 4 — Demo chạy thực tế trên trình duyệt (1 phút)
- Mở trang qua Live Server (`http://127.0.0.1:5500/...`) hoặc bản Demo GitHub Pages.
- Thao tác trực tiếp:
  - **Admin Dashboard:** Bấm **Duyệt** / **Từ chối** 1 góp ý chủ đề → thấy trạng thái & số liệu KPI cập nhật ngay.
  - **User Management:** Gõ tìm kiếm, lọc theo vai trò, đổi vai trò 1 tài khoản, bấm **Vô hiệu hóa / Kích hoạt lại**.
  - **Course Config:** Thêm 1 chương mới hoặc đổi trạng thái `published / archived`, tải lại trang (F5) để chứng minh dữ liệu vẫn được lưu.
- Bật **DevTools (F12) → Toggle Device Toolbar** để cho thấy giao diện hiển thị gọn trên Mobile (`390px`).

### Bước 5 — Thực hiện 1 sửa đổi nhỏ tại chỗ & Commit chứng minh (1 – 1,5 phút) *(Bắt buộc!)*
Chọn 1 sửa đổi nhỏ rõ ràng cho mỗi video:
- **Video 1 (`admin-dashboard.html`):** Sửa dòng phụ đề hoặc thêm badge thống kê tổng số chương đang mở, lưu file (`Ctrl+S`), F5 trình duyệt cho thấy thay đổi ngay.
- **Video 2 (`admin-user-management.html`):** Đổi placeholder ô tìm kiếm rõ hơn (VD: `"Tìm theo họ tên, email hoặc username..."`) hoặc thêm bộ đếm số dòng đang lọc, lưu file, F5 kiểm chứng.
- **Video 3 (`admin-course-config.html`):** Thêm chú thích ngắn về định dạng dataset hoặc kiểm tra độ dài tên chương tối thiểu 5 ký tự, lưu file, F5 kiểm chứng.

Sau đó mở **Terminal trong VS Code** ngay trong video và chạy:
```powershell
git status
git add pages/admin/<file-vua-sua>.html
git commit -m "fix(admin): refine UI label and validation on <ten-man-hinh>"
git push origin dev
```
> **Lưu ý quan trọng:** Chỉ cho thấy dòng commit hash xuất hiện trên Terminal là đủ chứng minh hiểu và tự làm được!

---

## 4. Nộp minh chứng Video OBS lên LMS
1. Gom tất cả video `.mp4` vào 1 thư mục Google Drive / OneDrive (hoặc Playlist YouTube chế độ **Unlisted / Không công khai**).
2. Bật quyền **Anyone with the link can view (Bất kỳ ai có liên kết đều xem được)**.
3. Dán link thư mục Video + link Demo + link GitHub + link Figma vào ô minh chứng **Mốc 4** trên LMS.
