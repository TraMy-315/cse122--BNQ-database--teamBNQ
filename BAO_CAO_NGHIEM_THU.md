# BNQ LMS – Báo cáo kiểm thử JavaScript

> Báo cáo dưới đây ghi nhận bản feature/student-ui trước khi hợp nhất. Trên dev, chạy run_bnq.bat từ thư mục gốc. Mã C++ ở backend/, ứng dụng chính ở index.html, js/lms-api.js và js/lms-init.js. Các trang độc lập trong pages/student và MockAPI của dev tiếp tục hoạt động riêng.

## A. Hiện trạng và thứ tự xử lý

Ứng dụng chính chạy từ static/index.html, dùng app.js, các module LMS, dữ liệu sáu chương, biểu đồ, trò chơi và máy chủ C++ với SQLite. Khi mở tệp trực tiếp, sql-engine.js dùng LocalStorage và mô phỏng SQL. Hệ thống đã có đăng nhập, điều hướng theo vai trò, tìm kiếm toàn cục, thời gian đọc, chấm quiz, quản lý lớp, bài tập, điểm, ERD và chatbot có thể gọi Gemini trên máy chủ.

Năm tệp sinh viên dùng một phần DOM nhưng tải mã dành cho toàn trang. Tên tệp ER có dấu khác các liên kết. Thiếu responsive.css. Lỗi HTTP có thể chuyển thao tác sang bộ dữ liệu cục bộ, thao tác xóa bài giảng có thể báo thành công dù API thất bại. API tiến độ lấy tên từ dữ liệu gửi lên nên có thể ghi sai tài khoản khi chỉ gửi mã phiên. Phản hồi tiến độ thiếu trường vai trò. Biểu mẫu lớp thiếu cách chọn bản ghi để sửa. Flashcard mới chỉ lật thẻ. Chatbot ghi hội thoại ngay khi trả lời.

Ưu tiên xử lý đường dẫn và dữ liệu trước, tiếp theo là CRUD và phân quyền, sau đó đến công cụ học, chatbot và kiểm thử hồi quy.

## B. Phần triển khai

- Điều phối khởi tạo sau khi tải dữ liệu. Năm trang sinh viên chuyển tới màn hình tương ứng của ứng dụng chính. Dùng API C++/SQLite hiện có cho HTTP và LocalStorage khi mở file. Xử lý lỗi mạng, hết thời gian, phản hồi sai dạng, danh sách rỗng và nút thử lại.
- Lấy danh sách học liệu qua bootstrap, chọn theo ID, tìm kiếm toàn cục và lọc theo tiêu đề, tiến độ. Giảng viên sửa bài cá nhân theo chủ sở hữu, tạo lại các phần và thẻ từ văn bản. Tệp gốc giữ riêng. Biểu mẫu lớp hỗ trợ sửa bài giảng, trạng thái xuất bản và bài tập.
- Lưu 20 lần làm quiz gần nhất trên trình duyệt theo tài khoản và chương. Máy chủ lấy tài khoản từ phiên, trả lại vai trò, cập nhật điểm cùng XP trong một giao dịch SQLite và kiểm tra điều kiện đọc cuối bài, thời gian học. Flashcard có bàn phím, trước, tiếp, xáo trộn và bộ đếm đã học theo tài khoản và bài.
- ERD hỗ trợ sửa tên, thuộc tính, khóa và quan hệ bằng biểu mẫu cũ. Thêm xác nhận xóa. Bốn mô phỏng có ví dụ và giải thích theo bước. SQL phân biệt truy vấn máy chủ với mô phỏng SELECT cục bộ.
- Chatbot lớp có xem trước, chỉnh sửa, từ chối và lưu hội thoại vào SQLite theo phiên. Khi dịch vụ AI thiếu cấu hình hoặc lỗi, máy chủ có thể trả trích đoạn học liệu. Trợ giảng trong trò chơi dùng hướng dẫn nội bộ. Khóa dịch vụ thuộc cấu hình máy chủ.

## C. Tệp tạo mới

- static/js/main.js
- static/js/api.js
- static/js/modules/study.js
- static/js/modules/walkthrough.js
- static/css/responsive.css
- BAO_CAO_NGHIEM_THU.md

## D. Tệp chỉnh sửa

- static/index.html, static/app.js
- static/js/lms-core.js, static/js/lms-lecturer.js, static/js/lms-student.js, static/js/sql-engine.js
- static/server.cpp, static/lms_api_assess_chat.hpp
- pages/student/student-dashboard.html, pages/student/student-lesson-library.html, pages/student/student-er-diagram-editor.html, pages/student/student-normalization-exercise.html, pages/student/student-sql-playground.html

Bản chạy static/server.exe đã được biên dịch với C++20, -O2 và liên kết tĩnh theo build.bat. Tệp này thuộc danh sách Git bỏ qua. Bản cũ được sao lưu ở %TEMP%\bnq-verify9214\server-before.exe.

## E. Kết quả kiểm thử

Chạy Chrome headless và máy chủ biên dịch riêng trên 127.0.0.1 với SQLite và tài khoản thử nghiệm. Chặn tài nguyên mạng ngoài trong phép thử trình duyệt.

| Hạng mục | Kết quả quan sát |
| --- | --- |
| Tĩnh | Node kiểm tra cú pháp 14 tệp JS. Kiểm tra đường dẫn cục bộ trong 6 HTML. git diff --check đạt. |
| Điều hướng | Mở 5 tệp HTML sinh viên bằng file. Bốn màn hình học đúng đích, khách mở dashboard về trang chủ. Phiên sinh viên và giảng viên vào đúng cổng HTTP. |
| Bài giảng | Tạo, đọc, sửa, xóa qua SQLite và bộ lưu trữ ngoại tuyến. Từ chối sửa bài người khác với khách, sinh viên và giảng viên khác. Từ chối tiêu đề rỗng. Đã lưu thay đổi từ hộp thoại sửa bài giảng. Bản nháp lớp ẩn với sinh viên, xuất bản xong đọc được nội dung sửa. |
| Bài tập | Tạo lớp kèm sinh viên, giao đề, sửa đề, nộp bài, chấm 8/10 và đọc lại điểm bằng phiên sinh viên. Xóa bài tập và đối chiếu danh sách. Bài thực hành từ chối lời giải rỗng, lưu và đọc lại lời giải văn bản. |
| Tiến độ | API từ chối 60 giây. Với dữ liệu thử 421 giây và cờ đã đọc, đọc lại điểm 75% rồi 100%, giữ vai trò sinh viên và không cộng XP lần hai. Điểm Arcade tăng đúng 60 XP theo ca thử. |
| Ôn tập | Lọc không khớp trả 0 bài. Chấm 0/4, đọc lại lịch sử 0%. Lật thẻ, chuyển tới thẻ 2/3, quay lại, xáo và đọc lại số thẻ đã học. |
| Trực quan | Chuyển tới và lui ở cả bốn mô phỏng. Thêm và xóa thực thể thử. Sửa thực thể và quan hệ rồi đọc lại mô hình. SQL mẫu HANG trả 6 dòng, SELCT hiển thị lỗi cú pháp. |
| Chatbot | Kiểm tra xem trước chưa ghi lịch sử, từ chối, sửa và lưu, đọc lại câu trả lời đã sửa. Dùng học liệu nội bộ. |
| Lỗi và kích thước | Dữ liệu chương sai bị từ chối, danh sách trống có thông báo, mô phỏng lỗi fetch hiển thị thử lại và giữ chế độ HTTP. Đo chiều rộng trang chủ, bài giảng, bài tập, ER và SQL ở 390, 768, 1366 px, không thấy tràn ngang toàn trang. |

## F. Giới hạn kiểm chứng

Chưa kiểm thử Gemini trực tuyến, OAuth và tài nguyên CDN bên ngoài. Chế độ mở tệp lưu dữ liệu riêng theo trình duyệt. Quản lý lớp, chấm điểm tập trung và xác thực quyền sử dụng máy chủ. ERD dùng khóa lưu chung trên trình duyệt như bản cũ. Lịch sử ôn tập cục bộ không đồng bộ giữa thiết bị.

## G. Chạy và kiểm thử lại

1. Từ thư mục gốc trên Windows, dùng PowerShell với g++ hỗ trợ C++20 và thư viện SQLite, zlib. Biên dịch lại sau khi đổi C++ bằng `.\static\build.bat`.
2. Chạy `.\static\server.exe` và mở http://127.0.0.1:8080/ với cổng mặc định. Mở trực tiếp static/index.html để thử chế độ cục bộ.
3. Dùng hai hồ sơ trình duyệt. Tạo tài khoản giảng viên và sinh viên, tạo lớp và thêm sinh viên. Trong cổng giảng viên tạo bản nháp, sửa rồi xuất bản. Kiểm tra ở cổng sinh viên trước và sau khi xuất bản.
4. Giao bài, sửa hạn, nộp đáp án, chấm và đối chiếu điểm. Trong thư viện bài giảng, thử tìm và lọc, mở bài giảng bổ sung có thẻ, lật rồi tải lại. Làm quiz sau khi học đủ 7 phút và đọc đến cuối chương.
5. Mở Bài tập và Thực hành, chọn Mô phỏng từng bước. Kiểm tra ERD bằng cách sửa thực thể, xuất SQL rồi tải lại. Thử SELECT * FROM HANG trên QLHangHoa và một từ khóa viết sai.
6. Trong Chatbot học tập, hỏi về SELECT, từ chối một kết quả, chỉnh sửa kết quả tiếp theo rồi lưu. Mở lại để đối chiếu lịch sử.

## H. Trước khi ký nghiệm thu toàn bộ

- Kiểm thử với cấu hình OAuth, Gemini và CDN thực tế của đơn vị triển khai.
- Chạy trọn một buổi học tính thời gian thật, thi có hẹn giờ, tệp đính kèm và các luồng quản trị. Kiểm tra giao diện trên thiết bị vật lý và trình duyệt mục tiêu.
- Kiểm tra lại trên bản triển khai có đủ sáu PDF trong static/CSDL. Các PDF đang ở trạng thái chưa được Git theo dõi.
