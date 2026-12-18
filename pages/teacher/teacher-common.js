/* BNQ Teacher Portal — Dữ liệu dùng chung & tiện ích cho 5 màn hình Giảng viên
   Hỗ trợ lưu trữ cục bộ (localStorage) để thao tác CRUD mượt mà ngay cả khi mở file:// */

window.BNQTeacher = (function () {
  const KEYS = {
    schemas: "bnq_teacher_schemas_v1",
    exercises: "bnq_teacher_exercises_v1",
    submissions: "bnq_teacher_submissions_v1",
  };

  const CHAPTERS = [
    { id: 1, code: "Chương 1", name: "Tổng quan CSDL & Kiến trúc 3 mức" },
    { id: 2, code: "Chương 2", name: "Mô hình Thực thể Liên kết (ER/EER)" },
    { id: 3, code: "Chương 3", name: "Mô hình Quan hệ & Đại số quan hệ" },
    { id: 4, code: "Chương 4", name: "Ngôn ngữ truy vấn SQL (DDL/DML)" },
    { id: 5, code: "Chương 5", name: "Phụ thuộc hàm & Chuẩn hóa (1NF–BCNF)" },
    { id: 6, code: "Chương 6", name: "Giao tác, Chỉ mục & Bảo mật CSDL" },
  ];

  const CLASSES = [
    { id: "CSDL-K65-01", name: "Cơ sở dữ liệu — Lớp 01 (K65)", semester: "HK1 2026-2027", studentCount: 42 },
    { id: "CSDL-K65-02", name: "Cơ sở dữ liệu — Lớp 02 (K65)", semester: "HK1 2026-2027", studentCount: 38 },
  ];

  const STUDENTS = [
    { username: "sv_minhanh", fullName: "Nguyễn Minh Anh", classId: "CSDL-K65-01", chaptersDone: 6, erDone: 8, erTotal: 8, sqlDone: 14, sqlTotal: 15, xp: 940, avgSql: 9.2, avgEr: 9.0 },
    { username: "sv_quanghuy", fullName: "Trần Quang Huy", classId: "CSDL-K65-01", chaptersDone: 5, erDone: 6, erTotal: 8, sqlDone: 11, sqlTotal: 15, xp: 760, avgSql: 8.1, avgEr: 7.5 },
    { username: "sv_thuytrang", fullName: "Lê Thùy Trang", classId: "CSDL-K65-01", chaptersDone: 4, erDone: 5, erTotal: 8, sqlDone: 9, sqlTotal: 15, xp: 610, avgSql: 7.4, avgEr: 7.8 },
    { username: "sv_ducthinh", fullName: "Phạm Đức Thịnh", classId: "CSDL-K65-01", chaptersDone: 2, erDone: 2, erTotal: 8, sqlDone: 4, sqlTotal: 15, xp: 290, avgSql: 5.2, avgEr: 4.8 },
    { username: "sv_hoangnam", fullName: "Vũ Hoàng Nam", classId: "CSDL-K65-02", chaptersDone: 6, erDone: 7, erTotal: 8, sqlDone: 13, sqlTotal: 15, xp: 880, avgSql: 8.8, avgEr: 8.4 },
    { username: "sv_ngocmai", fullName: "Đỗ Ngọc Mai", classId: "CSDL-K65-02", chaptersDone: 5, erDone: 7, erTotal: 8, sqlDone: 10, sqlTotal: 15, xp: 720, avgSql: 7.6, avgEr: 8.5 },
    { username: "sv_tuananh", fullName: "Bùi Tuấn Anh", classId: "CSDL-K65-02", chaptersDone: 3, erDone: 3, erTotal: 8, sqlDone: 6, sqlTotal: 15, xp: 410, avgSql: 6.0, avgEr: 5.5 },
    { username: "sv_khanhlinh", fullName: "Hoàng Khánh Linh", classId: "CSDL-K65-02", chaptersDone: 1, erDone: 1, erTotal: 8, sqlDone: 2, sqlTotal: 15, xp: 140, avgSql: 4.5, avgEr: 4.2 },
  ];

  const DEFAULT_SCHEMAS = [
    {
      id: "sch-qlhh",
      name: "QLHangHoa",
      chapter: "Chương 4 · SQL & Chương 2 · ER",
      usage: "Học liệu chính & Bài tập SQL",
      description: "Lược đồ quản lý bán hàng gồm Khách hàng, Hóa đơn, Mặt hàng và Chi tiết hóa đơn.",
      updatedAt: "2026-12-15",
      tables: [
        {
          name: "KHACHHANG",
          columns: [
            { name: "MaKH", type: "VARCHAR(10)", pk: true, notNull: true, unique: true, fk: "" },
            { name: "TenKH", type: "NVARCHAR(100)", pk: false, notNull: true, unique: false, fk: "" },
            { name: "DiaChi", type: "NVARCHAR(200)", pk: false, notNull: false, unique: false, fk: "" },
            { name: "SoDT", type: "VARCHAR(15)", pk: false, notNull: false, unique: true, fk: "" },
          ],
        },
        {
          name: "HOADON",
          columns: [
            { name: "SoHD", type: "VARCHAR(10)", pk: true, notNull: true, unique: true, fk: "" },
            { name: "NgayLap", type: "DATE", pk: false, notNull: true, unique: false, fk: "" },
            { name: "MaKH", type: "VARCHAR(10)", pk: false, notNull: true, unique: false, fk: "KHACHHANG.MaKH" },
          ],
        },
        {
          name: "MATHANG",
          columns: [
            { name: "MaMH", type: "VARCHAR(10)", pk: true, notNull: true, unique: true, fk: "" },
            { name: "TenMH", type: "NVARCHAR(100)", pk: false, notNull: true, unique: false, fk: "" },
            { name: "DonGia", type: "DECIMAL(12,2)", pk: false, notNull: true, unique: false, fk: "" },
          ],
        },
        {
          name: "CTHD",
          columns: [
            { name: "SoHD", type: "VARCHAR(10)", pk: true, notNull: true, unique: false, fk: "HOADON.SoHD" },
            { name: "MaMH", type: "VARCHAR(10)", pk: true, notNull: true, unique: false, fk: "MATHANG.MaMH" },
            { name: "SoLuong", type: "INT", pk: false, notNull: true, unique: false, fk: "" },
          ],
        },
      ],
      relations: [
        { from: "KHACHHANG", to: "HOADON", cardinality: "1:N", label: "lập" },
        { from: "HOADON", to: "CTHD", cardinality: "1:N", label: "gồm" },
        { from: "MATHANG", to: "CTHD", cardinality: "1:N", label: "xuất hiện trong" },
      ],
    },
    {
      id: "sch-qlsv",
      name: "QLSV",
      chapter: "Chương 3 · Quan hệ & Chương 4 · SQL",
      usage: "Bài tập thực hành & Kiểm tra",
      description: "Lược đồ quản lý sinh viên, lớp học, môn học và bảng điểm học phần.",
      updatedAt: "2026-12-16",
      tables: [
        {
          name: "LOP",
          columns: [
            { name: "MaLop", type: "VARCHAR(10)", pk: true, notNull: true, unique: true, fk: "" },
            { name: "TenLop", type: "NVARCHAR(80)", pk: false, notNull: true, unique: false, fk: "" },
          ],
        },
        {
          name: "SINHVIEN",
          columns: [
            { name: "MaSV", type: "VARCHAR(10)", pk: true, notNull: true, unique: true, fk: "" },
            { name: "HoTen", type: "NVARCHAR(100)", pk: false, notNull: true, unique: false, fk: "" },
            { name: "MaLop", type: "VARCHAR(10)", pk: false, notNull: true, unique: false, fk: "LOP.MaLop" },
          ],
        },
        {
          name: "KETQUA",
          columns: [
            { name: "MaSV", type: "VARCHAR(10)", pk: true, notNull: true, unique: false, fk: "SINHVIEN.MaSV" },
            { name: "MaMH", type: "VARCHAR(10)", pk: true, notNull: true, unique: false, fk: "" },
            { name: "Diem", type: "DECIMAL(4,2)", pk: false, notNull: true, unique: false, fk: "" },
          ],
        },
      ],
      relations: [
        { from: "LOP", to: "SINHVIEN", cardinality: "1:N", label: "có" },
        { from: "SINHVIEN", to: "KETQUA", cardinality: "1:N", label: "đạt" },
      ],
    },
  ];

  const DEFAULT_EXERCISES = [
    {
      id: "ex-sql-01",
      type: "sql_short",
      title: "Thống kê doanh thu theo từng khách hàng",
      chapter: 4,
      difficulty: "Trung bình",
      schemaId: "sch-qlhh",
      maxScore: 10,
      prompt: "Sử dụng CSDL QLHangHoa, viết câu lệnh SQL hiển thị MaKH, TenKH và tổng thành tiền (SUM(SoLuong * DonGia)) của các khách hàng có tổng doanh thu trên 5.000.000, sắp xếp giảm dần.",
      relationInput: "",
      fdInput: "",
      answerKey: "SELECT kh.MaKH, kh.TenKH, SUM(ct.SoLuong * mh.DonGia) AS TongDoanhThu\nFROM KHACHHANG kh\nJOIN HOADON hd ON kh.MaKH = hd.MaKH\nJOIN CTHD ct ON hd.SoHD = ct.SoHD\nJOIN MATHANG mh ON ct.MaMH = mh.MaMH\nGROUP BY kh.MaKH, kh.TenKH\nHAVING SUM(ct.SoLuong * mh.DonGia) > 5000000\nORDER BY TongDoanhThu DESC;",
      rubric: "Đúng 3 phép JOIN (4đ), GROUP BY đúng cột (2đ), dùng HAVING thay vì WHERE (2.5đ), ORDER BY DESC (1.5đ).",
      updatedAt: "2026-12-16",
    },
    {
      id: "ex-norm-01",
      type: "norm_long",
      title: "Chuẩn hóa lược đồ Quản lý Dự án lên 3NF / BCNF",
      chapter: 5,
      difficulty: "Khó",
      schemaId: "sch-qlsv",
      maxScore: 10,
      prompt: "Cho lược đồ quan hệ R(MaDA, TenDA, MaNV, HoTenNV, ChucVu, LuongGio, SoGio). Hãy tìm tất cả khóa dự tuyển, xác định dạng chuẩn cao nhất hiện tại và phân rã không mất thông tin về dạng chuẩn 3NF.",
      relationInput: "R(MaDA, TenDA, MaNV, HoTenNV, ChucVu, LuongGio, SoGio)",
      fdInput: "MaDA -> TenDA; MaNV -> HoTenNV, ChucVu; ChucVu -> LuongGio; (MaDA, MaNV) -> SoGio",
      answerKey: "1. Khóa duy nhất: K = (MaDA, MaNV) vì (MaDA, MaNV)+ = U.\n2. Dạng chuẩn hiện tại: 1NF (vi phạm 2NF do MaDA -> TenDA và MaNV -> HoTenNV phụ thuộc bộ phận).\n3. Phân rã 3NF:\n   - R1(MaDA, TenDA) [PK: MaDA]\n   - R2(MaNV, HoTenNV, ChucVu) [PK: MaNV, FK: ChucVu]\n   - R3(ChucVu, LuongGio) [PK: ChucVu] (khử phụ thuộc bắc cầu MaNV -> ChucVu -> LuongGio)\n   - R4(MaDA, MaNV, SoGio) [PK: MaDA, MaNV]",
      rubric: "Tìm đúng bao đóng & khóa (3đ), chỉ rõ vi phạm 2NF & 3NF (2đ), tách đúng 4 quan hệ bảo toàn phụ thuộc hàm (5đ).",
      updatedAt: "2026-12-17",
    },
    {
      id: "ex-sql-02",
      type: "sql_short",
      title: "Lọc sinh viên có điểm trung bình cao nhất từng lớp",
      chapter: 4,
      difficulty: "Khó",
      schemaId: "sch-qlsv",
      maxScore: 10,
      prompt: "Trên CSDL QLSV, liệt kê MaLop, MaSV, HoTen và điểm trung bình (AVG(Diem)) của sinh viên có điểm trung bình >= 8.0.",
      relationInput: "",
      fdInput: "",
      answerKey: "SELECT sv.MaLop, sv.MaSV, sv.HoTen, ROUND(AVG(kq.Diem), 2) AS DiemTB\nFROM SINHVIEN sv\nJOIN KETQUA kq ON sv.MaSV = kq.MaSV\nGROUP BY sv.MaLop, sv.MaSV, sv.HoTen\nHAVING AVG(kq.Diem) >= 8.0;",
      rubric: "JOIN đúng bảng SINHVIEN–KETQUA (3đ), GROUP BY đầy đủ (3đ), HAVING AVG >= 8.0 (4đ).",
      updatedAt: "2026-12-15",
    },
  ];

  const DEFAULT_SUBMISSIONS = [
    {
      id: "sub-01",
      exerciseId: "ex-sql-01",
      exerciseTitle: "Thống kê doanh thu theo từng khách hàng",
      exerciseType: "sql_short",
      classId: "CSDL-K65-01",
      studentUsername: "sv_quanghuy",
      studentName: "Trần Quang Huy",
      submittedAt: "2026-12-17 09:42",
      isLate: false,
      status: "pending",
      answerText: "SELECT kh.MaKH, kh.TenKH, SUM(ct.SoLuong * mh.DonGia) AS Tong\nFROM KHACHHANG kh\nJOIN HOADON hd ON kh.MaKH = hd.MaKH\nJOIN CTHD ct ON hd.SoHD = ct.SoHD\nJOIN MATHANG mh ON ct.MaMH = mh.MaMH\nWHERE SUM(ct.SoLuong * mh.DonGia) > 5000000\nGROUP BY kh.MaKH\nORDER BY Tong DESC;",
      score: null,
      errorTags: [],
      feedback: "",
    },
    {
      id: "sub-02",
      exerciseId: "ex-norm-01",
      exerciseTitle: "Chuẩn hóa lược đồ Quản lý Dự án lên 3NF / BCNF",
      exerciseType: "norm_long",
      classId: "CSDL-K65-01",
      studentUsername: "sv_ducthinh",
      studentName: "Phạm Đức Thịnh",
      submittedAt: "2026-12-17 11:15",
      isLate: true,
      status: "pending",
      answerText: "Khóa là (MaDA, MaNV).\nTách thành:\n- DUAN(MaDA, TenDA)\n- NHANVIEN(MaNV, HoTenNV, ChucVu, LuongGio)\n- PHANCONG(MaDA, MaNV, SoGio)\nEm giữ LuongGio trong bảng NHANVIEN cho tiện truy vấn.",
      score: null,
      errorTags: [],
      feedback: "",
    },
    {
      id: "sub-03",
      exerciseId: "ex-norm-01",
      exerciseTitle: "Chuẩn hóa lược đồ Quản lý Dự án lên 3NF / BCNF",
      exerciseType: "norm_long",
      classId: "CSDL-K65-02",
      studentUsername: "sv_hoangnam",
      studentName: "Vũ Hoàng Nam",
      submittedAt: "2026-12-16 20:05",
      isLate: false,
      status: "graded",
      answerText: "Khóa chính: (MaDA, MaNV). Lược đồ đang ở 1NF.\nPhân rã 3NF:\n1) DUAN(MaDA, TenDA)\n2) CHUCVU(ChucVu, LuongGio)\n3) NHANVIEN(MaNV, HoTenNV, ChucVu [FK])\n4) PHANCONG(MaDA, MaNV, SoGio)",
      score: 9.5,
      errorTags: [],
      feedback: "Phân rã chuẩn 3NF, bảo toàn phụ thuộc hàm và chỉ rõ khóa ngoại. Chỉ cần bổ sung bước tính bao đóng khóa rõ hơn.",
    },
  ];

  const CHAPTER_ANALYTICS = {
    "CSDL-K65-01": [
      { chapterId: 1, completion: 96, sqlAvg: 88, erAvg: 84, commonError: "Nhầm mức ngoài và mức khái niệm", action: "Đã vững, chỉ cần ôn nhanh bằng flashcard" },
      { chapterId: 2, completion: 88, sqlAvg: 74, erAvg: 79, commonError: "Thiếu thực thể yếu & sai lực lượng 1:N / N:M", action: "Bổ sung 2 bài mẫu chuyển ER sang bảng" },
      { chapterId: 3, completion: 82, sqlAvg: 76, erAvg: 72, commonError: "Nhầm phép chia (Division) và phép kết tự nhiên", action: "Tổ chức buổi chữa bài Đại số quan hệ" },
      { chapterId: 4, completion: 79, sqlAvg: 71, erAvg: 75, commonError: "Dùng WHERE thay vì HAVING với hàm gộp", action: "Giao thêm bài SQL ngắn về GROUP BY/JOIN" },
      { chapterId: 5, completion: 64, sqlAvg: 62, erAvg: 58, commonError: "Chưa khử hết phụ thuộc bắc cầu khi tách 3NF", action: "Trọng tâm ôn tập: bài chuẩn hóa dài có rubric" },
      { chapterId: 6, completion: 52, sqlAvg: 66, erAvg: 60, commonError: "Chưa phân biệt Dirty Read & Phantom Read", action: "Minh họa trực quan 4 mức cô lập giao tác" },
    ],
    "CSDL-K65-02": [
      { chapterId: 1, completion: 92, sqlAvg: 85, erAvg: 82, commonError: "Nhầm độc lập dữ liệu vật lý và logic", action: "Ổn định, tiếp tục theo lộ trình" },
      { chapterId: 2, completion: 84, sqlAvg: 70, erAvg: 73, commonError: "Quên tách thuộc tính đa trị trong ER", action: "Chấm kỹ lỗi thiết kế ER trên bài tập nhóm" },
      { chapterId: 3, completion: 76, sqlAvg: 72, erAvg: 69, commonError: "Thiếu ràng buộc khóa ngoại khi ánh xạ quan hệ", action: "Dùng Schema Builder minh họa trực tiếp" },
      { chapterId: 4, completion: 74, sqlAvg: 68, erAvg: 71, commonError: "Thiếu cột trong GROUP BY & sai LEFT JOIN", action: "Tăng cường luyện tập trên CSDL QLHangHoa" },
      { chapterId: 5, completion: 58, sqlAvg: 59, erAvg: 54, commonError: "Tìm thiếu khóa dự tuyển khi tính bao đóng", action: "Hướng dẫn lại thuật toán tìm khóa dự tuyển" },
      { chapterId: 6, completion: 47, sqlAvg: 61, erAvg: 56, commonError: "Đánh chỉ mục thừa trên cột ít lọc", action: "Cho ví dụ so sánh kế hoạch thực thi truy vấn" },
    ],
  };

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadStore(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) {
        localStorage.setItem(key, JSON.stringify(fallback));
        return JSON.parse(JSON.stringify(fallback));
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : JSON.parse(JSON.stringify(fallback));
    } catch {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  function saveStore(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {}
  }

  function getSchemas() { return loadStore(KEYS.schemas, DEFAULT_SCHEMAS); }
  function saveSchemas(list) { saveStore(KEYS.schemas, list); }

  function getExercises() { return loadStore(KEYS.exercises, DEFAULT_EXERCISES); }
  function saveExercises(list) { saveStore(KEYS.exercises, list); }

  function getSubmissions() { return loadStore(KEYS.submissions, DEFAULT_SUBMISSIONS); }
  function saveSubmissions(list) { saveStore(KEYS.submissions, list); }

  function generateDDL(schema) {
    if (!schema || !schema.tables || !schema.tables.length) {
      return "-- Chưa có bảng nào trong schema này.";
    }
    return schema.tables.map((t) => {
      const lines = [];
      const pks = [];
      const fks = [];
      (t.columns || []).forEach((c) => {
        let def = `  ${c.name} ${c.type || "VARCHAR(50)"}`;
        if (c.notNull || c.pk) def += " NOT NULL";
        if (c.unique && !c.pk) def += " UNIQUE";
        lines.push(def);
        if (c.pk) pks.push(c.name);
        if (c.fk && c.fk.includes(".")) {
          const [refT, refC] = c.fk.split(".");
          fks.push(`  FOREIGN KEY (${c.name}) REFERENCES ${refT.trim()}(${refC.trim()})`);
        }
      });
      if (pks.length) lines.push(`  PRIMARY KEY (${pks.join(", ")})`);
      fks.forEach((f) => lines.push(f));
      return `CREATE TABLE ${t.name} (\n${lines.join(",\n")}\n);`;
    }).join("\n\n");
  }

  function showToast(message) {
    let wrap = document.getElementById("teacherToastWrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "teacherToastWrap";
      wrap.className = "teacher-toast-wrap";
      document.body.appendChild(wrap);
    }
    const item = document.createElement("div");
    item.className = "teacher-toast";
    item.textContent = message;
    wrap.appendChild(item);
    setTimeout(() => item.remove(), 3200);
  }

  function downloadText(filename, content, mime = "text/plain;charset=utf-8") {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  function renderHeader(activeFile) {
    const host = document.getElementById("teacherHeaderHost");
    if (!host) return;
    const navItems = [
      { file: "teacher-dashboard.html", icon: "bi-speedometer2", label: "Bảng điều khiển" },
      { file: "teacher-schema-builder.html", icon: "bi-diagram-3-fill", label: "Xây schema mẫu" },
      { file: "teacher-exercise-build.html", icon: "bi-journal-code", label: "Xây bài tập" },
      { file: "teacher-grading.html", icon: "bi-check2-square", label: "Chấm bài" },
      { file: "teacher-class-analysis.html", icon: "bi-bar-chart-line-fill", label: "Phân tích lớp" },
    ];
    host.innerHTML = `
      <header class="navbar site-header teacher-header">
        <div class="nav-inner">
          <div class="nav-left">
            <a href="../../static/index.html" class="brand" title="Về trang chủ BNQ">
              <svg class="brand-logo" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                <path d="M35 8C20.5 8 10 19.2 10 33.5C10 47.8 21.5 58 35.8 58C43.5 58 50.4 54.4 55 48.6C45.5 50.8 34.5 45.2 31.2 35C27.9 24.8 32.8 14.2 42.2 10.2C39.9 8.8 37.5 8 35 8Z" fill="#FFE074" stroke="#4E2B15" stroke-width="3" stroke-linejoin="round"/>
                <path d="M46 14L48.2 19.8L54 22L48.2 24.2L46 30L43.8 24.2L38 22L43.8 19.8L46 14Z" fill="#FFE074" stroke="#4E2B15" stroke-width="2" stroke-linejoin="round"/>
                <circle cx="54" cy="34" r="2.5" fill="#FFE074" stroke="#4E2B15" stroke-width="1.5"/>
              </svg>
              <div class="brand-text">
                <span class="brand-title">BNQ</span>
                <span class="brand-sub">Giảng viên CSDL</span>
              </div>
            </a>
          </div>

          <nav class="teacher-nav-links" aria-label="Điều hướng Giảng viên">
            ${navItems.map((item) => `
              <a class="teacher-nav-pill ${item.file === activeFile ? "active" : ""}" href="${item.file}">
                <i class="bi ${item.icon}"></i> ${item.label}
              </a>`).join("")}
          </nav>

          <div>
            <a href="../../static/index.html" class="teacher-back-btn">
              <i class="bi bi-arrow-left"></i> Trang chính
            </a>
          </div>
        </div>
      </header>`;
  }

  return {
    CHAPTERS,
    CLASSES,
    STUDENTS,
    CHAPTER_ANALYTICS,
    escHtml,
    getSchemas,
    saveSchemas,
    getExercises,
    saveExercises,
    getSubmissions,
    saveSubmissions,
    generateDDL,
    showToast,
    downloadText,
    renderHeader,
  };
})();

