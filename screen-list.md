# Bảng kiểm kê màn hình theo vai trò — BNQ

> Tài liệu liệt kê **đầy đủ màn hình, hộp thoại và quyền truy cập** của 4 vai trò: **Khách → Sinh viên → Giảng viên → Quản trị viên**, kèm **người phụ trách**.
>
> - Mã `TV1`–`TV3` ánh xạ sang thành viên thật tại [team-assignment.md](team-assignment.md).
> - Màn hình chính là các `<section class="view">` trong `static/index.html`; hộp thoại là các `.modal-overlay`.
> - Trạng thái phản ánh mức độ hoàn thiện của **bản demo hiện tại**, không thay thế kết quả kiểm thử.

---

## 1. Quy ước & chú thích

### 1.1. Ký hiệu quyền

| Ký hiệu | Ý nghĩa |
|---|---|
| ✅ | Truy cập đầy đủ, thực hiện được mọi thao tác của màn hình |
| 👁 | Chỉ xem; thao tác ghi (nộp bài, tải lên...) bị chặn |
| 🔒 | Yêu cầu đăng nhập; khách không thấy/không vào được |
| — | Không hiển thị trên menu và không thuộc luồng của vai trò |
| (ẩn) | Có quyền ở tầng API/nghiệp vụ nhưng **không có mục menu** |

### 1.2. Ký hiệu trạng thái

| Ký hiệu | Ý nghĩa |
|---|---|
| ✅ | Đã triển khai trong mã nguồn |
| 🟡 | Đã có nhưng cần QA/hoàn thiện |
| ⚪ | Chưa có, thuộc kế hoạch |

### 1.3. Tổng hợp số lượng

| Nhóm | Số lượng |
|---|---|
| View chính (`#view-*`) | **13** |
| Hộp thoại dùng chung (`.modal-overlay`) | **6** |
| Thành phần dùng chung tiêu biểu | **9** |
| Màn hình Khách truy cập | 6 view + 1 tab phụ + 2 hộp thoại |
| Màn hình Sinh viên truy cập | 11 view + 4 hộp thoại |
| Màn hình Giảng viên truy cập | 7 view + 3 hộp thoại |
| Màn hình Admin truy cập | 8 view + 2 hộp thoại |

---

## 2. Bảng kiểm kê tổng hợp (ma trận vai trò)

| # | Màn hình | View ID | Khách | SV | GV | Admin | Người phụ trách | Ghi chú |
|---|---|---|---|---|---|---|---|---|
| 1 | Trang chủ | `view-home` | ✅ | ✅ | ✅ | ✅ | TV2 | Vào được qua logo BNQ với mọi vai trò |
| 2 | Tổng quan Sinh viên | `view-dashboard` | — | ✅ | — | — | TV2 | Có sidebar điều hướng riêng |
| 3 | Trang cá nhân | `view-profile` | 🔒 | ✅ | ✅ | ✅ | TV2 | Sửa họ tên, email |
| 4 | Bài giảng CSDL | `view-lectures` | ✅ | ✅ | ✅ | ✅ | TV3 | 2 tab: BNQ và bài giảng giảng viên |
| 5 | Lộ trình học | `view-roadmap` | 🔒 | ✅ | — | — | TV2 | Mẫu + tự tạo |
| 6 | Bài tập & Thực hành | `view-lab` | 👁 | ✅ | — | 👁 | TV2 | Chỉ SV được nộp bài |
| 7 | Thực hành SQL | `view-sql` | ✅ | ✅ | ✅ | ✅ | TV3 | 7 thử thách, 3 CSDL mẫu |
| 8 | Mô hình ER | `view-er` | ✅ | ✅ | ✅ | ✅ | TV2 | Lưu localStorage, xuất SQL |
| 9 | Tổng kết tiến độ | `view-summary` | 🔒 | ✅ | — | — | TV2 | KPI + ước tính điểm QT |
| 10 | Trò chuyện nhóm | `view-chat` | 🔒 | ✅ | ✅ | — | TV1 | Có trợ lý `@bot` |
| 11 | Bảng xếp hạng | `view-rank` | ✅ | ✅ | — | ✅ | TV2 | Top 20 theo XP |
| 12 | Tổng quan Giảng viên | `view-lecturer` | — | — | ✅ | (ẩn) | TV2 | Admin gọi được API GV, không có menu |
| 13 | Tổng quan Quản trị | `view-admin` | — | — | — | ✅ | TV1 | Ẩn hoàn toàn ở chế độ standalone |

---

## 3. Chi tiết theo từng vai trò

### 3.1. KHÁCH (chưa đăng nhập)

Khách xem và thực hành được các nội dung công khai; các chức năng cần lưu danh tính sẽ nhắc đăng nhập.

| Mã | Màn hình | View ID | Mục đích | Nội dung & thao tác chính | Giới hạn | Phụ trách | Trạng thái |
|---|---|---|---|---|---|---|---|
| K-01 | Trang chủ | `view-home` | Giới thiệu nền tảng, dẫn vào học | Hero + ảnh mèo SQL, 3 lợi ích, 4 thẻ tính năng, thống kê nhanh, **thẻ đăng nhập nghiêng** (form đăng nhập nhanh), CTA "Bắt đầu học" | Nút "Xem lộ trình"/"Tải bài giảng" bị ẩn | TV2 | ✅ |
| K-02 | Bài giảng BNQ | `view-lectures` → tab BNQ | Đọc 6 chương | Sidebar chương; bài đọc (mục tiêu, ví dụ, sơ đồ động, ghi nhớ), **quiz 23 câu**, nút mở slide PDF gốc | XP quiz gắn phiên khách; không vào tổng kết | TV3 | ✅ |
| K-03 | Bài giảng giảng viên | `view-lectures` → tab GV | Xem bài giảng do GV chia sẻ | Danh sách bài giảng, đọc từng mục, **flashcard lật thẻ** | Chỉ hiện tab khi đã có bài giảng GV | TV3 | ✅ |
| K-04 | Bài tập & Thực hành | `view-lab` | Xem đề lab theo chương | 5 thẻ bài tập: chương, mô tả, câu hỏi, nút "Nộp bài" | 👁 Bấm nộp → nhắc đăng nhập tài khoản sinh viên | TV2 | ✅ |
| K-05 | Thực hành SQL | `view-sql` | Luyện SQL công khai | Chọn CSDL (`QLHangHoa`, `QLSV`, `COMPANY`), 7 thử thách, editor nhiều tab, Chạy/Xuất/Nhập/Cấu trúc/Gợi ý, bảng kết quả | "Gửi vào trò chuyện nhóm" yêu cầu đăng nhập | TV3 | ✅ |
| K-06 | Mô hình ER | `view-er` | Vẽ ER cơ bản | Thêm thực thể/thuộc tính/khóa chính, liên kết + lực lượng 1:1/1:N/N:M, canvas, xuất SQL, tải `.sql`, mở trong SQL | Lưu tự động trên trình duyệt hiện tại | TV2 | ✅ |
| K-07 | Bảng xếp hạng | `view-rank` | Xem top học viên | Top 20 theo XP, số chương và bài SQL hoàn thành | Không có thao tác ghi | TV2 | ✅ |
| K-08 | Hộp thoại Đăng nhập/Đăng ký | `#authModal` | Xác thực tài khoản | 2 tab Đăng nhập/Đăng ký; OAuth Google/GitHub/Microsoft; chọn vai trò khi đăng ký (SV/GV); ghi nhớ tài khoản; "Tiếp tục với tư cách khách" | OAuth cần chạy server | TV1 | ✅ |

**Hộp thoại phụ:** K-09 — Xem PDF slide gốc (`#pdfViewerModal`) — tải xuống/mở tab mới — TV2.

> Thành phần dùng chung khách thấy: thanh điều hướng, menu chức năng toàn cục, ô tìm kiếm toàn cục + dropdown, toast thông báo.

---

### 3.2. SINH VIÊN (student)

Sinh viên có đầy đủ công cụ học – luyện – theo dõi tiến độ; là vai trò duy nhất được **nộp bài lab**.

| Mã | Màn hình | View ID | Mục đích | Nội dung & thao tác chính | Phụ trách | Trạng thái |
|---|---|---|---|---|---|---|
| S-01 | Trang chủ | `view-home` | Điểm vào | Thẻ tiến độ cá nhân (XP, streak), CTA học tiếp, thẻ tính năng | TV2 | ✅ |
| S-02 | Tổng quan Sinh viên | `view-dashboard` | Bảng điều khiển học tập | 4 KPI (chương, bài SQL, chuỗi học, XP), nhiệm vụ tiếp theo (chương/SQL kế tiếp), shortcut tới Lab/ER/Tổng kết/Xếp hạng, sidebar 10 mục | TV2 | ✅ |
| S-03 | Trang cá nhân | `view-profile` | Quản lý tài khoản | Avatar, vai trò; sửa họ tên/email; thống kê XP, streak, chương đã học, bài SQL | TV2 | ✅ |
| S-04 | Bài giảng BNQ | `view-lectures` | Học lý thuyết | 6 chương; quiz; điều kiện nhận XP: học ≥ 7 phút + đọc hết bài + đạt ≥ 50% | TV3 | ✅ |
| S-05 | Bài giảng giảng viên | `view-lectures` → tab GV | Học tài liệu GV chia sẻ | Đọc bài, flashcard; tab hiện khi có dữ liệu | TV3 | ✅ |
| S-06 | Lộ trình học | `view-roadmap` | Cá nhân hóa lộ trình | 2 lộ trình mẫu (45 tiết, 7 ngày), lộ trình cá nhân, đánh dấu chặng, kích hoạt, xóa lộ trình tự tạo | TV2 | ✅ |
| S-07 | Bài tập & Thực hành | `view-lab` | Luyện tập theo chương | 5 bài lab; trạng thái "Đã nộp"; tải tệp đã nộp; mở link bài làm | TV2 | ✅ |
| S-08 | Hộp thoại Nộp bài | `#labSubmissionModal` | Nộp bài lab | 3 hình thức: văn bản / tệp ≤ 2 MB (PDF, DOC, ZIP, ảnh, SQL, TXT, MD) / liên kết; sửa bài đã nộp | TV2 (API: TV1) | ✅ |
| S-09 | Thực hành SQL | `view-sql` | Luyện SQL + nhận XP | Như khách + lưu thành tích thử thách, chia sẻ câu lệnh vào chat nhóm | TV3 | ✅ |
| S-10 | Mô hình ER | `view-er` | Thiết kế ER | Tạo mô hình, xuất lược đồ SQL, mở trong SQL workbench | TV2 | ✅ |
| S-11 | Tổng kết tiến độ | `view-summary` | Đánh giá kết quả | Tiến độ tổng thể, chương đã học, SQL đã giải, **ước tính điểm quá trình**, mức nắm vững từng chương, gợi ý bước tiếp theo, công thức điểm môn học | TV2 | ✅ |
| S-12 | Trò chuyện nhóm | `view-chat` | Học nhóm | Danh sách nhóm, nhập mã mời để vào nhóm, khung tin nhắn, đính kèm bài giảng, gửi tin, `@bot` trả lời, tự làm mới 3 giây | TV1 | ✅ |
| S-13 | Hộp thoại Tạo nhóm | `#createGroupModal` | Lập nhóm học | Tên nhóm, chủ đề, mô tả → tạo và nhận mã mời | TV2 (API: TV1) | ✅ |
| S-14 | Bảng xếp hạng | `view-rank` | Thi đua | Top 20 theo XP | TV2 | ✅ |
| S-15 | Hộp thoại Tạo lộ trình | `#customRoadmapModal` | Thiết kế lộ trình | Tên, mục tiêu, số tuần (1–24), chọn chặng từ bài giảng/SQL/bài tự tải | TV2 | ✅ |

**Hộp thoại phụ:** S-16 — Xem PDF slide gốc (`#pdfViewerModal`) — TV2.

> Sinh viên **không** thấy tab "Bài giảng của tôi" (không có quyền upload) và **không** thấy menu Giảng viên/Quản trị.

---

### 3.3. GIẢNG VIÊN (lecturer)

Giảng viên tập trung vào giảng dạy: theo dõi lớp, quản lý sinh viên và tải học liệu riêng.

| Mã | Màn hình | View ID | Mục đích | Nội dung & thao tác chính | Phụ trách | Trạng thái |
|---|---|---|---|---|---|---|
| L-01 | Trang chủ | `view-home` | Điểm vào | Thẻ tiến độ; CTA riêng **"Tải bài giảng của bạn"** | TV2 | ✅ |
| L-02 | Tổng quan Giảng viên | `view-lecturer` | Quản lý lớp học | 4 KPI (sinh viên, đang học, lượt hoàn thành SQL, bài giảng của tôi); 3 thẻ hành động (Quản lý SV, Nhóm chat, Kho bài giảng); bảng sinh viên (chương, SQL, XP, trạng thái) + tìm kiếm + lọc "đã bắt đầu/chưa có tiến độ" + làm mới | TV2 (API: TV1) | ✅ |
| L-03 | Bài giảng BNQ | `view-lectures` | Tra cứu học liệu | Đọc 6 chương, sơ đồ, quiz, PDF | TV3 | ✅ |
| L-04 | Bài giảng của tôi | `view-lectures` → tab GV | Quản lý học liệu riêng | Vùng kéo-thả tải tệp (PDF/MD/TXT/HTML), dán nội dung, dùng mẫu Markdown; danh sách bài đã tải; đọc bài + flashcard; xóa bài của mình | TV1 (UI: TV2) | ✅ |
| L-05 | Hộp thoại Dán bài giảng | `#pasteLectureModal` | Tạo bài không cần tệp | Tên bài + nội dung Markdown → tạo mục học & flashcard | TV1 (UI: TV2) | ✅ |
| L-06 | Trò chuyện nhóm | `view-chat` | Trao đổi lớp/nhóm | Tạo nhóm, vào bằng mã mời, chia sẻ bài giảng/SQL, `@bot` | TV1 | ✅ |
| L-07 | Hộp thoại Tạo nhóm | `#createGroupModal` | Lập nhóm lớp | Tên, chủ đề, mô tả, mã mời | TV2 (API: TV1) | ✅ |
| L-08 | Trang cá nhân | `view-profile` | Hồ sơ | Sửa họ tên/email; KPI cá nhân | TV2 | ✅ |
| L-09 | Thực hành SQL | `view-sql` | Kiểm tra/ôn tập | Chạy SQL, thử thách, chia sẻ câu lệnh vào chat | TV3 | ✅ |
| L-10 | Mô hình ER | `view-er` | Minh hoạ/thiết kế | Vẽ ER, xuất SQL | TV2 | ✅ |

**Hộp thoại phụ:** L-11 — Xem PDF slide gốc (`#pdfViewerModal`) — TV2.

> **Không hiển thị trên menu giảng viên:** Lộ trình, Tổng kết, Bài lab, Xếp hạng (vẫn có thể được cấp quyền ở tầng API tuỳ nghiệp vụ, nhưng không thuộc luồng UI hiện tại).

---

### 3.4. QUẢN TRỊ VIÊN (admin)

Admin quản lý người dùng/phân quyền và theo dõi tổng quan; dùng được các công cụ học tập nhưng **không nộp lab**.

| Mã | Màn hình | View ID | Mục đích | Nội dung & thao tác chính | Phụ trách | Trạng thái |
|---|---|---|---|---|---|---|
| A-01 | Trang chủ | `view-home` | Điểm vào | Thẻ tiến độ, CTA tải bài giảng | TV2 | ✅ |
| A-02 | Tổng quan Quản trị | `view-admin` | Quản trị hệ thống | Banner chào + trạng thái kết nối; 5 KPI (tổng tài khoản, SV, GV, chương, admin); bảng tài khoản; tìm kiếm theo tên/tài khoản/email; lọc theo vai trò; đổi vai trò + "Lưu quyền"; làm mới | TV1 (UI: TV2) | ✅ |
| A-03 | Trang cá nhân | `view-profile` | Hồ sơ | Sửa họ tên/email | TV2 | ✅ |
| A-04 | Bài giảng BNQ | `view-lectures` | Tra cứu học liệu | Đọc 6 chương, quiz, PDF | TV3 | ✅ |
| A-05 | Bài giảng của tôi | `view-lectures` → tab GV | Quản lý học liệu | Tải/dán/xóa bài giảng, flashcard | TV1 (UI: TV2) | ✅ |
| A-06 | Hộp thoại Dán bài giảng | `#pasteLectureModal` | Tạo bài không cần tệp | Tên + nội dung Markdown | TV1 (UI: TV2) | ✅ |
| A-07 | Bài tập & Thực hành | `view-lab` | Kiểm tra đề | Xem 5 bài lab | 👁 Bấm nộp bị chặn (chỉ SV) | TV2 | ✅ |
| A-08 | Thực hành SQL | `view-sql` | Kiểm tra | Chạy SQL, thử thách | TV3 | ✅ |
| A-09 | Mô hình ER | `view-er` | Thiết kế | Vẽ ER, xuất SQL | TV2 | ✅ |
| A-10 | Bảng xếp hạng | `view-rank` | Theo dõi thi đua | Top 20 theo XP | TV2 | ✅ |

**Hộp thoại phụ:** A-11 — Xem PDF slide gốc (`#pdfViewerModal`) — TV2.

> **Quy tắc an toàn:** hệ thống chặn hạ quyền **quản trị viên cuối cùng**; đổi vai trò chỉ thực hiện qua API admin.
> **Không hiển thị trên menu admin:** Lộ trình, Tổng kết, Trò chuyện nhóm. Admin có thể gọi API `/api/lecturer/overview` (server cho phép `lecturer|admin`) nhưng màn hình Tổng quan Giảng viên không có mục menu.

---

## 4. Kiểm kê hộp thoại dùng chung

| # | Hộp thoại | DOM ID | Vai trò sử dụng | Chức năng chính | Phụ trách | Trạng thái |
|---|---|---|---|---|---|---|
| M-01 | Đăng nhập / Đăng ký | `#authModal` | Khách (và khi bị nhắc đăng nhập) | 2 tab, OAuth 3 nhà cung cấp, chọn vai trò khi đăng ký, ghi nhớ tài khoản, vào với tư cách khách | TV1 | ✅ |
| M-02 | Nộp bài tập | `#labSubmissionModal` | SV | 3 hình thức nộp, giới hạn 2 MB, sửa bài đã nộp | TV2 | ✅ |
| M-03 | Tạo lộ trình cá nhân | `#customRoadmapModal` | SV | Tên, ghi chú, số tuần, chọn chặng | TV2 | ✅ |
| M-04 | Tạo/dán bài giảng | `#pasteLectureModal` | GV, Admin | Tạo bài từ Markdown, sinh mục + flashcard | TV1 | ✅ |
| M-05 | Tạo nhóm học | `#createGroupModal` | SV, GV | Tạo nhóm, nhận mã mời | TV2 | ✅ |
| M-06 | Xem PDF gốc | `#pdfViewerModal` | Tất cả | Xem/tải/mở tab mới slide `CSDL Chương 1–6.pdf` | TV2 | ✅ |

---

## 5. Thành phần dùng chung (không tính là màn hình riêng)

| # | Thành phần | Vị trí | Mô tả | Phụ trách |
|---|---|---|---|---|
| C-01 | Thanh điều hướng + menu toàn cục | `header.navbar` | Logo, menu ☰, liên kết theo vai trò, khu vực đăng nhập/người dùng | TV2 |
| C-02 | Tìm kiếm toàn cục | `#globalSearchInput` + `#searchDropdown` | Tìm bài giảng, SQL, khái niệm; dropdown kết quả | TV2 |
| C-03 | Thẻ xác thực trang chủ | `#homeAuthCard` | Form đăng nhập nhanh (khách) hoặc thẻ tiến độ (đã đăng nhập) | TV2 |
| C-04 | Sidebar sinh viên | `#studentSidebarNav` | 10 lối tắt học tập, thu gọn trên màn hình nhỏ | TV2 |
| C-05 | Sidebar quản trị | `.admin-sidebar` | Tổng quan, Tài khoản người dùng, ghi chú vai trò | TV2 |
| C-06 | Khối quiz | `.quiz-box` | Chọn đáp án, tô đúng/sai, hiện giải thích, tính điểm % | TV3 |
| C-07 | Flashcard | `.flashcards-grid` | Lật thẻ câu hỏi/đáp án của bài giảng tự tải | TV3 |
| C-08 | Tab editor SQL + số dòng | `#sqlEditorTabs`, `#sqlLineNumbers` | Nhiều tab truy vấn, đánh số dòng, gợi ý cú pháp | TV2 |
| C-09 | Toast thông báo | `#toastContainer` | Phản hồi thành công/lỗi cho mọi thao tác | TV2 |

---

## 6. Ma trận phân quyền chức năng

| Chức năng | Khách | SV | GV | Admin | Ghi chú |
|---|---|---|---|---|---|
| Xem trang chủ | ✅ | ✅ | ✅ | ✅ | Qua logo/menu |
| Đọc 6 chương BNQ | ✅ | ✅ | ✅ | ✅ | |
| Làm quiz + nhận XP | ✅ | ✅ | ✅ | ✅ | Điều kiện 7 phút + đọc hết + ≥ 50% |
| Xem bài giảng giảng viên | ✅ | ✅ | ✅ | ✅ | Khi có bài giảng |
| Tải / xóa bài giảng | — | — | ✅ | ✅ | Server: `require_roles(lecturer, admin)` |
| Xem flashcard | ✅ | ✅ | ✅ | ✅ | |
| Chạy SQL trên CSDL mẫu | ✅ | ✅ | ✅ | ✅ | |
| Nhận XP thử thách SQL | ✅ | ✅ | ✅ | ✅ | |
| Vẽ ER + xuất SQL | ✅ | ✅ | ✅ | ✅ | Lưu localStorage |
| Nộp bài lab | — | ✅ | — | — | Server chỉ nhận `student` |
| Xem đề lab | ✅ | ✅ | — | ✅ | GV không có menu |
| Lộ trình học | 🔒 | ✅ | — | — | |
| Tổng kết tiến độ | 🔒 | ✅ | — | — | |
| Chat nhóm + tạo nhóm | 🔒 | ✅ | ✅ | — | Cần đăng nhập |
| Trợ lý `@bot` | — | ✅ | ✅ | — | Xử lý phía server |
| Bảng xếp hạng | ✅ | ✅ | — | ✅ | |
| Dashboard + quản lý SV | — | — | ✅ | (ẩn) | |
| Dashboard + đổi vai trò | — | — | — | ✅ | Chặn hạ quyền admin cuối |
| Đăng nhập OAuth | ✅ | ✅ | ✅ | ✅ | Chỉ khi chạy server |

---

## 7. Khác biệt ở chế độ standalone (`file://`)

| Hành vi | Chế độ server | Chế độ standalone |
|---|---|---|
| Nguồn dữ liệu | SQLite `bnq_app.db` qua `/api/*` | `localStorage` khóa `bnq_standalone_db_v1` |
| Đăng nhập OAuth | Hoạt động (cần cấu hình) | Báo lỗi, yêu cầu chạy qua server |
| Màn hình Quản trị | Truy cập được với admin | **Ẩn/khóa hoàn toàn** |
| Engine SQL | SQLite sandbox phía server | Engine SQL thuần JS trong trình duyệt |
| Upload bài giảng | Lưu tệp + DB | Lưu trong localStorage |
| Đồng bộ đa thiết bị | Có | Không |
| Mất dữ liệu khi xóa cache trình duyệt | Không | **Có** |

---

## 8. Checklist kiểm kê & QA

### Khách
- [ ] K-01 Trang chủ hiển thị đúng thẻ đăng nhập và ẩn CTA nội bộ.
- [ ] K-02 Đọc đủ 6 chương, quiz chấm điểm và hiện giải thích.
- [ ] K-03 Tab bài giảng GV chỉ hiện khi có dữ liệu; flashcard lật được.
- [ ] K-04 Bấm "Nộp bài" nhắc đăng nhập sinh viên.
- [ ] K-05 Chạy SQL trên cả 3 CSDL, gợi ý và cấu trúc bảng hoạt động.
- [ ] K-06 Tạo thực thể/liên kết, xuất và tải `.sql`.
- [ ] K-07 Bảng xếp hạng tải top 20.
- [ ] K-08 Đăng ký/đăng nhập nội bộ; OAuth báo đúng khi chưa cấu hình; vào được với tư cách khách.

### Sinh viên
- [ ] S-02 KPI và nhiệm vụ tiếp theo đúng tiến độ thực tế.
- [ ] S-03 Cập nhật họ tên/email được lưu.
- [ ] S-04 Nhận XP quiz khi đủ điều kiện; bị chặn khi chưa đủ 7 phút/đọc hết.
- [ ] S-06 Tạo, kích hoạt, đánh dấu chặng và xóa lộ trình cá nhân.
- [ ] S-07/S-08 Nộp lab bằng văn bản, tệp và liên kết; sửa lại được.
- [ ] S-09 Chia sẻ câu SQL sang nhóm chat.
- [ ] S-11 Ước tính điểm QT cập nhật theo tiến độ.
- [ ] S-12/S-13 Tạo nhóm, vào bằng mã mời, gửi tin, `@bot` phản hồi.
- [ ] S-14 Thứ hạng khớp XP.

### Giảng viên
- [ ] L-02 KPI lớp và bảng sinh viên chính xác; tìm kiếm/lọc/làm mới hoạt động.
- [ ] L-04 Tải PDF/MD/TXT/HTML; dán Markdown; xóa đúng bài của mình.
- [ ] L-04 Bài tải lên sinh mục + flashcard đọc được.
- [ ] L-06/L-07 Tạo nhóm và trao đổi với sinh viên.
- [ ] Không thấy menu Lộ trình/Tổng kết/Lab/Xếp hạng.

### Quản trị viên
- [ ] A-02 5 KPI đúng số liệu.
- [ ] A-02 Tìm kiếm/lọc tài khoản theo vai trò.
- [ ] A-02 Đổi vai trò thành công; chặn hạ quyền admin cuối cùng.
- [ ] A-05 Tải/xóa bài giảng.
- [ ] A-07 Không nộp được lab.
- [ ] Ở standalone: menu Quản trị ẩn và không vào được `view-admin`.

---

## 9. Ghi chú bàn giao

1. Cập nhật cột **Người phụ trách** ngay khi chốt thành viên; mã TVx phải khớp [team-assignment.md](team-assignment.md).
2. Nếu tách/gộp màn hình, cập nhật đồng thời: bảng tổng hợp (mục 2), bảng chi tiết vai trò, ma trận quyền (mục 6) và checklist (mục 8).
3. Mọi thay đổi quyền truy cập phải sửa ở **cả UI** (`renderRoleNavigation`, `switchView`) và **server** (`require_roles`) rồi ghi lại trong tài liệu này.
