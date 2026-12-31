/* Shared Mock API & Navigation Helper for DataLesson Role Pages (BTL-22) */
window.DataLessonMock = (function () {
  const STORE_KEY = "datalesson_btl22_store_v1";

  const FALLBACK_DB = {
    users: [
      { id: 1, username: "admin_bnq", fullName: "Quản trị viên DataLesson", email: "admin@bnq.edu.vn", role: "admin", status: "active", xp: 1200 },
      { id: 2, username: "gialinh", fullName: "TS. Đinh Gia Linh", email: "linh.dg@bnq.edu.vn", role: "lecturer", status: "active", xp: 890 },
      { id: 3, username: "bichngoc", fullName: "Phạm Bích Ngọc", email: "ngoc.pb@bnq.edu.vn", role: "student", status: "active", xp: 640 },
      { id: 4, username: "vananh", fullName: "Nguyễn Văn Anh", email: "anh.nv@bnq.edu.vn", role: "student", status: "active", xp: 540 },
      { id: 5, username: "hoacuc", fullName: "Nguyễn Hoa Cúc", email: "cuc.nh@bnq.edu.vn", role: "student", status: "active", xp: 470 },
      { id: 6, username: "ngocbinh", fullName: "Phạm Ngọc Bình", email: "binh.pn@bnq.edu.vn", role: "student", status: "disabled", xp: 390 }
    ],
    chapters: [
      { id: "ch1", order: 1, title: "Chương 1: Tổng quan về Cơ sở dữ liệu", status: "published", lessonCount: 3 },
      { id: "ch2", order: 2, title: "Chương 2: Mô hình Thực thể – Liên kết (ER)", status: "published", lessonCount: 4 },
      { id: "ch3", order: 3, title: "Chương 3: Mô hình Quan hệ & Đại số Quan hệ", status: "published", lessonCount: 4 },
      { id: "ch4", order: 4, title: "Chương 4: Ngôn ngữ Truy vấn SQL", status: "published", lessonCount: 5 },
      { id: "ch5", order: 5, title: "Chương 5: Phụ thuộc hàm & Chuẩn hóa (1NF–BCNF)", status: "published", lessonCount: 4 },
      { id: "ch6", order: 6, title: "Chương 6: Ràng buộc toàn vẹn & Bảo mật CSDL", status: "archived", lessonCount: 2 }
    ],
    lessons: [
      { id: "les-1", chapterId: "ch1", title: "Hệ thống tập tin cổ điển vs DBMS", durationMin: 25, status: "published", summary: "So sánh nhược điểm trùng lặp dữ liệu của hệ file rời rạc với kiến trúc DBMS tập trung." },
      { id: "les-2", chapterId: "ch2", title: "Thực thể, Thuộc tính & Tỉ số bản số (1:1, 1:N, N:M)", durationMin: 35, status: "published", summary: "Phân tích phát biểu nghiệp vụ thành thực thể mạnh/yếu, thuộc tính khóa và lực lượng tham gia." },
      { id: "les-3", chapterId: "ch3", title: "8 Quy tắc chuyển ER sang Lược đồ quan hệ", durationMin: 30, status: "published", summary: "Ánh xạ khóa ngoại cho 1:N và tạo bảng trung gian cho liên kết N:M, thuộc tính đa trị." },
      { id: "les-4", chapterId: "ch4", title: "Truy vấn SELECT, JOIN, GROUP BY và HAVING", durationMin: 40, status: "published", summary: "Thứ tự thực thi câu lệnh SELECT và cách kết nối nhiều bảng chính xác." },
      { id: "les-5", chapterId: "ch5", title: "Phụ thuộc hàm, Bao đóng X+ & Chuẩn hóa 1NF–BCNF", durationMin: 45, status: "published", summary: "Loại bỏ dị thường thêm/sửa/xóa bằng thuật toán tách quan hệ bảo toàn thông tin." }
    ],
    schemaBlueprints: [
      { id: "sch-1", name: "QLSV_Playground", normalForm: "3NF", status: "published", description: "Lược đồ Quản lý Sinh viên (students, courses, enrollments, grades).", tables: [{ name: "students", pk: ["id"], columns: ["id", "name", "class", "gpa"] }, { name: "courses", pk: ["id"], columns: ["id", "title", "credits"] }] },
      { id: "sch-2", name: "QLHangHoa", normalForm: "3NF", status: "published", description: "Lược đồ Quản lý Bán hàng (KHACH, HANG, HOADON, CHITIETHD).", tables: [{ name: "KHACH", pk: ["makh"], columns: ["makh", "tenkh", "diachi"] }, { name: "HOADON", pk: ["sohd"], fk: ["makh -> KHACH.makh"], columns: ["sohd", "ngayhd", "makh"] }] }
    ],
    exercises: [
      { id: "ex-1", chapterId: "ch2", type: "er", title: "Thiết kế ER Quản lý Mượn trả Sách Thư viện", normalForm: "ER", difficulty: "Trung bình", maxScore: 10, status: "active", prompt: "Vẽ ER gồm DOCGIA, SACH, PHIEUMUON, xác định khóa chính và lực lượng.", answerGuide: "DOCGIA(1)-PHIEUMUON(N); PHIEUMUON(N)-SACH(M)." },
      { id: "ex-2", chapterId: "ch4", type: "sql", title: "Thống kê điểm sinh viên >= 8.0 theo môn", normalForm: "SQL", difficulty: "Cơ bản", maxScore: 10, status: "active", prompt: "Viết truy vấn JOIN students, enrollments, courses, grades lọc score >= 8.0.", answerGuide: "SELECT s.name, c.title, g.score FROM students s JOIN ..." },
      { id: "ex-3", chapterId: "ch5", type: "normalization", title: "Chuẩn hóa lược đồ Hóa đơn Bán hàng 1NF → 3NF", normalForm: "3NF", difficulty: "Trung bình", maxScore: 10, status: "active", prompt: "Cho R(SoHD, NgayHD, MaKH, TenKH, MaHang, TenHang, DonGia, SL). Tách về 3NF.", answerGuide: "HOADON, KHACHHANG, HANGHOA, CHITIETHD." },
      { id: "ex-4", chapterId: "ch5", type: "normalization", title: "Phân rã lược đồ Giảng dạy về BCNF", normalForm: "BCNF", difficulty: "Nâng cao", maxScore: 10, status: "active", prompt: "R(MaSV, MonHoc, GiangVien), F={MaSV,MonHoc->GV; GV->MonHoc}.", answerGuide: "R1(GiangVien, MonHoc) và R2(MaSV, GiangVien)." }
    ],
    submissions: [
      { id: "sub-1", exerciseId: "ex-1", studentName: "Phạm Bích Ngọc", exerciseTitle: "Thiết kế ER Quản lý Mượn trả Sách Thư viện", content: "DOCGIA(MaDG*) 1:N PHIEUMUON(MaPM*) N:M SACH(MaSach*).", status: "passed", score: 9.5, feedback: "Đúng khóa và bản số." },
      { id: "sub-2", exerciseId: "ex-3", studentName: "Nguyễn Văn Anh", exerciseTitle: "Chuẩn hóa lược đồ Hóa đơn Bán hàng 1NF → 3NF", content: "Tách thành HOADON(SoHD, NgayHD, MaKH, TenKH), HANG, CTHD.", status: "pending", score: null, feedback: "" },
      { id: "sub-3", exerciseId: "ex-2", studentName: "Nguyễn Hoa Cúc", exerciseTitle: "Thống kê điểm sinh viên >= 8.0 theo môn", content: "SELECT name, score FROM students, grades WHERE score >= 8;", status: "failed", score: 4.5, feedback: "Thiếu điều kiện JOIN gây tích Đề-các." }
    ],
    topicFeedbacks: [
      { id: "fb-1", author: "Trần Minh Khôi", email: "khoi.tm@student.edu.vn", category: "Chuẩn hóa BCNF", topic: "Thêm ví dụ phân rã bảo toàn phụ thuộc hàm", status: "approved", createdAt: "2026-10-08" },
      { id: "fb-2", author: "Lê Thu Hà", email: "ha.lt@student.edu.vn", category: "SQL Playground", topic: "Bổ sung bài tập Window Function (RANK, ROW_NUMBER)", status: "pending", createdAt: "2026-10-09" }
    ],
    students: [
      { id: 1, name: "Nguyễn Văn A", class: "CNTT1", gpa: 3.4 },
      { id: 2, name: "Trần Thị B", class: "CNTT1", gpa: 3.7 },
      { id: 3, name: "Lê Văn C", class: "CNTT2", gpa: 2.9 },
      { id: 4, name: "Phạm Bích Ngọc", class: "CNTT1", gpa: 3.85 },
      { id: 5, name: "Hoàng Minh Đức", class: "CNTT2", gpa: 3.2 }
    ],
    courses: [
      { id: 101, title: "Cơ sở dữ liệu", credits: 3 },
      { id: 102, title: "Hệ quản trị CSDL", credits: 3 }
    ],
    enrollments: [
      { id: 1, studentId: 1, courseId: 101 },
      { id: 2, studentId: 2, courseId: 101 },
      { id: 3, studentId: 3, courseId: 102 },
      { id: 4, studentId: 4, courseId: 101 },
      { id: 5, studentId: 5, courseId: 102 }
    ],
    grades: [
      { id: 1, enrollmentId: 1, score: 8.5 },
      { id: 2, enrollmentId: 2, score: 7.2 },
      { id: 3, enrollmentId: 3, score: 6.8 },
      { id: 4, enrollmentId: 4, score: 9.2 },
      { id: 5, enrollmentId: 5, score: 8.1 }
    ]
  };

  async function load() {
    try {
      const saved = localStorage.getItem(STORE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {}
    try {
      const res = await fetch("../../db.json");
      if (res.ok) {
        const data = await res.json();
        save(data);
        return data;
      }
    } catch {}
    const clone = JSON.parse(JSON.stringify(FALLBACK_DB));
    save(clone);
    return clone;
  }

  function save(data) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch {}
  }

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function renderNav(role, activeFile) {
    const menus = {
      visitor: [
        { href: "../../index.html", label: "Trang chủ" },
        { href: "visitor-lesson-preview.html", label: "Xem thử bài giảng" },
        { href: "visitor-topic-feedback.html", label: "Góp ý chủ đề" },
        { href: "../student/student-dashboard.html", label: "Cổng Sinh viên →" }
      ],
      student: [
        { href: "../../index.html", label: "BNQ Hub" },
        { href: "student-dashboard.html", label: "Bảng điều khiển" },
        { href: "student-lesson-library.html", label: "Thư viện bài giảng" },
        { href: "student-er-diagram-editor.html", label: "ER Editor" },
        { href: "student-sql-playground.html", label: "SQL Playground" },
        { href: "student-normalization-exercise.html", label: "Chuẩn hóa" },
        { href: "../../index.html#arcade", label: "🎮 Arcade" }
      ],
      teacher: [
        { href: "../../index.html", label: "BNQ Hub" },
        { href: "teacher-dashboard.html", label: "Tổng quan GV" },
        { href: "teacher-schema-builder.html", label: "Xây Schema" },
        { href: "teacher-exercise-build.html", label: "Xây bài tập" },
        { href: "teacher-grading.html", label: "Chấm bài" },
        { href: "teacher-class-analysis.html", label: "Phân tích lớp" }
      ],
      admin: [
        { href: "../../index.html", label: "BNQ Hub" },
        { href: "admin-dashboard.html", label: "Tổng quan Admin" },
        { href: "admin-user-management.html", label: "Quản lý người dùng" },
        { href: "admin-course-config.html", label: "Cấu hình khóa học" }
      ]
    };
    const roleNames = { visitor: "Khách (Visitor)", student: "Sinh viên", teacher: "Giảng viên", admin: "Quản trị viên" };
    const items = menus[role] || menus.visitor;
    const header = document.getElementById("dlTopbar");
    if (!header) return;
    header.innerHTML = `
      <div class="dl-topbar-inner">
        <a class="dl-brand" href="../../index.html">
          <svg class="dl-brand-logo" viewBox="0 0 64 64" fill="none" aria-hidden="true">
            <path d="M35 8C20.5 8 10 19.2 10 33.5C10 47.8 21.5 58 35.8 58C43.5 58 50.4 54.4 55 48.6C45.5 50.8 34.5 45.2 31.2 35C27.9 24.8 32.8 14.2 42.2 10.2C39.9 8.8 37.5 8 35 8Z" fill="#FFE074" stroke="#4E2B15" stroke-width="3" stroke-linejoin="round"/>
            <path d="M46 14L48.2 19.8L54 22L48.2 24.2L46 30L43.8 24.2L38 22L43.8 19.8L46 14Z" fill="#FFE074" stroke="#4E2B15" stroke-width="2" stroke-linejoin="round"/>
            <circle cx="54" cy="34" r="2.5" fill="#FFE074" stroke="#4E2B15" stroke-width="1.5"/>
          </svg>
          <div class="dl-brand-text">
            <span class="dl-brand-title">BNQ</span>
            <span class="dl-brand-sub">Cơ sở dữ liệu · DataLesson</span>
          </div>
        </a>
        <nav class="dl-nav" aria-label="Điều hướng vai trò">
          ${items.map((it) => `<a href="${it.href}" class="${it.href === activeFile ? "active" : ""}">${it.label}</a>`).join("")}
        </nav>
        <span class="dl-role-pill">${roleNames[role] || role}</span>
      </div>`;
  }

  return { load, save, esc, renderNav };
})();
