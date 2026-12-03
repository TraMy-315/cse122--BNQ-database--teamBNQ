/* Static BNQ curriculum & sample databases for pure HTML/CSS/JS */
window.BNQ_DATA = {
  "chapters": [
    {
      "id": "ch1",
      "number": 1,
      "title": "Tổng quan Hệ thống Cơ sở Dữ liệu",
      "subtitle": "Vì sao cần CSDL? Kiến trúc DBMS & 5 mô hình dữ liệu kinh điển",
      "pdf_file": "CSDL Chương 1.pdf",
      "hours": 2,
      "theory_hours": 2,
      "lab_hours": 0,
      "difficulty": "Cơ bản",
      "estimated_minutes": 25,
      "summary": "Hiểu bản chất CSDL, nhược điểm của hệ thống file rời rạc, vai trò của DBMS và 5 mô hình dữ liệu từ cổ điển đến hiện đại.",
      "objectives": [
        "Phân biệt được Hệ thống File cổ điển và Hệ CSDL (DBMS)",
        "Nắm vững 5 thành phần của một Hệ CSDL (Phần cứng, Phần mềm, Người dùng, Thủ tục, Dữ liệu)",
        "Phân biệt 4 nhóm ngôn ngữ giao tiếp: DDL, DML, SQL, DCL",
        "Nhận diện 5 mô hình dữ liệu: Mạng, Phân cấp, Quan hệ, Thực thể-Liên kết (ER), Hướng đối tượng"
      ],
      "sections": [
        {
          "id": "ch1-s1",
          "title": "1. Vì sao không lưu mọi thứ bằng file Excel / Word rời rạc?",
          "analogy": "Hãy tưởng tượng Phòng Đào tạo, Phòng Tài chính và Thư viện đều tự giữ một file danh sách sinh viên riêng. Khi bạn đổi số điện thoại ở Phòng Đào tạo, Thư viện vẫn giữ số cũ — đó gọi là mất nhất quán & dư thừa dữ liệu!",
          "explanation": [
            "Trước khi có CSDL, các tổ chức dùng **Hệ thống File cổ điển**: mỗi phòng ban có file và chương trình xử lý riêng (Phòng Kinh doanh giữ file SALES/CUSTOMER, Phòng Nhân sự giữ file AGENT).",
            "**Ưu điểm**: Nhanh, đơn giản cho quy mô siêu nhỏ.",
            "**7 Nhược điểm lớn**: Dữ liệu bị trùng lặp & sai lệch giữa các nơi (mất nhất quán), khó chia sẻ, không truy vấn phức tạp được, khó mở rộng khi lập trình, bảo mật kém.",
            "**Giải pháp CSDL (Database)**: Gom dữ liệu có cấu trúc về một nơi thống nhất, để nhiều người và nhiều ứng dụng khai thác đồng thời mà vẫn nhất quán."
          ],
          "diagram": "file_vs_dbms",
          "takeaway": "CSDL ra đời để xóa bỏ 'ốc đảo dữ liệu': lưu một lần, dùng nhất quán ở mọi nơi, chia sẻ an toàn."
        },
        {
          "id": "ch1-s2",
          "title": "2. Hệ CSDL gồm 5 mảnh ghép & Vai trò của DBMS",
          "analogy": "Nếu CSDL là 'kho sách khổng lồ', thì Hệ quản trị CSDL (DBMS như SQL Server, MySQL, PostgreSQL, Oracle) chính là 'thủ thư siêu thông minh' giữ chìa khóa, phân quyền ai được đọc/sửa và bảo vệ sách khi mất điện.",
          "explanation": [
            "Một **Hệ CSDL (Database System)** hoàn chỉnh gồm 5 thành phần: **Phần cứng** (máy chủ, ổ đĩa) + **Phần mềm** (HĐH, DBMS, App) + **Người sử dụng** (DBA, thiết kế, lập trình viên, người dùng cuối) + **Thủ tục** (quy tắc vận hành) + **Dữ liệu**.",
            "**4 vấn đề sống còn mà DBMS phải giải quyết**: (1) Tính chủ quyền dữ liệu, (2) Bảo mật & phân quyền, (3) Tranh chấp & khóa chết (Deadlock) khi nhiều người sửa cùng lúc, (4) Sao lưu & Phục hồi (Backup/Restore) khi gặp sự cố.",
            "**4 nhóm ngôn ngữ của DBMS**: **DDL** (tạo/sửa cấu trúc bảng), **DML** (thêm/xóa/sửa dòng dữ liệu), **SQL** (truy vấn hỏi đáp), **DCL** (cấp/thu hồi quyền)."
          ],
          "diagram": "dbms_architecture",
          "takeaway": "DBMS là lớp phần mềm trung gian giúp người dùng thao tác dữ liệu an toàn, đồng thời và độc lập với cách lưu trữ vật lý."
        },
        {
          "id": "ch1-s3",
          "title": "3. Bản đồ 5 Mô hình Dữ liệu trong lịch sử",
          "analogy": "Cùng một thông tin 'Phòng ban - Nhân viên', bạn có thể vẽ thành cây gia phả (Phân cấp), mạng nhện (Mạng), bảng Excel chuẩn (Quan hệ), sơ đồ hộp-thoi (ER) hoặc đối tượng lập trình (OOP).",
          "explanation": [
            "**Mô hình Mạng (Network, 1971 - CODASYL)**: Biểu diễn bằng đồ thị có hướng (Record Type & Set Type), hỗ trợ 1-1, 1-n, n-1 và đệ quy.",
            "**Mô hình Phân cấp (Hierarchical)**: Cấu trúc cây (Tree), mỗi nút con chỉ có đúng 1 nút cha (1-n từ cha xuống con). Ví dụ: Trường -> Khoa -> Ngành -> Sinh viên.",
            "**Mô hình Quan hệ (Relational, E.F.Codd 1970)**: Dữ liệu tổ chức thành các **Bảng (Table/Relation)** gồm cột (Thuộc tính) và hàng (Bộ/Tuple). Đây là nền tảng chính của môn học!",
            "**Mô hình Thực thể - Liên kết (ER, P.P.Chen 1976)**: Mô hình mức khái niệm dùng Hình chữ nhật (Thực thể), Hình thoi (Liên kết), Hình Oval (Thuộc tính) để thiết kế trước khi chuyển thành bảng.",
            "**Mô hình Hướng đối tượng (OODM, cuối thập niên 80)**: Đóng gói dữ liệu + phương thức thành Class/Object, hỗ trợ kế thừa, đa hình và dữ liệu đa phương tiện."
          ],
          "diagram": "data_models_compare",
          "takeaway": "Trong thực tế hiện nay: thiết kế ý tưởng bằng mô hình ER (Chương 2), rồi chuyển sang mô hình Quan hệ & SQL (Chương 3 & 4)."
        }
      ],
      "quiz": [
        {
          "id": "q1-1",
          "question": "Nhược điểm nào sau đây KHÔNG phải của hệ thống file cổ điển?",
          "options": [
            "Dữ liệu dễ bị trùng lặp và mất tính nhất quán giữa các phòng ban",
            "Khó thực hiện các câu truy vấn phức tạp kết hợp nhiều file",
            "Tự động giải quyết tranh chấp Deadlock khi nhiều người truy cập đồng thời",
            "Tính bảo mật và khả năng chia sẻ thông tin thấp"
          ],
          "answer": 2,
          "explain": "Giải quyết tranh chấp & Deadlock là ưu điểm của DBMS, không phải hệ thống file cổ điển."
        },
        {
          "id": "q1-2",
          "question": "Ngôn ngữ nào dùng để khai báo cấu trúc bảng (CREATE TABLE), khóa chính, ràng buộc?",
          "options": [
            "DML (Data Manipulation Language)",
            "DDL (Data Definition Language)",
            "DCL (Data Control Language)",
            "PL/SQL"
          ],
          "answer": 1,
          "explain": "DDL (Data Definition Language) chuyên dùng để định nghĩa và thay đổi cấu trúc CSDL như CREATE, ALTER, DROP."
        },
        {
          "id": "q1-3",
          "question": "Ai là người đề xuất Mô hình dữ liệu Quan hệ (Relational Data Model) vào năm 1970?",
          "options": [
            "P.P. Chen",
            "E.F. Codd",
            "W.E. Deming",
            "CODASYL"
          ],
          "answer": 1,
          "explain": "E.F. Codd đề xuất mô hình quan hệ năm 1970; còn P.P. Chen đề xuất mô hình ER năm 1976."
        },
        {
          "id": "q1-4",
          "question": "Theo đề cương đánh giá môn CSDL (BNQ), điểm môn học được tính như thế nào?",
          "options": [
            "QT x 0.3 + THM x 0.7",
            "QT x 0.4 + THM x 0.6",
            "QT x 0.5 + THM x 0.5",
            "100% Thi vấn đáp cuối kỳ"
          ],
          "answer": 2,
          "explain": "Theo slide 8 Chương 1: Điểm môn học = Điểm quá trình (QT) x 0.5 + Thi hết môn vấn đáp (THM) x 0.5."
        }
      ]
    },
    {
      "id": "ch2",
      "number": 2,
      "title": "Thiết kế CSDL & Mô hình Thực thể - Liên kết (ER)",
      "subtitle": "Biến bài toán thực tế thành bản vẽ ER chuẩn chỉnh trong 5 bước",
      "pdf_file": "CSDL Chương 2.pdf",
      "hours": 5,
      "theory_hours": 3,
      "lab_hours": 2,
      "difficulty": "Cơ bản - Trung bình",
      "estimated_minutes": 40,
      "summary": "Nắm quy trình thiết kế CSDL 4 giai đoạn, phân biệt Thực thể - Thuộc tính - Khóa, Bậc liên kết, Lực lượng (min, max) và Cách vẽ sơ đồ ER cho bài toán thực tế.",
      "objectives": [
        "Hiểu 4 bước quy trình thiết kế CSDL: Yêu cầu -> Khái niệm (ER) -> Logic (Quan hệ) -> Vật lý",
        "Phân biệt 5 loại thuộc tính: Đơn, Tổ hợp, Đa trị, Suy diễn, Khóa",
        "Xác định đúng Thực thể mạnh vs Thực thể yếu (Weak Entity)",
        "Đọc và vẽ thành thạo lực lượng liên kết (1-1, 1-N, M-N) và cặp (min, max)"
      ],
      "sections": [
        {
          "id": "ch2-s1",
          "title": "1. Quy trình 4 bước từ bài toán đời thực -> Database chạy được",
          "analogy": "Xây nhà không thể đổ bê tông ngay! Bạn phải hỏi chủ nhà cần gì (Phân tích yêu cầu) -> Vẽ phối cảnh 3D (Lược đồ ER) -> Vẽ bản vẽ kỹ thuật chia phòng (Thiết kế Logic thành bảng) -> Chọn vật liệu thi công (Thiết kế Vật lý).",
          "explanation": [
            "**Bước 1 - Thu thập & phân tích yêu cầu**: Phỏng vấn nghiệp vụ để biết hệ thống cần lưu những thông tin gì và quy tắc ra sao.",
            "**Bước 2 - Thiết kế khái niệm (Conceptual Design)**: Dùng **Mô hình ER** vẽ trực quan các thực thể và mối liên kết (chưa phụ thuộc phần mềm SQL Server hay MySQL).",
            "**Bước 3 - Thiết kế logic (Logical Design)**: Chuyển sơ đồ ER sang các bảng của Mô hình Quan hệ (học kỹ ở Chương 3).",
            "**Bước 4 - Thiết kế vật lý (Physical Design)**: Chọn kiểu dữ liệu cụ thể, đánh Index, tối ưu đường dẫn lưu trữ."
          ],
          "diagram": "design_pipeline",
          "takeaway": "Mô hình ER là cầu nối dễ hiểu nhất giữa người làm nghiệp vụ (khách hàng) và lập trình viên."
        },
        {
          "id": "ch2-s2",
          "title": "2. Bộ ký hiệu ER: Thực thể, 5 loại Thuộc tính & Khóa",
          "analogy": "Thực thể giống như 'Danh từ' (Sinh viên, Môn học), Thuộc tính là 'Tính từ mô tả' (Tên, Ngày sinh), còn Khóa giống như 'Số CCCD' giúp phân biệt không bị nhầm lẫn hai người trùng tên.",
          "explanation": [
            "**Thực thể (Entity - Hình chữ nhật)**: Nhóm đối tượng cùng đặc trưng (VD: `SINHVIEN`, `PHONGBAN`). **Thực thể yếu (Hình chữ nhật kép)** là thực thể không thể tồn tại độc lập nếu thiếu thực thể chủ (VD: `NGUOIPHUTHUOC` phụ thuộc `NHANVIEN`).",
            "**5 loại Thuộc tính (Hình Oval)**:",
            "• **Thuộc tính đơn (Simple)**: 1 oval đơn — chỉ có 1 giá trị không tách nhỏ nữa (VD: `GioiTinh`).",
            "• **Thuộc tính khóa (Key)**: Oval có **gạch chân tên** — xác định duy nhất 1 bản ghi (VD: `<u>MaSV</u>`).",
            "• **Thuộc tính tổ hợp (Composite)**: Oval cha nối ra nhiều oval con — tách thành phần nhỏ được (VD: `HoTen` gồm `Ho`, `Dem`, `Ten`).",
            "• **Thuộc tính đa trị (Multi-valued)**: **Oval kép** — có thể có nhiều giá trị cùng lúc (VD: `{DiaDiem}` của một Phòng ban, `{SoDienThoai}`).",
            "• **Thuộc tính suy diễn (Derived)**: **Oval nét đứt** — tính được từ thuộc tính khác nên không cần lưu cứng (VD: `Tuoi` suy ra từ `NgaySinh`)."
          ],
          "diagram": "er_notation",
          "takeaway": "Mẹo phân biệt Thuộc tính hay Thực thể (Slide 35): Nếu không có thuộc tính riêng và quan hệ 1-1 -> là Thuộc tính. Nếu có thuộc tính riêng và quan hệ 1-N hoặc M-N -> tách thành Thực thể!"
        },
        {
          "id": "ch2-s3",
          "title": "3. Mối liên kết, Bậc, (min, max) & Ví dụ CSDL COMPANY",
          "analogy": "Liên kết là 'Động từ' nối các thực thể (Nhân viên *làm việc cho* Phòng ban, Sinh viên *thi* Môn học). Nếu cặp đôi gắn thuộc tính riêng như `NgayBatDau` hay `KetQua`, thuộc tính đó treo ngay trên hình thoi liên kết!",
          "explanation": [
            "**Bậc liên kết**: Bậc 1 / Đệ quy (1 thực thể tự nối mình, VD: `NHANVIEN` quản lý trực tiếp `NHANVIEN`), Bậc 2 (2 thực thể, phổ biến nhất), Bậc 3 (3 thực thể cùng tham gia, VD: `GIANGVIEN` dạy `MONHOC` cho `LOP`).",
            "**Ràng buộc tỷ số (Cardinality)**: **1-1** (1 Phòng có 1 Trưởng phòng), **1-N** (1 Phòng có nhiều Nhân viên), **M-N** (1 Nhân viên làm nhiều Dự án, 1 Dự án có nhiều Nhân viên).",
            "**Lực lượng (min, max)**: `min = 0` nghĩa là tham gia bộ phận (nét đơn - có thể không tham gia), `min >= 1` nghĩa là tham gia toàn bộ (nét kép - bắt buộc tham gia). VD: Một dự án tối đa 20 nhân viên `(0, 20)`.",
            "Hãy bấm vào từng thực thể trong sơ đồ tương tác **CSDL COMPANY** bên dưới để xem đầy đủ 6 mối liên kết chuẩn từ Slide 46–53!"
          ],
          "diagram": "company_er_explorer",
          "takeaway": "Tổng quát hóa (nhiều lớp con gộp lên lớp cha) & Chuyên biệt hóa (tách lớp cha thành các lớp con như EMPLOYEE -> SECRETARY / TECHNICIAN / ENGINEER) giúp tránh cột bị NULL hàng loạt."
        }
      ],
      "quiz": [
        {
          "id": "q2-1",
          "question": "Trong sơ đồ ER chuẩn (Chen), thuộc tính suy diễn (như Tuổi tính từ Ngày sinh) được ký hiệu bằng hình gì?",
          "options": [
            "Hình oval nét liền",
            "Hình oval kép",
            "Hình oval nét đứt",
            "Hình thoi nét đứt"
          ],
          "answer": 2,
          "explain": "Oval nét đứt biểu diễn thuộc tính suy diễn (Derived attribute); Oval kép là đa trị; Oval gạch chân là thuộc tính khóa."
        },
        {
          "id": "q2-2",
          "question": "Thực thể DEPENDENT (Người phụ thuộc) gắn với EMPLOYEE được gọi là thực thể yếu vì sao?",
          "options": [
            "Vì nó có quá ít thuộc tính",
            "Vì sự tồn tại của nó phụ thuộc hoàn toàn vào thực thể chủ EMPLOYEE",
            "Vì nó có liên kết M-N với EMPLOYEE",
            "Vì nó không có bất kỳ thuộc tính nào"
          ],
          "answer": 1,
          "explain": "Thực thể yếu không thể tồn tại độc lập nếu thiếu thực thể chủ và luôn tham gia toàn bộ (nét kép) vào liên kết xác định."
        },
        {
          "id": "q2-3",
          "question": "Mối liên kết giữa NHANVIEN với chính NHANVIEN (người quản lý trực tiếp) thuộc bậc mấy?",
          "options": [
            "Bậc 0",
            "Bậc 1 (đệ quy)",
            "Bậc 2",
            "Bậc 3"
          ],
          "answer": 1,
          "explain": "Liên kết giữa cùng 1 kiểu thực thể gọi là liên kết bậc 1 (liên kết đệ quy - Recursive)."
        },
        {
          "id": "q2-4",
          "question": "Trong mô hình ER, thuộc tính 'Số giờ làm việc (Hours)' của một nhân viên trên một dự án nên đặt ở đâu?",
          "options": [
            "Trong thực thể EMPLOYEE",
            "Trong thực thể PROJECT",
            "Trên mối liên kết M-N WORKS_ON giữa EMPLOYEE và PROJECT",
            "Bỏ qua không cần lưu"
          ],
          "answer": 2,
          "explain": "Số giờ phụ thuộc vào cặp (Nhân viên, Dự án) nên là thuộc tính riêng của mối liên kết M-N WORKS_ON."
        }
      ]
    },
    {
      "id": "ch3",
      "number": 3,
      "title": "Mô hình Quan hệ, Đại số Quan hệ & Chuyển ER",
      "subtitle": "Làm chủ bảng, các loại Khóa, RBTV, 8 phép toán Đại số & 8 quy tắc chuyển ER",
      "pdf_file": "CSDL Chương 3.pdf",
      "hours": 8,
      "theory_hours": 6,
      "lab_hours": 2,
      "difficulty": "Trung bình - Trọng tâm thi",
      "estimated_minutes": 55,
      "summary": "Nắm trọn vẹn cấu trúc bảng quan hệ, phân biệt Siêu khóa / Khóa dự tuyển / Khóa chính / Khóa ngoại, thực hành trực quan 8 phép Đại số quan hệ và 8 quy tắc chuyển ER sang Quan hệ.",
      "objectives": [
        "Hiểu rõ Quan hệ (Bảng), Thuộc tính (Cột), Bộ (Hàng), Lược đồ vs Thể hiện",
        "Phân biệt chính xác Siêu khóa, Khóa dự tuyển, Khóa chính và Khóa ngoại",
        "Biểu diễn và kiểm tra được 5 loại Ràng buộc toàn vẹn (RBTV)",
        "Thực hiện thành thạo 8 phép toán Đại số quan hệ: Chọn σ, Chiếu π, Hợp ∪, Giao ∩, Trừ −, Tích ×, Chia ÷, Kết nối ⋈",
        "Áp dụng đúng 8 quy tắc chuyển bất kỳ sơ đồ ER nào sang Lược đồ Quan hệ"
      ],
      "sections": [
        {
          "id": "ch3-s1",
          "title": "1. Giải phẫu một Bảng Quan hệ & Phân biệt 4 loại Khóa",
          "analogy": "Lược đồ quan hệ giống như 'tiêu đề cột của file Excel trống', còn Thể hiện (Occurrence) là 'dữ liệu các dòng hiện có tại thời điểm hôm nay'.",
          "explanation": [
            "**Thuật ngữ cốt lõi**: **Quan hệ** = Bảng; **Thuộc tính** = Cột; **Bộ (Tuple)** = Hàng/Bản ghi; **Ngôi** = Số cột; **Miền giá trị** = Tập giá trị hợp lệ của cột.",
            "**4 khái niệm Khóa hay nhầm nhất**:",
            "• **Siêu khóa (Super Key)**: Tập cột bất kỳ xác định duy nhất 1 dòng (có thể dư thừa cột, VD: `{MaLop, TenLop}`).",
            "• **Khóa dự tuyển (Candidate Key)**: Siêu khóa tối giản (bỏ bớt 1 cột thì không còn duy nhất nữa). Một bảng có thể có nhiều khóa dự tuyển!",
            "• **Khóa chính (Primary Key)**: 1 khóa dự tuyển được chọn làm đại diện chính (gạch chân liền, VD: `<u>MaSV</u>`).",
            "• **Khóa ngoại (Foreign Key)**: Cột trỏ tới khóa chính của bảng khác để tạo liên kết (gạch chân nét đứt, VD: `MaPhong` trong bảng `NHANVIEN`)."
          ],
          "diagram": "relational_anatomy",
          "takeaway": "Mọi Khóa dự tuyển đều là Siêu khóa, nhưng không phải Siêu khóa nào cũng là Khóa dự tuyển (vì Siêu khóa có thể thừa cột)."
        },
        {
          "id": "ch3-s2",
          "title": "2. Ràng buộc toàn vẹn (RBTV) — Luật bảo vệ dữ liệu sạch",
          "analogy": "RBTV giống như bảo vệ cổng trường: điểm thi chỉ nhận từ 0 đến 10, không thể xóa một Hóa đơn khi Chi tiết hóa đơn vẫn đang trỏ tới nó!",
          "explanation": [
            "Mỗi RBTV cần chỉ rõ 4 yếu tố: **Điều kiện**, **Bối cảnh** (các bảng liên quan), **Tầm ảnh hưởng** (thêm/xóa/sửa lúc nào có thể vi phạm) và **Hành động xử lý** (báo lỗi sửa hoặc từ chối).",
            "**5 loại RBTV thường gặp**: (1) Miền giá trị (`0 <= Diem <= 10`), (2) Liên thuộc tính (`TriGia = SL * DonGia`), (3) Liên bộ cùng bảng (Điểm lần thi sau >= lần trước), (4) Phụ thuộc tồn tại / Khóa ngoại (`CHITIETHD[MaH] ⊆ DMHANG[MaH]`), (5) Tổng hợp liên bảng (`LOPHOC.SiSo = COUNT(SINHVIEN)`)."
          ],
          "diagram": "rbtv_types",
          "takeaway": "Khóa ngoại (Referential Integrity) là RBTV phổ biến nhất, đảm bảo không có dữ liệu 'mồ côi'."
        },
        {
          "id": "ch3-s3",
          "title": "3. Thực hành trực quan 8 Phép toán Đại số Quan hệ",
          "analogy": "Đại số quan hệ là 'toán học đằng sau SQL': σ (Chọn) giống lọc hàng WHERE, π (Chiếu) giống chọn cột SELECT, ÷ (Chia) dùng cho câu hỏi 'tìm người làm TẤT CẢ mọi thứ'.",
          "explanation": [
            "Click chọn từng phép toán trong bộ mô phỏng bên dưới để xem trực tiếp các bảng `R1`, `R2`, `R3`, `Student`, `Enrol` từ Slide 43–70 và Slide 87 biến đổi từng hàng một:",
            "• **Chọn $\\sigma_{Đ}(R)$**: Lọc các **dòng** thỏa điều kiện Đ.",
            "• **Chiếu $\\Pi_{X}(R)$**: Lấy các **cột** trong X và **tự động loại bỏ dòng trùng**.",
            "• **Hợp $\\cup$, Giao $\\cap$, Hiệu $-$**: Cần 2 bảng **khả hợp** (cùng số cột và cùng miền giá trị từng cột).",
            "• **Tích Đề-các $R \\times S$**: Ghép mọi dòng của R với mọi dòng của S ($n_1 \\times n_2$ dòng).",
            "• **Kết nối $R \\bowtie S$, Tự nhiên $R * S$, Left/Right Join**: Ghép theo điều kiện khóa; Left Join giữ lại dòng bên trái dù bên phải không khớp (điền NULL).",
            "• **Phép Chia $R \\div S$**: Dùng cho bài toán 'Tìm hãng cung cấp **tất cả** các mặt hàng' hoặc 'Phi công lái được **cả 3** loại máy bay'."
          ],
          "diagram": "relational_algebra_sim",
          "takeaway": "Bí kíp thi: Khi đề hỏi 'tất cả / mọi...', hãy nghĩ ngay tới Phép Chia (÷) trong Đại số quan hệ!"
        },
        {
          "id": "ch3-s4",
          "title": "4. 8 Quy tắc vàng chuyển Mô hình ER -> Mô hình Quan hệ",
          "analogy": "Đây là công thức 'dịch thuật 1-1': nhìn thấy hình chữ nhật, hình thoi hay oval kép trong ER là biết ngay phải tạo mấy bảng và đặt khóa ngoại ở đâu.",
          "explanation": [
            "• **QT1 (Thực thể mạnh)**: Tạo 1 bảng, thuộc tính tổ hợp tách thành các cột đơn, gạch chân khóa chính.",
            "• **QT2 (Thực thể yếu)**: Tạo 1 bảng, lấy **khóa chính thực thể chủ** làm khóa ngoại + khóa riêng của nó tạo thành **khóa chính ghép**.",
            "• **QT3 (Liên kết 1-1)**: Đưa khóa chính bên tham gia bộ phận sang làm khóa ngoại ở bên tham gia toàn bộ (kèm thuộc tính liên kết).",
            "• **QT4 (Liên kết 1-N)**: Đưa khóa chính của **bên 1** sang làm **khóa ngoại ở bên N** (áp dụng cả cho liên kết đệ quy `Super_ssn`!).",
            "• **QT5 (Liên kết M-N)**: **Bắt buộc tạo bảng mới** chứa khóa chính của cả 2 bên làm khóa chính ghép + thuộc tính liên kết (VD: `WORKS_ON(Essn, Pno, Hours)`).",
            "• **QT6 (Thuộc tính đa trị)**: Tạo bảng mới gồm `(KhoaChinhGoc, GiaTriDaTri)` (VD: `DEPT_LOCATIONS(Dnumber, Dlocation)`).",
            "• **QT7 (Liên kết bậc > 2)**: Tạo bảng mới gom khóa chính các bên tham gia (VD: `SUPPLY(Sname, ProjName, PartNo, Quantity)`).",
            "• **QT8 (Cha - Con / Chuyên biệt hóa)**: Có 4 lựa chọn (1: Tách bảng cha + các bảng con; 2: Chỉ tạo bảng con mang đủ thuộc tính cha; 3: Gộp 1 bảng + cột phân biệt `JobType`; 4: Gộp 1 bảng + các cờ Boolean khi lớp con chồng lấn)."
          ],
          "diagram": "er_to_relational",
          "takeaway": "Nhớ nhanh: 1-N thì '1 chạy sang N làm khóa ngoại'; M-N và Đa trị thì 'đẻ thêm bảng mới'."
        }
      ],
      "quiz": [
        {
          "id": "q3-1",
          "question": "Khi chuyển mối liên kết 1-N giữa PHONGBAN (1) và NHANVIEN (N) từ ER sang mô hình Quan hệ, khóa ngoại được đặt ở đâu?",
          "options": [
            "Đặt MaNV vào bảng PHONGBAN",
            "Đặt MaPhong vào bảng NHANVIEN",
            "Bắt buộc tạo bảng trung gian thứ 3",
            "Không cần khóa ngoại"
          ],
          "answer": 1,
          "explain": "Theo Quy tắc 4: Liên kết 1-N đưa khóa chính của bảng bên 1 (MaPhong) sang làm khóa ngoại ở bảng bên nhiều (NHANVIEN)."
        },
        {
          "id": "q3-2",
          "question": "Cho bảng R có 3 dòng và bảng S có 4 dòng. Phép Tích Đề-các R × S tạo ra bảng kết quả có bao nhiêu dòng?",
          "options": [
            "7 dòng",
            "12 dòng",
            "3 dòng",
            "4 dòng"
          ],
          "answer": 1,
          "explain": "Tích Đề-các ghép từng bộ của R với mọi bộ của S nên số bộ = 3 × 4 = 12."
        },
        {
          "id": "q3-3",
          "question": "Phép toán Đại số quan hệ nào phù hợp nhất cho câu hỏi: 'Đưa ra mã hãng cung ứng TẤT CẢ các mặt hàng'?",
          "options": [
            "Phép Giao (∩)",
            "Phép Hiệu (−)",
            "Phép Chia (÷)",
            "Phép Chiếu (π)"
          ],
          "answer": 2,
          "explain": "Phép Chia R ÷ S tìm các giá trị thuộc tính ở R mà kết hợp với mọi bộ của S."
        },
        {
          "id": "q3-4",
          "question": "Điểm khác biệt chính giữa Kết nối tự nhiên (Natural Join) và Inner Join (Equi-Join) trong slide Chương 3 là gì?",
          "options": [
            "Natural Join không cần điều kiện bằng",
            "Natural Join loại bỏ 1 trong 2 cột trùng tên trong bảng kết quả, còn Equi/Inner Join giữ cả 2 cột",
            "Natural Join giữ lại cả các dòng NULL bên trái",
            "Không có sự khác biệt nào"
          ],
          "answer": 1,
          "explain": "Theo Slide 64–66 Chương 3: Kết nối tự nhiên loại bỏ một thuộc tính trong cặp thuộc tính trùng tên của kết quả."
        }
      ]
    },
    {
      "id": "ch4",
      "number": 4,
      "title": "Ngôn ngữ SQL: DDL, DML, Truy vấn & DCL",
      "subtitle": "Viết lệnh SQL chuẩn chỉnh từ tạo bảng đến truy vấn lồng nâng cao",
      "pdf_file": "CSDL Chương 5.pdf",
      "hours": 14,
      "theory_hours": 8,
      "lab_hours": 6,
      "difficulty": "Trọng tâm thực hành",
      "estimated_minutes": 65,
      "summary": "Chinh phục toàn bộ câu lệnh SQL: Tạo/sửa bảng DDL, Cập nhật dữ liệu DML, Truy vấn SELECT-FROM-WHERE-GROUP BY-HAVING-ORDER BY, JOIN, Subquery và Phân quyền DCL.",
      "objectives": [
        "Viết được DDL tạo bảng với PRIMARY KEY, FOREIGN KEY, UNIQUE, CHECK, DEFAULT",
        "Thực hiện INSERT, UPDATE, DELETE an toàn (không quên WHERE!)",
        "Hiểu thứ tự thực thi ngầm của câu lệnh SELECT và phân biệt WHERE vs HAVING",
        "Thành thạo INNER JOIN, LEFT JOIN, RIGHT JOIN và Truy vấn lồng (IN, EXISTS, ALL/ANY)",
        "Nắm cú pháp cấp và thu hồi quyền GRANT / REVOKE"
      ],
      "sections": [
        {
          "id": "ch4-s1",
          "title": "1. DDL & DML: Xây khung bảng và Thêm/Sửa/Xóa dữ liệu",
          "analogy": "DDL giống như xây các ngăn tủ (CREATE TABLE, ALTER TABLE, DROP TABLE), còn DML giống như bỏ đồ vào tủ, sửa nhãn hoặc lấy đồ ra (INSERT, UPDATE, DELETE).",
          "explanation": [
            "**Tạo bảng với ràng buộc chuẩn**: Dùng `NOT NULL`, `PRIMARY KEY`, `FOREIGN KEY (...) REFERENCES ...`, `UNIQUE(...)`, `DEFAULT`, `CHECK(...)`.",
            "**Sửa bảng (`ALTER TABLE`)**: Thêm cột (`ADD`), xóa cột (`DROP COLUMN`), thêm ràng buộc (`ADD CONSTRAINT`).",
            "**Thao tác dữ liệu (DML)**: `INSERT INTO ... VALUES (...)`, `UPDATE ... SET ... WHERE ...`, `DELETE FROM ... WHERE ...`.",
            "**Cảnh báo kinh điển**: Khi chạy `UPDATE` hoặc `DELETE` mà quên mệnh đề `WHERE`, toàn bộ bảng sẽ bị sửa hoặc xóa sạch!"
          ],
          "sql_demo": "SELECT * FROM HANG WHERE SLTON > 10;",
          "diagram": "sql_ddl_dml_cheatsheet",
          "takeaway": "Slide 53 có ghi nhầm 'ASB(x)', hàm trị tuyệt đối chuẩn trong SQL là ABS(x) nhé!"
        },
        {
          "id": "ch4-s2",
          "title": "2. Thứ tự chạy ngầm của SELECT & Bí mật WHERE vs HAVING",
          "analogy": "Bạn viết `SELECT` ở dòng đầu tiên, nhưng máy tính lại đọc `FROM` trước tiên, lọc `WHERE`, gom nhóm `GROUP BY`, lọc nhóm `HAVING`, rồi mới `SELECT` cột, `ORDER BY` và cắt `TOP n`!",
          "explanation": [
            "**Thứ tự thực thi thực tế**: `1. FROM` -> `2. WHERE` -> `3. GROUP BY` -> `4. HAVING` -> `5. SELECT` -> `6. ORDER BY` -> `7. TOP/LIMIT`.",
            "**Phân biệt WHERE vs HAVING (hay bị hỏi thi vấn đáp!)**:",
            "• `WHERE` lọc **từng dòng thô** TRƯỚC khi gom nhóm — KHÔNG được dùng `COUNT/SUM/AVG/MAX/MIN` trong `WHERE`.",
            "• `HAVING` lọc **từng nhóm** SAU khi `GROUP BY` — chuyên dùng với các hàm thống kê (VD: `HAVING COUNT(MAK) > 2`).",
            "• Quy tắc vàng khi dùng `GROUP BY`: Các cột hiện trên `SELECT` phải nằm trong `GROUP BY` hoặc nằm trong hàm tổng hợp (`SUM, COUNT, AVG, MIN, MAX`)."
          ],
          "sql_demo": "SELECT MAK, COUNT(SoHD) AS SoLanMua FROM HOADON GROUP BY MAK HAVING COUNT(SoHD) >= 2;",
          "diagram": "sql_execution_order",
          "takeaway": "Nhớ câu thần chú: 'WHERE lọc dòng trước khi nhóm, HAVING lọc nhóm sau khi gom'."
        },
        {
          "id": "ch4-s3",
          "title": "3. Kết nối nhiều bảng (JOIN), Truy vấn lồng & DCL",
          "analogy": "INNER JOIN là 'phần giao ở giữa' hai vòng tròn; LEFT JOIN lấy 'trọn vẹn vòng bên trái' + phần khớp bên phải; Subquery là 'câu hỏi nhỏ nằm trong câu hỏi lớn'.",
          "explanation": [
            "**INNER JOIN**: Chỉ lấy các cặp khớp nhau ở cả 2 bảng (`KHACH.Mak = HOADON.Mak`).",
            "**LEFT / RIGHT OUTER JOIN**: Giữ toàn bộ dòng của bảng ưu tiên (trái hoặc phải) kể cả khi bảng kia chưa có dữ liệu khớp (các cột thiếu sẽ mang giá trị `NULL`). Rất hay dùng cho câu 'liệt kê khách hàng và hóa đơn của họ nếu có'.",
            "**Truy vấn lồng (Subquery)**:",
            "• **Phân cấp**: Truy vấn con chạy 1 lần trước (VD: `WHERE SLTON = (SELECT MAX(SLTON) FROM HANG)` hoặc `NOT IN` để tìm mặt hàng chưa từng được bán).",
            "• **Tương quan**: Truy vấn con tham chiếu cột bảng ngoài (`EXISTS`, `NOT EXISTS`), rất mạnh để làm bài toán 'đạt TẤT CẢ các môn ở HK2'!",
            "• **DCL**: `GRANT SELECT, INSERT ON KHACH TO GiaLinh WITH GRANT OPTION;` và `REVOKE DELETE ON HANG FROM GiaLinh;`."
          ],
          "sql_demo": "SELECT H.* FROM HANG H WHERE H.mah NOT IN (SELECT C.mah FROM CHITIETHD C);",
          "diagram": "sql_join_venn",
          "takeaway": "Bấm 'Thử ngay trong SQL Sandbox' để chạy thử các câu lệnh trên dữ liệu thật của QLHangHoa và QLSV!"
        }
      ],
      "quiz": [
        {
          "id": "q4-1",
          "question": "Trong câu lệnh SELECT có cả WHERE và HAVING, mệnh đề nào được xử lý trước?",
          "options": [
            "HAVING xử lý trước",
            "WHERE xử lý trước khi GROUP BY",
            "Chạy song song",
            "ORDER BY xử lý trước cả hai"
          ],
          "answer": 1,
          "explain": "Thứ tự chuẩn: FROM -> WHERE (lọc từng bộ) -> GROUP BY (gom nhóm) -> HAVING (lọc từng nhóm) -> SELECT -> ORDER BY."
        },
        {
          "id": "q4-2",
          "question": "Để tìm các mặt hàng CHƯA TỪNG ĐƯỢC BÁN (có trong HANG nhưng không có trong CHITIETHD), cách nào sau đây đúng?",
          "options": [
            "SELECT * FROM HANG WHERE mah IN (SELECT mah FROM CHITIETHD)",
            "SELECT * FROM HANG WHERE mah NOT IN (SELECT mah FROM CHITIETHD)",
            "SELECT * FROM HANG INNER JOIN CHITIETHD ON HANG.mah = CHITIETHD.mah",
            "SELECT * FROM HANG GROUP BY mah HAVING COUNT(*) > 0"
          ],
          "answer": 1,
          "explain": "Dùng NOT IN (hoặc NOT EXISTS / LEFT JOIN ... WHERE C.mah IS NULL) để tìm các mặt hàng chưa xuất hiện trong CHITIETHD."
        },
        {
          "id": "q4-3",
          "question": "Câu lệnh nào dùng để thu hồi quyền DELETE của tài khoản GiaLinh trên bảng HANG?",
          "options": [
            "DROP DELETE ON HANG FROM GiaLinh;",
            "DENY DELETE TO GiaLinh ON HANG;",
            "REVOKE DELETE ON HANG FROM GiaLinh;",
            "REMOVE GRANT DELETE ON HANG FROM GiaLinh;"
          ],
          "answer": 2,
          "explain": "Cú pháp chuẩn của DCL để hủy quyền đã cấp là REVOKE <quyền> ON <đối_tượng> FROM <tài_khoản>;"
        },
        {
          "id": "q4-4",
          "question": "Tại sao không viết được `SELECT MAH, MAX(AVG(SLB)) FROM ChitietHD GROUP BY MAH`?",
          "options": [
            "Vì SQL không cho phép lồng hai hàm thống kê (Max lồng Avg) trực tiếp như vậy",
            "Vì AVG chỉ dùng cho kiểu chuỗi",
            "Vì thiếu ORDER BY",
            "Vì phải dùng WHERE thay cho GROUP BY"
          ],
          "answer": 0,
          "explain": "Slide 75 Chương 4 chỉ rõ: SQL không cho phép lồng hàm thống kê trực tiếp; phải dùng `HAVING AVG(SLB) >= ALL (SELECT AVG(SLB) FROM ChitietHD GROUP BY MAH)`."
        }
      ]
    },
    {
      "id": "ch5",
      "number": 5,
      "title": "Phụ thuộc hàm, Bao đóng & Thuật toán Tìm khóa",
      "subtitle": "Hệ tiên đề Armstrong, tính X⁺ tự động, Phủ tối thiểu & Tìm mọi khóa",
      "pdf_file": "CSDL Chương 6.pdf",
      "hours": 7,
      "theory_hours": 5,
      "lab_hours": 2,
      "difficulty": "Trung bình - Khó (Hay ra thi)",
      "estimated_minutes": 50,
      "summary": "Hiểu tại sao bảng thiết kế kém gây 4 dị thường, nắm hệ tiên đề Armstrong, thuật toán tính Bao đóng X⁺, Phủ tối thiểu Fc và thuật toán tìm tất cả các khóa của lược đồ quan hệ.",
      "objectives": [
        "Nhận biết 4 dị thường (dư thừa, thêm, xóa, sửa) của lược đồ thiết kế kém",
        "Áp dụng 6 luật suy diễn Armstrong để chứng minh phụ thuộc hàm",
        "Tính nhanh Bao đóng tập thuộc tính X⁺ và kiểm tra X -> Y có thuộc F⁺",
        "Tìm Phủ tối thiểu Fc qua 3 bước chuẩn (Tách vế phải -> Bỏ thừa vế trái -> Bỏ PTH thừa)",
        "Tìm tất cả các khóa của lược đồ quan hệ R(U, F) bằng tập giao khóa X = U - ⋃(R - L)"
      ],
      "sections": [
        {
          "id": "ch5-s1",
          "title": "1. 4 Dị thường khi nhồi tất cả vào 1 bảng & Khái niệm Phụ thuộc hàm",
          "analogy": "Nếu bạn lưu chung Tên hãng, Thành phố và Sản phẩm trong 1 bảng Suppliers: S1 bán 2 món thì phải gõ 'Smith, London, 100' 2 lần! Xóa món cuối cùng thì mất luôn thông tin hãng Smith!",
          "explanation": [
            "**4 vấn đề của bảng thiết kế kém**: (1) **Dư thừa dữ liệu**, (2) **Dị thường khi thêm** (hãng mới chưa bán hàng -> product bị NULL), (3) **Dị thường khi xóa** (xóa món hàng duy nhất -> bay luôn hãng), (4) **Dị thường khi sửa** (sửa City ở 1 dòng mà quên dòng khác -> dữ liệu đá nhau).",
            "**Phụ thuộc hàm $X \\rightarrow Y$**: Nếu 2 dòng bất kỳ có cùng giá trị ở $X$ thì BẮT BUỘC có cùng giá trị ở $Y$ (VD: `MaH -> TenH, SLTon`).",
            "**PTH hiển nhiên** ($Y \\subseteq X$) vs **PTH nguyên tố / đầy đủ** (bỏ bất kỳ thuộc tính nào của $X$ thì không còn suy ra $Y$ được nữa)."
          ],
          "diagram": "anomaly_demo",
          "takeaway": "Phụ thuộc hàm là 'kính hiển vi' giúp phát hiện chỗ nào trong bảng bị phụ thuộc lộn xộn để tách bảng cho chuẩn."
        },
        {
          "id": "ch5-s2",
          "title": "2. Hệ luật dẫn Armstrong & Công cụ tính Bao đóng X⁺ + Tìm Khóa",
          "analogy": "Tính bao đóng $X^+$ giống như 'hiệu ứng domino': từ những quân cờ $X$ có sẵn trong tay, cứ thấy luật $W \\rightarrow Z$ nào có vế trái $W$ nằm gọn trong tay mình thì gom thêm $Z$ vào cho đến khi không gom thêm được nữa!",
          "explanation": [
            "**3 Tiên đề Armstrong**: (1) **Phản xạ** ($Y \\subseteq X \\Rightarrow X \\rightarrow Y$), (2) **Gia tăng** ($X \\rightarrow Y \\Rightarrow XZ \\rightarrow YZ$), (3) **Bắc cầu** ($X \\rightarrow Y, Y \\rightarrow Z \\Rightarrow X \\rightarrow Z$).",
            "**3 Luật bổ sung**: (4) **Tách** ($X \\rightarrow YZ \\Rightarrow X \\rightarrow Y$ & $X \\rightarrow Z$), (5) **Hợp** ($X \\rightarrow Y, X \\rightarrow Z \\Rightarrow X \\rightarrow YZ$), (6) **Tựa bắc cầu** ($X \\rightarrow Y, YZ \\rightarrow W \\Rightarrow XZ \\rightarrow W$).",
            "**Công thức tìm mọi khóa (Slide 43)**:",
            "1. Tính tập thuộc tính nguồn $X = U - \\bigcup_{L \\rightarrow R \\in F} (R - L)$ (tức là các thuộc tính **chỉ xuất hiện ở vế trái hoặc không xuất hiện ở F** — chắc chắn phải có mặt trong mọi khóa!).",
            "2. Nếu $X^+ = U$ thì $R$ có **1 khóa duy nhất** là $X$.",
            "3. Nếu $X^+ \\neq U$, thử ghép thêm từng thuộc tính (không phải nút lá thuần túy) vào $X$ để tìm các khóa tối tiểu $K$ sao cho $K^+ = U$.",
            "👉 **Hãy dùng Máy giải Bao đóng & Tìm khóa tương tác ngay bên dưới** để test mọi bài tập trong Slide Chương 5!"
          ],
          "diagram": "closure_key_solver",
          "takeaway": "Mẹo kiểm tra $X \\rightarrow Y \\in F^+$ cực nhanh: Chỉ cần tính $X^+$, nếu thấy $Y \\subseteq X^+$ là ĐÚNG!"
        },
        {
          "id": "ch5-s3",
          "title": "3. Phủ tối thiểu (Minimum Cover) $F_c$ trong 3 bước dễ nhớ",
          "analogy": "Phủ tối thiểu giống như rút gọn phân số: giữ nguyên sức mạnh suy diễn ($F_c^+ = F^+$) nhưng vứt bỏ hết chữ thừa bên trái và luật thừa lặp lại.",
          "explanation": [
            "**Bước 1 (Tách vế phải)**: Đưa mọi PTH về dạng vế phải chỉ có **1 thuộc tính** (VD: `A -> BC` tách thành `A -> B` và `A -> C`).",
            "**Bước 2 (Loại thuộc tính thừa bên vế trái)**: Với PTH có $\\ge 2$ thuộc tính vế trái như $AB \\rightarrow C$, thử tính $A^+$: nếu $A^+$ đã chứa $B$ (hoặc $C$) thì bỏ $B$; tương tự kiểm tra $B^+$.",
            "**Bước 3 (Loại PTH thừa)**: Lần lượt che đi 1 PTH $X \\rightarrow Y$, tính $X^+$ bằng các PTH còn lại: nếu vẫn ra được $Y$ thì PTH đó bị thừa -> xóa bỏ!"
          ],
          "diagram": "minimum_cover_steps",
          "takeaway": "Luôn làm đúng thứ tự: (1) Tách vế phải -> (2) Gọt vế trái -> (3) Xóa luật thừa. Làm ngược thứ tự dễ sót!"
        }
      ],
      "quiz": [
        {
          "id": "q5-1",
          "question": "Cho R(A,B,C,D) và F = {A -> BC, B -> C, AB -> D}. Tập thuộc tính khóa của R là gì?",
          "options": [
            "AB",
            "A",
            "B",
            "AC"
          ],
          "answer": 1,
          "explain": "Từ A ta có A⁺ = ABC (nhờ A -> BC), tiếp tục có AB ⊆ A⁺ nên suy ra D (nhờ AB -> D) => A⁺ = ABCD = U. Vậy khóa duy nhất là A!"
        },
        {
          "id": "q5-2",
          "question": "Theo thuật toán tìm giao các khóa X = U - ⋃(R - L), với R(A,B,C,D,G) và F = {B->C, C->B, A->GD}, tập X bằng gì?",
          "options": [
            "{A}",
            "{B, C}",
            "{G, D}",
            "Rỗng"
          ],
          "answer": 0,
          "explain": "Các vế phải trừ vế trái là {C, B, G, D}. Lấy U = {A,B,C,D,G} trừ đi {B,C,D,G} ta được X = {A}. (Ví dụ 4.26 trong slide)."
        },
        {
          "id": "q5-3",
          "question": "Trong 3 bước tìm Phủ tối thiểu Fc, bước ĐẦU TIÊN phải làm là gì?",
          "options": [
            "Xóa các phụ thuộc hàm dư thừa",
            "Tách vế phải để mỗi PTH chỉ còn 1 thuộc tính ở vế phải",
            "Loại bỏ thuộc tính dư thừa ở vế trái",
            "Tìm tất cả siêu khóa"
          ],
          "answer": 1,
          "explain": "Bước 1 luôn tách vế phải về 1 thuộc tính (dùng luật tách Armstrong), sau đó mới rút gọn vế trái (B2) và loại PTH thừa (B3)."
        },
        {
          "id": "q5-4",
          "question": "Cho F = {CD -> A, E -> B, DB -> C, C -> D}. Tính bao đóng (AC)⁺ thu được kết quả nào?",
          "options": [
            "AC",
            "ACD",
            "ACDB",
            "ABCDE"
          ],
          "answer": 1,
          "explain": "Bắt đầu ketqua = AC. Có C -> D => ACD. Không còn PTH nào có vế trái nằm trong ACD (DB thiếu B, CD cần D có rồi => ra A có rồi). Vậy (AC)⁺ = ACD."
        }
      ]
    },
    {
      "id": "ch6",
      "number": 6,
      "title": "Dạng chuẩn & Chuẩn hóa Lược đồ Quan hệ",
      "subtitle": "1NF, 2NF, 3NF và BCNF — Tách bảng khoa học để hết dị thường",
      "pdf_file": "CSDL Chương 1.pdf",
      "hours": 9,
      "theory_hours": 6,
      "lab_hours": 3,
      "difficulty": "Trọng tâm BTL & Vấn đáp",
      "estimated_minutes": 40,
      "summary": "Hoàn thiện chương cuối trong đề cương 45 tiết: hiểu bản chất 1NF -> 2NF -> 3NF -> BCNF và cách tách lược đồ không mất mát thông tin.",
      "objectives": [
        "Nhận biết bảng đã đạt chuẩn 1NF, 2NF, 3NF hay BCNF chưa",
        "Loại bỏ phụ thuộc hàm bộ phận để đạt chuẩn 2NF",
        "Loại bỏ phụ thuộc hàm bắc cầu để đạt chuẩn 3NF",
        "Phân biệt ranh giới giữa 3NF và BCNF khi vế trái không phải siêu khóa"
      ],
      "sections": [
        {
          "id": "ch6-s1",
          "title": "1. Thang bậc 4 Dạng chuẩn (1NF -> 2NF -> 3NF -> BCNF)",
          "analogy": "Chuẩn hóa giống như dọn tủ quần áo: 1NF là 'mỗi ô chỉ chứa 1 món đơn lẻ'; 2NF là 'mọi thứ phụ thuộc trọn vẹn vào cả bộ khóa'; 3NF là 'không bắc cầu qua đồ không phải khóa'; BCNF là 'mọi mũi tên đều xuất phát từ siêu khóa'.",
          "explanation": [
            "**1NF (First Normal Form)**: Mọi thuộc tính đều chứa **giá trị nguyên tử (đơn)**, không có thuộc tính đa trị hay nhóm lặp trong 1 ô.",
            "**2NF (Second Normal Form)**: Đạt 1NF + mọi thuộc tính không khóa **phụ thuộc hàm đầy đủ** vào khóa chính (không phụ thuộc vào 1 phần của khóa ghép). VD trong slide Chương 5: `CHITIETHD(SoHD, MaH, SL, DonGia)` có `MaH -> DonGia` => vi phạm 2NF vì `DonGia` chỉ phụ thuộc 1 phần khóa `MaH`!",
            "**3NF (Third Normal Form)**: Đạt 2NF + không có thuộc tính không khóa nào **phụ thuộc bắc cầu** vào khóa (với mọi $X \\rightarrow A$ không hiển nhiên: hoặc $X$ là siêu khóa, hoặc $A$ là thuộc tính khóa).",
            "**BCNF (Boyce-Codd NF)**: Mạnh hơn 3NF — với mọi $X \\rightarrow A$ không hiển nhiên thì **$X$ BẮT BUỘC phải là siêu khóa**."
          ],
          "diagram": "normalization_stepper",
          "takeaway": "Trong Bài tập lớn CSDL (Slide 7 Chương 1): yêu cầu chuẩn hóa lược đồ quan hệ về tối thiểu 3NF hoặc BCNF!"
        },
        {
          "id": "ch6-s2",
          "title": "2. Quy trình tách bảng chuẩn (Bảo toàn thông tin & Phụ thuộc hàm)",
          "analogy": "Khi tách 1 bảng lớn thành 2 bảng nhỏ, bạn phải giữ lại 1 cột chung (khóa) làm 'mối nối' để khi JOIN lại không bị sinh dòng rác (Lossless Join).",
          "explanation": [
            "**Tách vi phạm 2NF**: Đưa thuộc tính chỉ phụ thuộc 1 phần khóa $K_1$ sang bảng mới $(K_1, A)$ với $K_1$ làm khóa chính.",
            "**Tách vi phạm 3NF**: Nếu có bắc cầu $K \\rightarrow B \\rightarrow C$ (với $B$ không phải khóa), tách thành $R_1(K, B)$ và $R_2(B, C)$.",
            "**Kiểm tra mất mát thông tin**: Hai bảng $R_1, R_2$ tách từ $R$ không mất mát thông tin nếu $(R_1 \\cap R_2) \\rightarrow R_1$ hoặc $(R_1 \\cap R_2) \\rightarrow R_2$."
          ],
          "diagram": "normalization_stepper",
          "takeaway": "Thực tế khi đi làm: chuẩn 3NF/BCNF là điểm cân bằng vàng giữa dữ liệu sạch và tốc độ JOIN."
        }
      ],
      "quiz": [
        {
          "id": "q6-1",
          "question": "Quan hệ CHITIETHD(SoHD, MaH, SLDat, DonGia) với khóa (SoHD, MaH) và PTH MaH -> DonGia vi phạm dạng chuẩn nào đầu tiên?",
          "options": [
            "Vi phạm 1NF",
            "Vi phạm 2NF (phụ thuộc hàm bộ phận vào MaH)",
            "Đạt BCNF rồi",
            "Không vi phạm gì"
          ],
          "answer": 1,
          "explain": "DonGia là thuộc tính không khóa nhưng chỉ phụ thuộc vào 1 phần của khóa ghép (MaH), nên vi phạm 2NF."
        },
        {
          "id": "q6-2",
          "question": "Điều kiện để một lược đồ đạt BCNF là gì?",
          "options": [
            "Mọi thuộc tính đều nguyên tử",
            "Mọi PTH không hiển nhiên X -> A đều có X là siêu khóa",
            "Chỉ cần có ít nhất 1 khóa chính",
            "Không có khóa ngoại"
          ],
          "answer": 1,
          "explain": "BCNF yêu cầu mọi vế trái X của PTH không hiển nhiên X -> A phải là một siêu khóa."
        },
        {
          "id": "q6-3",
          "question": "Cho R(MaSV, TenSV, MaLop, TenLop) với MaSV -> TenSV, MaLop và MaLop -> TenLop. R đang ở dạng chuẩn cao nhất nào?",
          "options": [
            "1NF",
            "2NF (vi phạm 3NF do bắc cầu MaSV -> MaLop -> TenLop)",
            "3NF",
            "BCNF"
          ],
          "answer": 1,
          "explain": "Khóa chỉ có 1 thuộc tính MaSV nên tự động đạt 2NF, nhưng TenLop phụ thuộc bắc cầu qua MaLop nên chưa đạt 3NF."
        }
      ]
    }
  ],
  "presetRoadmaps": [
    {
      "id": "rm-standard",
      "name": "Lộ trình Chuẩn 45 Tiết (Đề cương BNQ)",
      "tag": "Mặc định · Toàn diện",
      "description": "Đi đúng lộ trình 6 chương theo đề cương 3 tín chỉ (30 tiết lý thuyết + 15 tiết bài tập/SQL) từ Slide Chương 1.",
      "target_weeks": 8,
      "steps": [
        {
          "id": "s1",
          "title": "Chương 1: Tổng quan Hệ CSDL & DBMS",
          "type": "chapter",
          "ref": "ch1",
          "est": "2 tiết"
        },
        {
          "id": "s2",
          "title": "Chương 2: Thiết kế CSDL & Vẽ mô hình ER",
          "type": "chapter",
          "ref": "ch2",
          "est": "5 tiết"
        },
        {
          "id": "s3",
          "title": "Chương 3: Mô hình Quan hệ & Đại số Quan hệ",
          "type": "chapter",
          "ref": "ch3",
          "est": "8 tiết"
        },
        {
          "id": "s4",
          "title": "Thực hành SQL Lab 1–3 (QLHangHoa)",
          "type": "sql",
          "ref": "sql-1",
          "est": "3 tiết"
        },
        {
          "id": "s5",
          "title": "Chương 4: Ngôn ngữ SQL (DDL, DML, Subquery)",
          "type": "chapter",
          "ref": "ch4",
          "est": "14 tiết"
        },
        {
          "id": "s6",
          "title": "Thực hành SQL Lab 4–6 (QLSV & COMPANY)",
          "type": "sql",
          "ref": "sql-4",
          "est": "3 tiết"
        },
        {
          "id": "s7",
          "title": "Chương 5: Phụ thuộc hàm, Bao đóng & Tìm khóa",
          "type": "chapter",
          "ref": "ch5",
          "est": "7 tiết"
        },
        {
          "id": "s8",
          "title": "Chương 6: Chuẩn hóa 1NF -> 3NF / BCNF & Ôn BTL",
          "type": "chapter",
          "ref": "ch6",
          "est": "9 tiết"
        }
      ]
    },
    {
      "id": "rm-exam",
      "name": "Lộ trình Cấp tốc Ôn Thi Vấn Đáp (7 Ngày)",
      "tag": "Mặc định · Ôn thi nhanh",
      "description": "Tập trung 100% vào các dạng bài chắc chắn gặp khi kiểm tra & vấn đáp: ER, Chuyển bảng, Đại số quan hệ, SQL GROUP BY, Tìm khóa.",
      "target_weeks": 1,
      "steps": [
        {
          "id": "e1",
          "title": "Ngày 1: Nắm chắc ký hiệu ER & Quy tắc (min, max)",
          "type": "chapter",
          "ref": "ch2",
          "est": "90 phút"
        },
        {
          "id": "e2",
          "title": "Ngày 2: 8 Quy tắc chuyển ER -> Bảng Quan hệ",
          "type": "chapter",
          "ref": "ch3",
          "est": "90 phút"
        },
        {
          "id": "e3",
          "title": "Ngày 3: Phép Chia (÷), Chọn, Chiếu, Join",
          "type": "chapter",
          "ref": "ch3",
          "est": "60 phút"
        },
        {
          "id": "e4",
          "title": "Ngày 4–5: Luyện 6 bài truy vấn SQL QLHangHoa & QLSV",
          "type": "sql",
          "ref": "sql-2",
          "est": "120 phút"
        },
        {
          "id": "e5",
          "title": "Ngày 6: Dùng Solver luyện 5 bài Bao đóng & Tìm khóa",
          "type": "chapter",
          "ref": "ch5",
          "est": "90 phút"
        },
        {
          "id": "e6",
          "title": "Ngày 7: Chuẩn hóa 2NF/3NF/BCNF & Làm BT&Lab tổng hợp",
          "type": "chapter",
          "ref": "ch6",
          "est": "90 phút"
        }
      ]
    },
    {
      "id": "rm-sql",
      "name": "Lộ trình Thực chiến SQL từ Con số 0",
      "tag": "Mặc định · Thực hành SQL",
      "description": "Dành cho người muốn viết SQL thành thạo nhanh nhất: học Mô hình bảng -> SELECT/JOIN -> GROUP BY -> Subquery trực tiếp trên Sandbox.",
      "target_weeks": 3,
      "steps": [
        {
          "id": "q1",
          "title": "Hiểu Bảng, Khóa chính & Khóa ngoại",
          "type": "chapter",
          "ref": "ch3",
          "est": "45 phút"
        },
        {
          "id": "q2",
          "title": "Toàn tập DDL, DML, SELECT & JOIN",
          "type": "chapter",
          "ref": "ch4",
          "est": "65 phút"
        },
        {
          "id": "q3",
          "title": "Thử thách SQL 1–3: Lọc & Thống kê QLHangHoa",
          "type": "sql",
          "ref": "sql-1",
          "est": "60 phút"
        },
        {
          "id": "q4",
          "title": "Thử thách SQL 4–6: JOIN & Subquery QLSV/COMPANY",
          "type": "sql",
          "ref": "sql-4",
          "est": "90 phút"
        }
      ]
    }
  ],
  "sqlChallenges": [
    {
      "id": "sql-1",
      "db": "QLHangHoa",
      "difficulty": "Dễ",
      "title": "Bài 1: Khách hàng ở Hà Nội",
      "prompt": "Liệt kê tất cả thông tin (`Mak`, `tenk`, `diachi`, `dienthoai`) của các khách hàng ở `Hà Nội`.",
      "hint": "Dùng SELECT * FROM KHACH WHERE diachi LIKE '%Hà Nội%';",
      "starter": "SELECT *\nFROM KHACH\nWHERE diachi = 'Hà Nội';",
      "solution": "SELECT * FROM KHACH WHERE diachi = 'Hà Nội';",
      "xp": 30
    },
    {
      "id": "sql-2",
      "db": "QLHangHoa",
      "difficulty": "Dễ",
      "title": "Bài 2: Top 3 mặt hàng tồn kho cao nhất",
      "prompt": "Hiển thị 3 mặt hàng (`mah`, `tenh`, `slton`) có số lượng tồn kho cao nhất, sắp xếp giảm dần theo `slton` (Slide 45 Ch.4).",
      "hint": "SQLite dùng LIMIT 3 ở cuối thay cho TOP 3.",
      "starter": "SELECT mah, tenh, slton\nFROM HANG\nORDER BY slton DESC\nLIMIT 3;",
      "solution": "SELECT mah, tenh, slton FROM HANG ORDER BY slton DESC LIMIT 3;",
      "xp": 40
    },
    {
      "id": "sql-3",
      "db": "QLHangHoa",
      "difficulty": "Trung bình",
      "title": "Bài 3: Khách hàng mua từ 2 hóa đơn trở lên",
      "prompt": "Cho biết mã khách (`Mak`) và số lần mua hàng (`so_lan_mua`) của các khách hàng có từ 2 hóa đơn trở lên (Slide 48 Ch.4).",
      "hint": "Dùng GROUP BY Mak kết hợp HAVING COUNT(SoHD) >= 2.",
      "starter": "SELECT Mak, COUNT(SoHD) AS so_lan_mua\nFROM HOADON\nGROUP BY Mak\nHAVING COUNT(SoHD) >= 2;",
      "solution": "SELECT Mak, COUNT(SoHD) AS so_lan_mua FROM HOADON GROUP BY Mak HAVING COUNT(SoHD) >= 2;",
      "xp": 50
    },
    {
      "id": "sql-4",
      "db": "QLHangHoa",
      "difficulty": "Trung bình",
      "title": "Bài 4: Mặt hàng chưa từng được bán",
      "prompt": "Tìm mã hàng (`mah`) và tên hàng (`tenh`) của những mặt hàng chưa từng xuất hiện trong `CHITIETHD` (Slide 73 Ch.4).",
      "hint": "Dùng NOT IN (SELECT mah FROM CHITIETHD).",
      "starter": "SELECT mah, tenh\nFROM HANG\nWHERE mah NOT IN (SELECT mah FROM CHITIETHD);",
      "solution": "SELECT mah, tenh FROM HANG WHERE mah NOT IN (SELECT mah FROM CHITIETHD);",
      "xp": 55
    },
    {
      "id": "sql-5",
      "db": "QLSV",
      "difficulty": "Trung bình",
      "title": "Bài 5: Điểm lần 1 môn CSDL của lớp TH1",
      "prompt": "Đưa ra `Masv`, `Hosv`, `Tensv`, `Diem` lần thi thứ nhất (`Lan = 1`) môn `CSDL` của sinh viên lớp `TH1` (BT 4.3 câu 5).",
      "hint": "Kết nối SINHVIEN và DIEMSV theo Masv, lọc Malop = 'TH1', Mamh = 'CSDL', Lan = 1.",
      "starter": "SELECT SV.Masv, SV.Hosv, SV.Tensv, D.Diem\nFROM SINHVIEN SV\nJOIN DIEMSV D ON SV.Masv = D.Masv\nWHERE SV.Malop = 'TH1' AND D.Mamh = 'CSDL' AND D.Lan = 1;",
      "solution": "SELECT SV.Masv, SV.Hosv, SV.Tensv, D.Diem FROM SINHVIEN SV JOIN DIEMSV D ON SV.Masv = D.Masv WHERE SV.Malop = 'TH1' AND D.Mamh = 'CSDL' AND D.Lan = 1;",
      "xp": 60
    },
    {
      "id": "sql-6",
      "db": "QLSV",
      "difficulty": "Khó",
      "title": "Bài 6: Sĩ số từng lớp theo thứ tự giảm dần",
      "prompt": "Thống kê mã lớp (`Malop`) và sĩ số sinh viên (`SiSo`) của từng lớp, sắp xếp `SiSo` giảm dần (BT 4.3 câu 10).",
      "hint": "Dùng LEFT JOIN LOP với SINHVIEN để không bỏ sót lớp chưa có sinh viên.",
      "starter": "SELECT L.Malop, COUNT(SV.Masv) AS SiSo\nFROM LOP L\nLEFT JOIN SINHVIEN SV ON L.Malop = SV.Malop\nGROUP BY L.Malop\nORDER BY SiSo DESC;",
      "solution": "SELECT L.Malop, COUNT(SV.Masv) AS SiSo FROM LOP L LEFT JOIN SINHVIEN SV ON L.Malop = SV.Malop GROUP BY L.Malop ORDER BY SiSo DESC;",
      "xp": 70
    },
    {
      "id": "sql-7",
      "db": "COMPANY",
      "difficulty": "Trung bình",
      "title": "Bài 7: Tổng giờ làm việc theo từng dự án",
      "prompt": "Liệt kê tên dự án (`Pname`) và tổng số giờ nhân viên tham gia (`TongGio`) trong CSDL COMPANY.",
      "hint": "JOIN bảng PROJECT với WORKS_ON qua Pnumber = Pno rồi GROUP BY Pname.",
      "starter": "SELECT P.Pname, SUM(W.Hours) AS TongGio\nFROM PROJECT P\nJOIN WORKS_ON W ON P.Pnumber = W.Pno\nGROUP BY P.Pname;",
      "solution": "SELECT P.Pname, SUM(W.Hours) AS TongGio FROM PROJECT P JOIN WORKS_ON W ON P.Pnumber = W.Pno GROUP BY P.Pname;",
      "xp": 65
    }
  ],
  "labExercises": [
    {
      "id": "lab-1",
      "chapter": "Chương 1 & 2",
      "title": "BT 2.2 & 2.3: Phân tích Thực thể & Lực lượng liên kết",
      "description": "Bài toán Đại học (Slide 58–59 Ch.2): Một Khoa quản lý nhiều Môn học, mỗi Môn học thuộc 1 Khoa. Mỗi Giáo viên dạy tối đa 4 môn và có thể không dạy môn nào.",
      "question": "Cặp lực lượng (min, max) đặt ở phía GIAO_VIEN trong liên kết DAY(GIAO_VIEN, MON_HOC) và phía KHOA trong liên kết QUAN_LY(KHOA, MON_HOC) lần lượt là gì?",
      "options": [
        "GIAO_VIEN có (0, 4); phía MON_HOC thuộc KHOA có (1, 1)",
        "GIAO_VIEN có (1, 4); phía MON_HOC thuộc KHOA có (0, N)",
        "GIAO_VIEN có (0, N); phía MON_HOC thuộc KHOA có (1, N)",
        "GIAO_VIEN có (1, 1); phía MON_HOC thuộc KHOA có (1, 1)"
      ],
      "answer": 0,
      "explain": "Giáo viên có thể không dạy môn nào (min=0) và dạy tối đa 4 môn (max=4). Mỗi môn học thuộc duy nhất 1 khoa nên phía MON_HOC có lực lượng (1, 1).",
      "xp": 35
    },
    {
      "id": "lab-2",
      "chapter": "Chương 3",
      "title": "BT 3.1: Tính Đại số quan hệ trên R1, R2, R3 (Slide 87)",
      "description": "Cho R1(A,B,C) = {(1,2,3), (4,5,6), (7,8,9)} và R2(A,B,C) = {(3,1,4), (1,2,3), (5,3,1)}.",
      "question": "Kết quả của phép toán Hiệu R1 − R2 gồm những bộ nào?",
      "options": [
        "{(1,2,3)}",
        "{(4,5,6), (7,8,9)}",
        "{(3,1,4), (5,3,1)}",
        "{(1,2,3), (4,5,6), (7,8,9), (3,1,4), (5,3,1)}"
      ],
      "answer": 1,
      "explain": "R1 − R2 giữ lại các bộ có trong R1 nhưng KHÔNG có trong R2. Bộ (1,2,3) nằm trong cả hai nên bị loại, còn {(4,5,6), (7,8,9)}.",
      "xp": 40
    },
    {
      "id": "lab-3",
      "chapter": "Chương 3",
      "title": "BT 3.4: Chuyển ER Ngân hàng sang Lược đồ Quan hệ (Slide 91)",
      "description": "Trong mô hình ER Ngân hàng: BANK(Code, Name, Addr) liên kết 1-N (liên kết xác định kép) với thực thể yếu BANK_BRANCH(Branch_no, Addr).",
      "question": "Sau khi áp dụng Quy tắc 2 chuyển sang Mô hình Quan hệ, khóa chính của bảng BANK_BRANCH là gì?",
      "options": [
        "Chỉ có Branch_no",
        "(Code, Branch_no) — trong đó Code là khóa ngoại trỏ về BANK",
        "Chỉ có Code",
        "(Name, Addr)"
      ],
      "answer": 1,
      "explain": "BANK_BRANCH là thực thể yếu phụ thuộc BANK, nên khóa chính là sự kết hợp giữa khóa ngoại Code (của BANK) và khóa cục bộ Branch_no.",
      "xp": 45
    },
    {
      "id": "lab-4",
      "chapter": "Chương 5",
      "title": "BT 5.4 Q1: Tìm khóa lược đồ Q1(ABCDEH)",
      "description": "Cho Q1(ABCDEH) với tập phụ thuộc hàm F = {AB -> C, CD -> E, AH -> B, B -> D, A -> D} (Slide 50 Ch.5).",
      "question": "Khóa duy nhất của Q1 là tập thuộc tính nào?",
      "options": [
        "AB",
        "AH",
        "AC",
        "AEH"
      ],
      "answer": 1,
      "explain": "A và H không xuất hiện ở vế phải nên giao khóa X = {A, H}. Tính (AH)⁺: AH -> B (AHB) -> AB -> C (AHBC) -> B -> D (AHBCD) -> CD -> E (AHBCDE) = U. Vậy AH là khóa duy nhất!",
      "xp": 55
    },
    {
      "id": "lab-5",
      "chapter": "Chương 5 & 6",
      "title": "BT 5.5: Tìm Phủ tối thiểu của R(ABCD)",
      "description": "Cho R(ABCD) với F = {A -> BC, B -> C, AB -> D} (Slide 50 Ch.5).",
      "question": "Phủ tối thiểu Fc của F là tập nào sau đây?",
      "options": [
        "{A -> B, B -> C, A -> D}",
        "{A -> BC, AB -> D}",
        "{A -> B, A -> C, B -> C}",
        "{B -> C, AB -> D}"
      ],
      "answer": 0,
      "explain": "B1 tách: {A->B, A->C, B->C, AB->D}. B2: trong AB->D, A⁺ = ABC ⊇ B nên B thừa => thành A->D. B3: A->C suy được từ A->B và B->C nên thừa => còn {A->B, B->C, A->D}.",
      "xp": 60
    }
  ],
  "schemas": {
    "QLHangHoa": [
      {
        "name": "KHACH",
        "columns": [
          {
            "name": "Mak",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "tenk",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "diachi",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "dienthoai",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Mak": "K01",
            "tenk": "Nguyễn Văn Anh",
            "diachi": "Hà Nội",
            "dienthoai": "0912345001"
          },
          {
            "Mak": "K02",
            "tenk": "Phạm Ngọc Bình",
            "diachi": "Hải Phòng",
            "dienthoai": "0912345002"
          },
          {
            "Mak": "K03",
            "tenk": "Nguyễn Hoa Cúc",
            "diachi": "Quảng Ninh",
            "dienthoai": "0912345003"
          },
          {
            "Mak": "K2000",
            "tenk": "Đinh Gia Linh",
            "diachi": "Hà Nội",
            "dienthoai": "048570581"
          }
        ]
      },
      {
        "name": "LOAIHANG",
        "columns": [
          {
            "name": "Maloai",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "tenloai",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Maloai": "L01",
            "tenloai": "Văn phòng phẩm"
          },
          {
            "Maloai": "L02",
            "tenloai": "Thiết bị tin học"
          },
          {
            "Maloai": "L03",
            "tenloai": "Giấy & Sổ tay"
          }
        ]
      },
      {
        "name": "HANG",
        "columns": [
          {
            "name": "mah",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "tenh",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "slton",
            "type": "INTEGER",
            "pk": false
          },
          {
            "name": "maloai",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "mah": "H01",
            "tenh": "Bút bi Thiên Long",
            "slton": 250,
            "maloai": "L01"
          },
          {
            "mah": "H02",
            "tenh": "Chuột không dây Logitech",
            "slton": 45,
            "maloai": "L02"
          },
          {
            "mah": "H03",
            "tenh": "Giấy A4 Double A",
            "slton": 180,
            "maloai": "L03"
          },
          {
            "mah": "H04",
            "tenh": "Bàn phím cơ Keychron",
            "slton": 18,
            "maloai": "L02"
          }
        ]
      },
      {
        "name": "HOADON",
        "columns": [
          {
            "name": "SoHD",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "ngayHD",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Mak",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "SoHD": "HD01",
            "ngayHD": "2026-01-15",
            "Mak": "K01"
          },
          {
            "SoHD": "HD02",
            "ngayHD": "2026-02-02",
            "Mak": "K02"
          },
          {
            "SoHD": "HD03",
            "ngayHD": "2026-02-14",
            "Mak": "K01"
          },
          {
            "SoHD": "HD04",
            "ngayHD": "2026-03-01",
            "Mak": "K2000"
          }
        ]
      },
      {
        "name": "CHITIETHD",
        "columns": [
          {
            "name": "SoHD",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "mah",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "slb",
            "type": "INTEGER",
            "pk": false
          },
          {
            "name": "dgia",
            "type": "REAL",
            "pk": false
          }
        ],
        "sample": [
          {
            "SoHD": "HD01",
            "mah": "H01",
            "slb": 20,
            "dgia": 5000.0
          },
          {
            "SoHD": "HD01",
            "mah": "H03",
            "slb": 5,
            "dgia": 85000.0
          },
          {
            "SoHD": "HD02",
            "mah": "H02",
            "slb": 2,
            "dgia": 350000.0
          },
          {
            "SoHD": "HD03",
            "mah": "H04",
            "slb": 1,
            "dgia": 1650000.0
          }
        ]
      }
    ],
    "QLSV": [
      {
        "name": "KHOA",
        "columns": [
          {
            "name": "Makh",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Vpkh",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Makh": "CNTT",
            "Vpkh": "Nhà C1 - Tầng 2"
          },
          {
            "Makh": "KT",
            "Vpkh": "Nhà B2 - Tầng 1"
          }
        ]
      },
      {
        "name": "LOP",
        "columns": [
          {
            "name": "Malop",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Makh",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Malop": "TH1",
            "Makh": "CNTT"
          },
          {
            "Malop": "TH2",
            "Makh": "CNTT"
          },
          {
            "Malop": "KT1",
            "Makh": "KT"
          }
        ]
      },
      {
        "name": "SINHVIEN",
        "columns": [
          {
            "name": "Masv",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Hosv",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Tensv",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Nssv",
            "type": "INTEGER",
            "pk": false
          },
          {
            "name": "Dcsv",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Loptr",
            "type": "INTEGER",
            "pk": false
          },
          {
            "name": "Malop",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Masv": "SV01",
            "Hosv": "Nguyễn Văn",
            "Tensv": "Anh",
            "Nssv": 2005,
            "Dcsv": "Hà Nội",
            "Loptr": 1,
            "Malop": "TH1"
          },
          {
            "Masv": "SV02",
            "Hosv": "Đinh Gia",
            "Tensv": "Linh",
            "Nssv": 2005,
            "Dcsv": "Hà Nội",
            "Loptr": 0,
            "Malop": "TH1"
          },
          {
            "Masv": "SV03",
            "Hosv": "Phạm Ngọc",
            "Tensv": "Bình",
            "Nssv": 2005,
            "Dcsv": "Hải Phòng",
            "Loptr": 0,
            "Malop": "TH1"
          },
          {
            "Masv": "SV04",
            "Hosv": "Nguyễn Hoa",
            "Tensv": "Cúc",
            "Nssv": 2005,
            "Dcsv": "Quảng Ninh",
            "Loptr": 1,
            "Malop": "TH2"
          }
        ]
      },
      {
        "name": "MONHOC",
        "columns": [
          {
            "name": "Mamh",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Tenmh",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "LT",
            "type": "INTEGER",
            "pk": false
          },
          {
            "name": "TH",
            "type": "INTEGER",
            "pk": false
          }
        ],
        "sample": [
          {
            "Mamh": "CSDL",
            "Tenmh": "Cơ sở dữ liệu",
            "LT": 30,
            "TH": 15
          },
          {
            "Mamh": "CTDL",
            "Tenmh": "Cấu trúc dữ liệu",
            "LT": 30,
            "TH": 15
          },
          {
            "Mamh": "MMT",
            "Tenmh": "Mạng máy tính",
            "LT": 30,
            "TH": 15
          }
        ]
      },
      {
        "name": "CTHOC",
        "columns": [
          {
            "name": "Malop",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "HK",
            "type": "INTEGER",
            "pk": true
          },
          {
            "name": "Mamh",
            "type": "TEXT",
            "pk": true
          }
        ],
        "sample": [
          {
            "Malop": "TH1",
            "HK": 1,
            "Mamh": "CTDL"
          },
          {
            "Malop": "TH1",
            "HK": 2,
            "Mamh": "CSDL"
          },
          {
            "Malop": "TH1",
            "HK": 2,
            "Mamh": "MMT"
          },
          {
            "Malop": "TH2",
            "HK": 2,
            "Mamh": "CSDL"
          }
        ]
      },
      {
        "name": "DIEMSV",
        "columns": [
          {
            "name": "Masv",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Mamh",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Lan",
            "type": "INTEGER",
            "pk": true
          },
          {
            "name": "Diem",
            "type": "REAL",
            "pk": false
          }
        ],
        "sample": [
          {
            "Masv": "SV01",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 8.5
          },
          {
            "Masv": "SV02",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 9.5
          },
          {
            "Masv": "SV03",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 4.0
          },
          {
            "Masv": "SV03",
            "Mamh": "CSDL",
            "Lan": 2,
            "Diem": 7.5
          }
        ]
      }
    ],
    "COMPANY": [
      {
        "name": "DEPARTMENT",
        "columns": [
          {
            "name": "Dnumber",
            "type": "INTEGER",
            "pk": true
          },
          {
            "name": "Dname",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Mgr_ssn",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Mgr_start_date",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Dnumber": 1,
            "Dname": "Headquarters",
            "Mgr_ssn": "888665555",
            "Mgr_start_date": "1981-06-19"
          },
          {
            "Dnumber": 4,
            "Dname": "Administration",
            "Mgr_ssn": "987654321",
            "Mgr_start_date": "1995-01-01"
          },
          {
            "Dnumber": 5,
            "Dname": "Research",
            "Mgr_ssn": "333445555",
            "Mgr_start_date": "1988-05-22"
          }
        ]
      },
      {
        "name": "EMPLOYEE",
        "columns": [
          {
            "name": "Ssn",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Fname",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Minit",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Lname",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Bdate",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Address",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Sex",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Salary",
            "type": "REAL",
            "pk": false
          },
          {
            "name": "Super_ssn",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Dno",
            "type": "INTEGER",
            "pk": false
          }
        ],
        "sample": [
          {
            "Ssn": "123456789",
            "Fname": "John",
            "Minit": "B",
            "Lname": "Smith",
            "Bdate": "1965-01-09",
            "Address": "731 Fondren, Houston, TX",
            "Sex": "M",
            "Salary": 30000.0,
            "Super_ssn": "333445555",
            "Dno": 5
          },
          {
            "Ssn": "333445555",
            "Fname": "Franklin",
            "Minit": "T",
            "Lname": "Wong",
            "Bdate": "1955-12-08",
            "Address": "638 Voss, Houston, TX",
            "Sex": "M",
            "Salary": 40000.0,
            "Super_ssn": "888665555",
            "Dno": 5
          },
          {
            "Ssn": "999887777",
            "Fname": "Alicia",
            "Minit": "J",
            "Lname": "Zelaya",
            "Bdate": "1968-01-19",
            "Address": "3321 Castle, Spring, TX",
            "Sex": "F",
            "Salary": 25000.0,
            "Super_ssn": "987654321",
            "Dno": 4
          },
          {
            "Ssn": "987654321",
            "Fname": "Jennifer",
            "Minit": "S",
            "Lname": "Wallace",
            "Bdate": "1941-06-20",
            "Address": "291 Berry, Bellaire, TX",
            "Sex": "F",
            "Salary": 43000.0,
            "Super_ssn": "888665555",
            "Dno": 4
          }
        ]
      },
      {
        "name": "DEPT_LOCATIONS",
        "columns": [
          {
            "name": "Dnumber",
            "type": "INTEGER",
            "pk": true
          },
          {
            "name": "Dlocation",
            "type": "TEXT",
            "pk": true
          }
        ],
        "sample": [
          {
            "Dnumber": 1,
            "Dlocation": "Houston"
          },
          {
            "Dnumber": 4,
            "Dlocation": "Stafford"
          },
          {
            "Dnumber": 5,
            "Dlocation": "Bellaire"
          },
          {
            "Dnumber": 5,
            "Dlocation": "Sugarland"
          }
        ]
      },
      {
        "name": "PROJECT",
        "columns": [
          {
            "name": "Pnumber",
            "type": "INTEGER",
            "pk": true
          },
          {
            "name": "Pname",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Plocation",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Dnum",
            "type": "INTEGER",
            "pk": false
          }
        ],
        "sample": [
          {
            "Pnumber": 1,
            "Pname": "ProductX",
            "Plocation": "Bellaire",
            "Dnum": 5
          },
          {
            "Pnumber": 2,
            "Pname": "ProductY",
            "Plocation": "Sugarland",
            "Dnum": 5
          },
          {
            "Pnumber": 10,
            "Pname": "Computerization",
            "Plocation": "Stafford",
            "Dnum": 4
          },
          {
            "Pnumber": 20,
            "Pname": "Reorganization",
            "Plocation": "Houston",
            "Dnum": 1
          }
        ]
      },
      {
        "name": "WORKS_ON",
        "columns": [
          {
            "name": "Essn",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Pno",
            "type": "INTEGER",
            "pk": true
          },
          {
            "name": "Hours",
            "type": "REAL",
            "pk": false
          }
        ],
        "sample": [
          {
            "Essn": "123456789",
            "Pno": 1,
            "Hours": 32.5
          },
          {
            "Essn": "123456789",
            "Pno": 2,
            "Hours": 7.5
          },
          {
            "Essn": "333445555",
            "Pno": 2,
            "Hours": 10.0
          },
          {
            "Essn": "333445555",
            "Pno": 10,
            "Hours": 10.0
          }
        ]
      },
      {
        "name": "DEPENDENT",
        "columns": [
          {
            "name": "Essn",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Dependent_name",
            "type": "TEXT",
            "pk": true
          },
          {
            "name": "Sex",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Bdate",
            "type": "TEXT",
            "pk": false
          },
          {
            "name": "Relationship",
            "type": "TEXT",
            "pk": false
          }
        ],
        "sample": [
          {
            "Essn": "333445555",
            "Dependent_name": "Alice",
            "Sex": "F",
            "Bdate": "1986-04-05",
            "Relationship": "Daughter"
          },
          {
            "Essn": "123456789",
            "Dependent_name": "Michael",
            "Sex": "M",
            "Bdate": "1988-01-04",
            "Relationship": "Son"
          }
        ]
      }
    ]
  },
  "sampleDbs": {
    "QLHangHoa": {
      "KHACH": {
        "columns": [
          "Mak",
          "tenk",
          "diachi",
          "dienthoai"
        ],
        "rows": [
          {
            "Mak": "K01",
            "tenk": "Nguyễn Văn Anh",
            "diachi": "Hà Nội",
            "dienthoai": "0912345001"
          },
          {
            "Mak": "K02",
            "tenk": "Phạm Ngọc Bình",
            "diachi": "Hải Phòng",
            "dienthoai": "0912345002"
          },
          {
            "Mak": "K03",
            "tenk": "Nguyễn Hoa Cúc",
            "diachi": "Quảng Ninh",
            "dienthoai": "0912345003"
          },
          {
            "Mak": "K2000",
            "tenk": "Đinh Gia Linh",
            "diachi": "Hà Nội",
            "dienthoai": "048570581"
          },
          {
            "Mak": "K05",
            "tenk": "Trần Minh Đức",
            "diachi": "Đà Nẵng",
            "dienthoai": "0912345005"
          }
        ]
      },
      "LOAIHANG": {
        "columns": [
          "Maloai",
          "tenloai"
        ],
        "rows": [
          {
            "Maloai": "L01",
            "tenloai": "Văn phòng phẩm"
          },
          {
            "Maloai": "L02",
            "tenloai": "Thiết bị tin học"
          },
          {
            "Maloai": "L03",
            "tenloai": "Giấy & Sổ tay"
          }
        ]
      },
      "HANG": {
        "columns": [
          "mah",
          "tenh",
          "slton",
          "maloai"
        ],
        "rows": [
          {
            "mah": "H01",
            "tenh": "Bút bi Thiên Long",
            "slton": 250,
            "maloai": "L01"
          },
          {
            "mah": "H02",
            "tenh": "Chuột không dây Logitech",
            "slton": 45,
            "maloai": "L02"
          },
          {
            "mah": "H03",
            "tenh": "Giấy A4 Double A",
            "slton": 180,
            "maloai": "L03"
          },
          {
            "mah": "H04",
            "tenh": "Bàn phím cơ Keychron",
            "slton": 18,
            "maloai": "L02"
          },
          {
            "mah": "H05",
            "tenh": "Sổ bìa da A5",
            "slton": 120,
            "maloai": "L03"
          },
          {
            "mah": "H06",
            "tenh": "Máy chiếu Epson X500",
            "slton": 5,
            "maloai": "L02"
          }
        ]
      },
      "HOADON": {
        "columns": [
          "SoHD",
          "ngayHD",
          "Mak"
        ],
        "rows": [
          {
            "SoHD": "HD01",
            "ngayHD": "2026-01-15",
            "Mak": "K01"
          },
          {
            "SoHD": "HD02",
            "ngayHD": "2026-02-02",
            "Mak": "K02"
          },
          {
            "SoHD": "HD03",
            "ngayHD": "2026-02-14",
            "Mak": "K01"
          },
          {
            "SoHD": "HD04",
            "ngayHD": "2026-03-01",
            "Mak": "K2000"
          },
          {
            "SoHD": "HD05",
            "ngayHD": "2026-03-10",
            "Mak": "K2000"
          },
          {
            "SoHD": "HD06",
            "ngayHD": "2026-03-18",
            "Mak": "K2000"
          }
        ]
      },
      "CHITIETHD": {
        "columns": [
          "SoHD",
          "mah",
          "slb",
          "dgia"
        ],
        "rows": [
          {
            "SoHD": "HD01",
            "mah": "H01",
            "slb": 20,
            "dgia": 5000.0
          },
          {
            "SoHD": "HD01",
            "mah": "H03",
            "slb": 5,
            "dgia": 85000.0
          },
          {
            "SoHD": "HD02",
            "mah": "H02",
            "slb": 2,
            "dgia": 350000.0
          },
          {
            "SoHD": "HD03",
            "mah": "H04",
            "slb": 1,
            "dgia": 1650000.0
          },
          {
            "SoHD": "HD04",
            "mah": "H01",
            "slb": 10,
            "dgia": 5000.0
          },
          {
            "SoHD": "HD05",
            "mah": "H03",
            "slb": 3,
            "dgia": 85000.0
          },
          {
            "SoHD": "HD06",
            "mah": "H02",
            "slb": 1,
            "dgia": 350000.0
          }
        ]
      }
    },
    "QLSV": {
      "KHOA": {
        "columns": [
          "Makh",
          "Vpkh"
        ],
        "rows": [
          {
            "Makh": "CNTT",
            "Vpkh": "Nhà C1 - Tầng 2"
          },
          {
            "Makh": "KT",
            "Vpkh": "Nhà B2 - Tầng 1"
          }
        ]
      },
      "LOP": {
        "columns": [
          "Malop",
          "Makh"
        ],
        "rows": [
          {
            "Malop": "TH1",
            "Makh": "CNTT"
          },
          {
            "Malop": "TH2",
            "Makh": "CNTT"
          },
          {
            "Malop": "KT1",
            "Makh": "KT"
          }
        ]
      },
      "SINHVIEN": {
        "columns": [
          "Masv",
          "Hosv",
          "Tensv",
          "Nssv",
          "Dcsv",
          "Loptr",
          "Malop"
        ],
        "rows": [
          {
            "Masv": "SV01",
            "Hosv": "Nguyễn Văn",
            "Tensv": "Anh",
            "Nssv": 2005,
            "Dcsv": "Hà Nội",
            "Loptr": 1,
            "Malop": "TH1"
          },
          {
            "Masv": "SV02",
            "Hosv": "Đinh Gia",
            "Tensv": "Linh",
            "Nssv": 2005,
            "Dcsv": "Hà Nội",
            "Loptr": 0,
            "Malop": "TH1"
          },
          {
            "Masv": "SV03",
            "Hosv": "Phạm Ngọc",
            "Tensv": "Bình",
            "Nssv": 2005,
            "Dcsv": "Hải Phòng",
            "Loptr": 0,
            "Malop": "TH1"
          },
          {
            "Masv": "SV04",
            "Hosv": "Nguyễn Hoa",
            "Tensv": "Cúc",
            "Nssv": 2005,
            "Dcsv": "Quảng Ninh",
            "Loptr": 1,
            "Malop": "TH2"
          },
          {
            "Masv": "SV05",
            "Hosv": "Lê Hoàng",
            "Tensv": "Nam",
            "Nssv": 2005,
            "Dcsv": "Nam Định",
            "Loptr": 0,
            "Malop": "TH2"
          }
        ]
      },
      "MONHOC": {
        "columns": [
          "Mamh",
          "Tenmh",
          "LT",
          "TH"
        ],
        "rows": [
          {
            "Mamh": "CSDL",
            "Tenmh": "Cơ sở dữ liệu",
            "LT": 30,
            "TH": 15
          },
          {
            "Mamh": "CTDL",
            "Tenmh": "Cấu trúc dữ liệu",
            "LT": 30,
            "TH": 15
          },
          {
            "Mamh": "MMT",
            "Tenmh": "Mạng máy tính",
            "LT": 30,
            "TH": 15
          }
        ]
      },
      "CTHOC": {
        "columns": [
          "Malop",
          "HK",
          "Mamh"
        ],
        "rows": [
          {
            "Malop": "TH1",
            "HK": 1,
            "Mamh": "CTDL"
          },
          {
            "Malop": "TH1",
            "HK": 2,
            "Mamh": "CSDL"
          },
          {
            "Malop": "TH1",
            "HK": 2,
            "Mamh": "MMT"
          },
          {
            "Malop": "TH2",
            "HK": 2,
            "Mamh": "CSDL"
          }
        ]
      },
      "DIEMSV": {
        "columns": [
          "Masv",
          "Mamh",
          "Lan",
          "Diem"
        ],
        "rows": [
          {
            "Masv": "SV01",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 8.5
          },
          {
            "Masv": "SV02",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 9.5
          },
          {
            "Masv": "SV03",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 4.0
          },
          {
            "Masv": "SV03",
            "Mamh": "CSDL",
            "Lan": 2,
            "Diem": 7.5
          },
          {
            "Masv": "SV04",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 8.0
          },
          {
            "Masv": "SV05",
            "Mamh": "CSDL",
            "Lan": 1,
            "Diem": 6.5
          },
          {
            "Masv": "SV01",
            "Mamh": "CTDL",
            "Lan": 1,
            "Diem": 8.0
          },
          {
            "Masv": "SV02",
            "Mamh": "CTDL",
            "Lan": 1,
            "Diem": 9.0
          }
        ]
      }
    },
    "COMPANY": {
      "DEPARTMENT": {
        "columns": [
          "Dnumber",
          "Dname",
          "Mgr_ssn",
          "Mgr_start_date"
        ],
        "rows": [
          {
            "Dnumber": 1,
            "Dname": "Headquarters",
            "Mgr_ssn": "888665555",
            "Mgr_start_date": "1981-06-19"
          },
          {
            "Dnumber": 4,
            "Dname": "Administration",
            "Mgr_ssn": "987654321",
            "Mgr_start_date": "1995-01-01"
          },
          {
            "Dnumber": 5,
            "Dname": "Research",
            "Mgr_ssn": "333445555",
            "Mgr_start_date": "1988-05-22"
          }
        ]
      },
      "EMPLOYEE": {
        "columns": [
          "Ssn",
          "Fname",
          "Minit",
          "Lname",
          "Bdate",
          "Address",
          "Sex",
          "Salary",
          "Super_ssn",
          "Dno"
        ],
        "rows": [
          {
            "Ssn": "123456789",
            "Fname": "John",
            "Minit": "B",
            "Lname": "Smith",
            "Bdate": "1965-01-09",
            "Address": "731 Fondren, Houston, TX",
            "Sex": "M",
            "Salary": 30000.0,
            "Super_ssn": "333445555",
            "Dno": 5
          },
          {
            "Ssn": "333445555",
            "Fname": "Franklin",
            "Minit": "T",
            "Lname": "Wong",
            "Bdate": "1955-12-08",
            "Address": "638 Voss, Houston, TX",
            "Sex": "M",
            "Salary": 40000.0,
            "Super_ssn": "888665555",
            "Dno": 5
          },
          {
            "Ssn": "999887777",
            "Fname": "Alicia",
            "Minit": "J",
            "Lname": "Zelaya",
            "Bdate": "1968-01-19",
            "Address": "3321 Castle, Spring, TX",
            "Sex": "F",
            "Salary": 25000.0,
            "Super_ssn": "987654321",
            "Dno": 4
          },
          {
            "Ssn": "987654321",
            "Fname": "Jennifer",
            "Minit": "S",
            "Lname": "Wallace",
            "Bdate": "1941-06-20",
            "Address": "291 Berry, Bellaire, TX",
            "Sex": "F",
            "Salary": 43000.0,
            "Super_ssn": "888665555",
            "Dno": 4
          },
          {
            "Ssn": "888665555",
            "Fname": "James",
            "Minit": "E",
            "Lname": "Borg",
            "Bdate": "1937-11-10",
            "Address": "450 Stone, Houston, TX",
            "Sex": "M",
            "Salary": 55000.0,
            "Super_ssn": null,
            "Dno": 1
          }
        ]
      },
      "DEPT_LOCATIONS": {
        "columns": [
          "Dnumber",
          "Dlocation"
        ],
        "rows": [
          {
            "Dnumber": 1,
            "Dlocation": "Houston"
          },
          {
            "Dnumber": 4,
            "Dlocation": "Stafford"
          },
          {
            "Dnumber": 5,
            "Dlocation": "Bellaire"
          },
          {
            "Dnumber": 5,
            "Dlocation": "Sugarland"
          }
        ]
      },
      "PROJECT": {
        "columns": [
          "Pnumber",
          "Pname",
          "Plocation",
          "Dnum"
        ],
        "rows": [
          {
            "Pnumber": 1,
            "Pname": "ProductX",
            "Plocation": "Bellaire",
            "Dnum": 5
          },
          {
            "Pnumber": 2,
            "Pname": "ProductY",
            "Plocation": "Sugarland",
            "Dnum": 5
          },
          {
            "Pnumber": 10,
            "Pname": "Computerization",
            "Plocation": "Stafford",
            "Dnum": 4
          },
          {
            "Pnumber": 20,
            "Pname": "Reorganization",
            "Plocation": "Houston",
            "Dnum": 1
          }
        ]
      },
      "WORKS_ON": {
        "columns": [
          "Essn",
          "Pno",
          "Hours"
        ],
        "rows": [
          {
            "Essn": "123456789",
            "Pno": 1,
            "Hours": 32.5
          },
          {
            "Essn": "123456789",
            "Pno": 2,
            "Hours": 7.5
          },
          {
            "Essn": "333445555",
            "Pno": 2,
            "Hours": 10.0
          },
          {
            "Essn": "333445555",
            "Pno": 10,
            "Hours": 10.0
          },
          {
            "Essn": "999887777",
            "Pno": 10,
            "Hours": 30.0
          },
          {
            "Essn": "987654321",
            "Pno": 20,
            "Hours": 15.0
          }
        ]
      },
      "DEPENDENT": {
        "columns": [
          "Essn",
          "Dependent_name",
          "Sex",
          "Bdate",
          "Relationship"
        ],
        "rows": [
          {
            "Essn": "333445555",
            "Dependent_name": "Alice",
            "Sex": "F",
            "Bdate": "1986-04-05",
            "Relationship": "Daughter"
          },
          {
            "Essn": "123456789",
            "Dependent_name": "Michael",
            "Sex": "M",
            "Bdate": "1988-01-04",
            "Relationship": "Son"
          }
        ]
      }
    }
  }
};
