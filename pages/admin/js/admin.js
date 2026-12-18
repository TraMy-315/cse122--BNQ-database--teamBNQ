(function () {
  "use strict";

  /*tiện ích */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const escHtml = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const fmtDate = (v) => {
    if (!v) return "—";
    const d = new Date(v);
    return isNaN(d) ? "—" : d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
  };
  const ROLE_LABEL = { student: "Sinh viên", lecturer: "Giảng viên", admin: "Quản trị viên" };
  const uid = (p) => p + Math.random().toString(36).slice(2, 8);

  const STATE = { me: { username: "admin", fullName: "Quản trị viên", role: "admin" }, mode: "api" };

  function toast(msg, type = "") {
    let box = $(".toast-container");
    if (!box) { box = document.createElement("div"); box.className = "toast-container"; document.body.appendChild(box); }
    const t = document.createElement("div");
    t.className = "toast " + type;
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  /*modal */
  function openModal({ icon, title, body, submitText = "Lưu", cancelText = "Hủy", onSubmit, onClose, danger = false, hideSubmit = false }) {
    const ov = document.createElement("div");
    ov.className = "modal-overlay";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.innerHTML = `
      <div class="generic-modal-box">
        <div class="generic-modal-head">
          <h3>${icon ? `<i class="bi ${icon}"></i> ` : ""}${escHtml(title)}</h3>
          <button class="modal-close-dark" type="button" aria-label="Đóng"><i class="bi bi-x-lg"></i></button>
        </div>
        <form class="generic-modal-body" novalidate>
          ${body}
          <div class="adm-field full"><span class="err" data-modal-err></span></div>
          <div class="modal-footer-btns">
            <button type="button" class="btn-outline-brown" data-cancel>${escHtml(cancelText)}</button>
            ${hideSubmit ? "" : `<button type="submit" class="${danger ? "btn-danger" : "btn-solid-brown"}">${escHtml(submitText)}</button>`}
          </div>
        </form>
      </div>`;
    document.body.appendChild(ov);
    const close = () => { if (!ov.isConnected) return; ov.remove(); document.removeEventListener("keydown", onKey); if (onClose) onClose(); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    $(".modal-close-dark", ov).onclick = close;
    $("[data-cancel]", ov).onclick = close;
    ov.addEventListener("mousedown", (e) => { if (e.target === ov) close(); });
    const form = $("form", ov);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = $('button[type="submit"]', form);
      if (btn) btn.disabled = true;
      const data = Object.fromEntries(new FormData(form).entries());
      const err = onSubmit ? await onSubmit(data, form) : null;
      if (err) { $("[data-modal-err]", ov).textContent = err; if (btn) btn.disabled = false; }
      else close();
    });
    const first = $("input:not([readonly]), select, textarea", form);
    if (first) first.focus();
    return close;
  }

  function confirmBox(message, okText = "Xác nhận", danger = false, title = "Xác nhận thao tác") {
    return new Promise((resolve) => {
      let done = false;
      openModal({
        title, body: `<p style="margin:0;color:var(--text-main);font-size:14px;line-height:1.55">${message}</p>`,
        submitText: okText, danger,
        onSubmit: () => { done = true; return null; },
        onClose: () => resolve(done),
      });
    });
  }

  /* DEMO STORE */
  const KEY = "bnq_admin_demo_v1";
  const DATASET_CATALOG = {
    QLHangHoa: { description: "Quản lý hàng hóa: nhà cung cấp, loại hàng, phiếu nhập – xuất.", tables: ["LOAIHANG", "HANGHOA", "NHACC", "PHIEUNHAP", "CTPHIEUNHAP"] },
    QLSV: { description: "Quản lý sinh viên: khoa, lớp, môn học, kết quả.", tables: ["KHOA", "LOP", "SINHVIEN", "MONHOC", "KETQUA"] },
    COMPANY: { description: "Mô hình công ty kinh điển: nhân viên, phòng ban, dự án.", tables: ["EMPLOYEE", "DEPARTMENT", "PROJECT", "WORKS_ON", "DEPENDENT"] },
  };
  const CHAPTER_TYPES = { theory: "Lý thuyết", lab: "Thực hành", exam: "Kiểm tra" };

  function seedStore() {
    const now = Date.now(), day = 864e5;
    const mk = (username, fullName, role, status, mins, logins, ago) => ({
      username, fullName, email: `${username}@bnq.edu.vn`, role, status,
      activeMinutes: mins, loginCount: logins, lastLoginAt: new Date(now - ago * day / 24).toISOString(),
      createdAt: new Date(now - (20 + logins) * day).toISOString(),
    });
    const users = [
      mk("admin", "Quản trị viên BNQ", "admin", "active", 640, 88, 1),
      mk("gv_tran", "Trần Minh Quân", "lecturer", "active", 1210, 64, 3),
      mk("gv_le", "Lê Thu Hà", "lecturer", "active", 980, 51, 20),
      mk("gv_pham", "Phạm Đức Long", "lecturer", "locked", 120, 8, 400),
      mk("sv_nguyenan", "Nguyễn Văn An", "student", "active", 540, 32, 2),
      mk("sv_lanhuong", "Đỗ Lan Hương", "student", "active", 720, 41, 5),
      mk("sv_hoangnam", "Hoàng Quốc Nam", "student", "active", 310, 19, 26),
      mk("sv_baotram", "Vũ Bảo Trâm", "student", "active", 455, 27, 8),
      mk("sv_minhkhoa", "Ngô Minh Khoa", "student", "locked", 60, 5, 300),
      mk("sv_thuyvy", "Bùi Thúy Vy", "student", "active", 880, 47, 4),
      mk("sv_ducanh", "Lý Đức Anh", "student", "active", 205, 14, 60),
      mk("sv_haiyen", "Trịnh Hải Yến", "student", "active", 390, 22, 12),
    ];
    const courses = [{
      id: "c_csdl01", code: "BNQ-CSDL01", name: "Cơ sở dữ liệu & SQL", status: "published",
      description: "Học CSDL từ nền tảng đến thực hành SQL trực quan theo 6 chương BNQ.",
      credits: 3, semester: "HK1 2026–2027",
      chapters: [
        ["Tổng quan về cơ sở dữ liệu", "theory", 4], ["Mô hình thực thể – liên kết (ER)", "theory", 6],
        ["Mô hình dữ liệu quan hệ", "theory", 6], ["Đại số quan hệ", "lab", 6],
        ["Ngôn ngữ SQL", "lab", 12], ["Ràng buộc toàn vẹn & chuẩn hóa", "exam", 8],
      ].map((c, i) => ({ id: "ch" + (i + 1), title: `Chương ${i + 1}: ${c[0]}`, type: c[1], hours: c[2], enabled: true })),
      datasets: Object.entries(DATASET_CATALOG).map(([name, d]) => ({ name, description: d.description, tables: d.tables.slice(), enabled: true, readOnly: name !== "QLSV", allowReset: true, custom: false })),
      access: { visibility: "enrolled", requireApproval: false, allowGuestPreview: true, allowSqlRun: true, allowLateSubmit: false, maxStudents: 120, openAt: "2026-09-01", closeAt: "2027-01-31", lecturers: ["gv_tran", "gv_le"] },
      updatedAt: new Date(now - 2 * day).toISOString(),
    }, {
      id: "c_cap7", code: "BNQ-SQL7D", name: "SQL cấp tốc 7 ngày", status: "draft",
      description: "Lộ trình ôn nhanh SQL cho sinh viên sắp thi.", credits: 1, semester: "Hè 2027",
      chapters: [["Truy vấn cơ bản", "lab", 3], ["JOIN & nhóm dữ liệu", "lab", 4], ["Tổng ôn & kiểm tra", "exam", 2]].map((c, i) => ({ id: "ch" + (i + 1), title: c[0], type: c[1], hours: c[2], enabled: true })),
      datasets: [{ name: "QLHangHoa", description: DATASET_CATALOG.QLHangHoa.description, tables: DATASET_CATALOG.QLHangHoa.tables.slice(), enabled: true, readOnly: true, allowReset: true, custom: false }],
      access: { visibility: "private", requireApproval: true, allowGuestPreview: false, allowSqlRun: true, allowLateSubmit: true, maxStudents: 60, openAt: "", closeAt: "", lecturers: ["gv_tran"] },
      updatedAt: new Date(now - 6 * day).toISOString(),
    }];
    const alerts = [
      { id: 1, alertType: "shared_ip", severity: "high", status: "open", summary: "3 tài khoản đăng nhập từ cùng một IP trong 10 phút.", ipAddress: "203.113.14.22", usernames: ["sv_nguyenan", "sv_hoangnam", "sv_ducanh"], createdAt: new Date(now - 3 * 36e5).toISOString() },
      { id: 2, alertType: "shared_ip", severity: "medium", status: "reviewed", summary: "2 tài khoản dùng chung Wi-Fi phòng máy.", ipAddress: "10.20.3.5", usernames: ["sv_baotram", "sv_thuyvy"], createdAt: new Date(now - 2 * day).toISOString(), reviewedBy: "admin", reviewedAt: new Date(now - day).toISOString() },
    ];
    const activity = [
      { createdAt: new Date(now - 2 * 36e5).toISOString(), username: "admin", action: "user.lock", targetType: "user", targetId: "sv_minhkhoa", detail: "Khóa tài khoản do vi phạm quy chế" },
      { createdAt: new Date(now - 26 * 36e5).toISOString(), username: "admin", action: "course.update", targetType: "course", targetId: "BNQ-CSDL01", detail: "Cập nhật quyền truy cập khóa học" },
      { createdAt: new Date(now - 3 * day).toISOString(), username: "admin", action: "user.create", targetType: "user", targetId: "gv_le", detail: "Tạo tài khoản giảng viên" },
    ];
    return { users, courses, alerts, activity };
  }
  function loadStore() {
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.users) return s; } catch (e) { /* bỏ qua */ }
    const s = seedStore(); saveStore(s); return s;
  }
  function saveStore(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* bỏ qua */ } }
  function logAct(s, action, targetType, targetId, detail) {
    s.activity.unshift({ createdAt: new Date().toISOString(), username: STATE.me.username, action, targetType, targetId, detail });
    s.activity = s.activity.slice(0, 60);
  }

  function demoSeries(days) {
    const out = [], today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 864e5);
      const seed = (d.getDate() * 37 + d.getMonth() * 11) % 100;
      out.push({
        date: d.toISOString().slice(0, 10),
        activeMinutes: 180 + (seed * 7) % 420,
        visits: 25 + (seed * 3) % 70,
        activeUsers: 6 + (seed * 5) % 30,
      });
    }
    return out;
  }

  function demo(path, method, body) {
    const u = new URL(path, "http://x");
    const p = u.pathname;
    const s = loadStore();
    const ok = (o = {}) => ({ ok: true, ...o });
    const fail = (e) => ({ ok: false, error: e });

    if (p === "/api/auth/me") return ok({ user: STATE.me });

    if (p === "/api/admin/dashboard") {
      const range = u.searchParams.get("range") || "7d";
      const n = parseInt(range, 10) || 7;
      const series = demoSeries(n);
      const stu = s.users.filter((x) => x.role === "student").length;
      const lec = s.users.filter((x) => x.role === "lecturer").length;
      return ok({
        range, series,
        kpis: {
          totalUsers: s.users.length, totalStudents: stu, totalLecturers: lec,
          activeUsers24h: s.users.filter((x) => Date.now() - new Date(x.lastLoginAt) < 864e5).length,
          newUsersRange: s.users.filter((x) => Date.now() - new Date(x.createdAt) < n * 864e5).length,
          totalClasses: 4 + s.courses.length, totalAssignments: 18, totalExams: 5,
          totalActiveMinutes: series.reduce((a, r) => a + r.activeMinutes, 0),
          openSecurityAlerts: s.alerts.filter((a) => a.status === "open").length,
          totalCourses: s.courses.length,
        },
      });
    }
    if (p === "/api/admin/activity") return ok({ activityLogs: s.activity, loginLogs: [] });
    if (p === "/api/admin/security/alerts") return ok({ alerts: s.alerts });

    if (p === "/api/admin/users" && method === "GET") {
      const q = (u.searchParams.get("q") || "").toLowerCase();
      const role = u.searchParams.get("role"), status = u.searchParams.get("status");
      return ok({
        users: s.users.filter((x) =>
          (!q || [x.fullName, x.username, x.email].some((v) => String(v).toLowerCase().includes(q))) &&
          (!role || x.role === role) && (!status || x.status === status)),
      });
    }
    if (p === "/api/admin/users/create") {
      const b = body || {};
      if (!/^[A-Za-z0-9_.-]{3,32}$/.test(b.username || "")) return fail("Tên đăng nhập 3–32 ký tự (chữ, số, . _ -).");
      if (s.users.some((x) => x.username.toLowerCase() === b.username.toLowerCase())) return fail("Tên đăng nhập đã tồn tại.");
      if ((b.password || "").length < 6) return fail("Mật khẩu cần tối thiểu 6 ký tự.");
      if (!(b.fullName || "").trim()) return fail("Vui lòng nhập họ và tên.");
      s.users.unshift({ username: b.username, fullName: b.fullName.trim(), email: b.email || "", role: b.role || "student", status: "active", activeMinutes: 0, loginCount: 0, lastLoginAt: null, createdAt: new Date().toISOString() });
      logAct(s, "user.create", "user", b.username, `Tạo tài khoản ${ROLE_LABEL[b.role || "student"]}`); saveStore(s);
      return ok({ username: b.username });
    }
    if (p === "/api/admin/users/update") {
      const b = body || {}, t = s.users.find((x) => x.username === b.targetUsername);
      if (!t) return fail("Không tìm thấy tài khoản.");
      if (!(b.fullName || "").trim()) return fail("Vui lòng nhập họ và tên.");
      if (b.password && b.password.length < 6) return fail("Mật khẩu mới cần tối thiểu 6 ký tự.");
      t.fullName = b.fullName.trim(); t.email = b.email || "";
      if (t.username !== STATE.me.username) { t.role = b.role || t.role; t.status = b.status || t.status; }
      logAct(s, "user.update", "user", t.username, b.password ? "Cập nhật hồ sơ & đặt lại mật khẩu" : "Cập nhật hồ sơ"); saveStore(s);
      return ok({ username: t.username });
    }
    if (p === "/api/admin/users/role") {
      const t = s.users.find((x) => x.username === body.targetUsername);
      if (!t) return fail("Không tìm thấy tài khoản.");
      if (t.username === STATE.me.username) return fail("Không thể đổi vai trò của chính bạn.");
      t.role = body.role; logAct(s, "user.role", "user", t.username, `Đổi vai trò thành ${ROLE_LABEL[t.role]}`); saveStore(s); return ok();
    }
    if (p === "/api/admin/users/status") {
      const t = s.users.find((x) => x.username === body.targetUsername);
      if (!t) return fail("Không tìm thấy tài khoản.");
      if (t.username === STATE.me.username) return fail("Không thể khóa chính bạn.");
      t.status = body.status; logAct(s, t.status === "locked" ? "user.lock" : "user.unlock", "user", t.username, t.status === "locked" ? "Khóa tài khoản & thu hồi phiên" : "Mở khóa tài khoản"); saveStore(s); return ok();
    }
    if (p === "/api/admin/users/delete") {
      const t = s.users.find((x) => x.username === body.targetUsername);
      if (!t) return fail("Không tìm thấy tài khoản.");
      if (t.username === STATE.me.username) return fail("Không thể xóa chính bạn.");
      s.users = s.users.filter((x) => x !== t);
      s.courses.forEach((c) => { c.access.lecturers = c.access.lecturers.filter((l) => l !== t.username); });
      logAct(s, "user.delete", "user", t.username, "Xóa tài khoản"); saveStore(s); return ok();
    }

    if (p === "/api/admin/courses" && method === "GET") return ok({ courses: s.courses });
    if (p === "/api/admin/courses/create") {
      const b = body || {};
      if (!(b.code || "").trim() || !(b.name || "").trim()) return fail("Vui lòng nhập mã và tên khóa học.");
      if (s.courses.some((c) => c.code.toLowerCase() === b.code.trim().toLowerCase())) return fail("Mã khóa học đã tồn tại.");
      const c = {
        id: uid("c_"), code: b.code.trim().toUpperCase(), name: b.name.trim(), status: "draft", description: b.description || "",
        credits: 3, semester: "", chapters: [{ id: uid("ch"), title: "Chương 1", type: "theory", hours: 3, enabled: true }],
        datasets: [], access: { visibility: "enrolled", requireApproval: false, allowGuestPreview: false, allowSqlRun: true, allowLateSubmit: false, maxStudents: 100, openAt: "", closeAt: "", lecturers: [] },
        updatedAt: new Date().toISOString(),
      };
      s.courses.unshift(c); logAct(s, "course.create", "course", c.code, "Tạo khóa học mới"); saveStore(s); return ok({ course: c });
    }
    if (p === "/api/admin/courses/update") {
      const b = body || {}, i = s.courses.findIndex((c) => c.id === b.id);
      if (i < 0) return fail("Không tìm thấy khóa học.");
      if (!(b.name || "").trim()) return fail("Tên khóa học không được để trống.");
      if (s.courses.some((c, j) => j !== i && c.code.toLowerCase() === String(b.code).toLowerCase())) return fail("Mã khóa học đã tồn tại.");
      s.courses[i] = { ...b, updatedAt: new Date().toISOString() };
      logAct(s, "course.update", "course", b.code, "Cập nhật cấu hình khóa học"); saveStore(s); return ok({ course: s.courses[i] });
    }
    return fail("Không hỗ trợ: " + p);
  }

  /*API */
  async function api(path, method = "GET", body) {
    if (location.protocol !== "file:" && !window.BNQ_ADMIN_FORCE_DEMO) {
      try {
        const r = await fetch(path, {
          method, credentials: "include",
          headers: body ? { "Content-Type": "application/json" } : undefined,
          body: body ? JSON.stringify(body) : undefined,
        });
        if (r.status === 401 || r.status === 403) return { ok: false, error: "Bạn không có quyền truy cập khu vực quản trị." };
        if (r.ok) { STATE.mode = "api"; return await r.json(); }
      } catch (e) { /* chuyển sang demo */ }
    }
    STATE.mode = "demo";
    return demo(path, method, body);
  }

  function renderNavUser() {
    const box = $("#navAuthArea");
    if (!box) return;
    const ini = (STATE.me.fullName || STATE.me.username || "AD").split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase();
    box.innerHTML = `
      <div class="user-pill" title="Đang đăng nhập với quyền Quản trị">
        <span class="user-avatar">${escHtml(ini)}</span>
        <span class="user-identity"><span class="user-name">${escHtml(STATE.me.fullName || STATE.me.username)}</span><span class="user-role">Quản trị viên</span></span>
      </div>`;
  }
  function renderModeNote() {
    const n = $("#adminModeNote");
    if (!n) return;
    n.innerHTML = STATE.mode === "demo"
      ? "<i class='bi bi-exclamation-triangle-fill'></i> <strong>Chế độ demo</strong>: chưa kết nối API <code>/api/admin</code>, dữ liệu giả lập lưu trên trình duyệt này."
      : "<i class='bi bi-lock-fill'></i> Dữ liệu từ máy chủ BNQ LMS. Nội dung chat riêng tư của sinh viên không hiển thị ở đây.";
  }
  async function initShell() {
    const me = await api("/api/auth/me");
    if (me && me.ok && me.user) STATE.me = { ...STATE.me, ...me.user };
    renderNavUser();
  }

  /* DASHBOARD */
  function barChart(title, series, key, unit, cls = "") {
    const recent = (series || []).slice(-14);
    const max = Math.max(1, ...recent.map((r) => Number(r[key] || 0)));
    const bars = recent.map((r) => {
      const v = Number(r[key] || 0), h = Math.max(4, Math.round((v / max) * 115));
      return `<div class="adm-bar-col" title="${escHtml(r.date)}: ${v} ${unit}">
        <span class="adm-bar-val">${v}</span><div class="adm-bar-fill ${cls}" style="height:${h}px"></div>
        <span class="adm-bar-lbl">${escHtml(String(r.date || "").slice(5))}</span></div>`;
    }).join("");
    return `<div class="adm-chart-box"><div class="adm-chart-title">${title}</div>
      <div class="adm-chart-bars">${bars || '<div class="adm-empty">Chưa có dữ liệu</div>'}</div></div>`;
  }

  async function pageDashboard() {
    const range = { v: "7d" };
    async function load() {
      const [d, act, al] = await Promise.all([
        api(`/api/admin/dashboard?range=${encodeURIComponent(range.v)}`),
        api("/api/admin/activity"), api("/api/admin/security/alerts"),
      ]);
      renderModeNote();
      if (!d.ok) { $("#kpiGrid").innerHTML = `<div class="adm-empty">${escHtml(d.error || "Không tải được số liệu.")}</div>`; return; }
      const k = d.kpis || {};
      const cards = [
        ["bi-people-fill", "Tổng tài khoản", k.totalUsers], ["bi-mortarboard-fill", "Sinh viên", k.totalStudents],
        ["bi-easel2-fill", "Giảng viên", k.totalLecturers], ["bi-lightning-charge-fill", "Hoạt động (24h)", k.activeUsers24h],
        ["bi-person-plus-fill", `Người dùng mới (${range.v})`, k.newUsersRange], ["bi-collection-fill", "Tổng lớp học", k.totalClasses],
        ["bi-clipboard2-check-fill", "Tổng bài tập", k.totalAssignments], ["bi-journal-check", "Tổng bài kiểm tra", k.totalExams],
        ["bi-stopwatch-fill", "Phút hoạt động", k.totalActiveMinutes], ["bi-shield-exclamation", "Cảnh báo bảo mật mở", k.openSecurityAlerts, (k.openSecurityAlerts || 0) > 0],
      ];
      $("#kpiGrid").innerHTML = cards.map(([ic, lb, v, danger]) =>
        `<div class="role-dashboard-card adm-kpi-card ${danger ? "danger" : ""}"><i class="bi ${ic} adm-kpi-icon"></i><span>${lb}</span><strong>${Number(v || 0).toLocaleString("vi-VN")}</strong></div>`).join("");
      $("#chartGrid").innerHTML =
        barChart("<i class='bi bi-stopwatch-fill'></i> Thời gian sử dụng thực tế (phút/ngày)", d.series, "activeMinutes", "phút") +
        barChart("<i class='bi bi-graph-up-arrow'></i> Lượt truy cập & đăng nhập (lượt/ngày)", d.series, "visits", "lượt", "alt") +
        barChart("<i class='bi bi-person-check-fill'></i> Người dùng hoạt động theo ngày", d.series, "activeUsers", "người", "dark");
      const logs = ((act && act.activityLogs) || []).slice(0, 6);
      $("#recentActivity").innerHTML = logs.map((l) => `
        <div class="adm-item"><code>${escHtml(l.action)}</code> · <strong>@${escHtml(l.username)}</strong> <i class="bi bi-arrow-right-short"></i> ${escHtml(l.targetType)} <strong>${escHtml(l.targetId)}</strong>
          <div class="adm-muted">${escHtml(l.detail)}</div><time>${fmtDate(l.createdAt)}</time></div>`).join("") || '<div class="adm-empty">Chưa có nhật ký.</div>';
      const alerts = ((al && al.alerts) || []).slice(0, 4);
      $("#recentAlerts").innerHTML = alerts.map((a) => `
        <div class="adm-item"><span class="adm-badge ${a.severity === "high" ? "red" : "amber"}">${escHtml(String(a.severity).toUpperCase())}</span>
          <span class="adm-badge ${a.status === "open" ? "red" : "green"}">${a.status === "open" ? "Đang mở" : "Đã xử lý"}</span>
          <div style="margin-top:5px">${escHtml(a.summary)}</div>
          <div class="adm-muted">IP <code>${escHtml(a.ipAddress)}</code> · ${(a.usernames || []).map((x) => "@" + escHtml(x)).join(", ")}</div><time>${fmtDate(a.createdAt)}</time></div>`).join("") || '<div class="adm-empty">Không có cảnh báo.</div>';
      $("#openAlertBadge").textContent = `${k.openSecurityAlerts || 0} đang mở`;
    }
    $("#admRangeSel").addEventListener("change", (e) => { range.v = e.target.value; load(); });
    $("#admRefreshBtn").addEventListener("click", async () => { await load(); toast("Đã cập nhật dữ liệu thống kê.", "ok"); });
    const o = location.origin === "null" || location.protocol === "file:" ? "https://your-domain" : location.origin;
    $("#authLinks").innerHTML = `
      <div><strong>Đăng ký chung:</strong> <code>${escHtml(o)}/register</code></div>
      <div><strong>Đăng ký Sinh viên:</strong> <code>${escHtml(o)}/register/student</code></div>
      <div><strong>Đăng ký Giảng viên:</strong> <code>${escHtml(o)}/register/lecturer</code></div>
      <div><strong>Đăng nhập:</strong> <code>${escHtml(o)}/login</code></div>
      <div><strong>OAuth Callbacks:</strong> <code>/auth/google/callback</code> · <code>/auth/github/callback</code> · <code>/auth/microsoft/callback</code></div>`;
    await load();
  }

  /* USER MANAGEMENT */
  async function pageUsers() {
    const S = { users: [], q: "", role: "", status: "", page: 1, per: 8 };

    async function load() {
      const qs = new URLSearchParams();
      if (S.q) qs.set("q", S.q);
      if (S.role) qs.set("role", S.role);
      if (S.status) qs.set("status", S.status);
      const r = await api(`/api/admin/users?${qs}`);
      renderModeNote();
      if (!r.ok) { $("#usersBody").innerHTML = `<tr><td colspan="6" class="adm-empty">${escHtml(r.error || "Không tải được danh sách.")}</td></tr>`; return; }
      S.users = r.users || [];
      const all = await api("/api/admin/users");
      const a = (all && all.users) || S.users;
      $("#statTotal").textContent = a.length;
      $("#statStudent").textContent = a.filter((x) => x.role === "student").length;
      $("#statLecturer").textContent = a.filter((x) => x.role === "lecturer").length;
      $("#statAdmin").textContent = a.filter((x) => x.role === "admin").length;
      $("#statLocked").textContent = a.filter((x) => x.status === "locked").length;
      render();
    }

    function render() {
      const total = S.users.length, pages = Math.max(1, Math.ceil(total / S.per));
      S.page = Math.min(S.page, pages);
      const slice = S.users.slice((S.page - 1) * S.per, S.page * S.per);
      $("#usersCount").textContent = total;
      $("#usersBody").innerHTML = slice.map((u) => {
        const locked = u.status === "locked", self = u.username === STATE.me.username;
        return `<tr>
          <td><strong>${escHtml(u.fullName)}</strong><small>@${escHtml(u.username)} · ${escHtml(u.email || "chưa có email")}</small></td>
          <td><select class="pill-select admin-role-select" data-act="role" data-user="${escHtml(u.username)}" ${self ? "disabled" : ""}>
            ${Object.entries(ROLE_LABEL).map(([v, l]) => `<option value="${v}" ${u.role === v ? "selected" : ""}>${l}</option>`).join("")}</select></td>
          <td><span class="adm-badge ${locked ? "red" : "green"}">${locked ? "Đã khóa" : "Hoạt động"}</span></td>
          <td>${u.activeMinutes || 0} phút<small>${u.loginCount || 0} lượt đăng nhập</small></td>
          <td>${fmtDate(u.lastLoginAt)}</td>
          <td><div class="adm-actions">
            <button class="btn-outline-brown btn-sm" data-act="edit" data-user="${escHtml(u.username)}"><i class="bi bi-pencil-fill"></i> Sửa</button>
            ${self ? '<span class="adm-badge brown">Tài khoản của bạn</span>' : `
              <button class="btn-outline-brown btn-sm" data-act="lock" data-user="${escHtml(u.username)}" data-next="${locked ? "active" : "locked"}">${locked ? "<i class='bi bi-unlock-fill'></i> Mở khóa" : "<i class='bi bi-lock-fill'></i> Khóa"}</button>
              <button class="btn-danger" data-act="del" data-user="${escHtml(u.username)}"><i class="bi bi-trash3-fill"></i> Xóa</button>`}
          </div></td></tr>`;
      }).join("") || '<tr><td colspan="6" class="adm-empty">Không tìm thấy tài khoản phù hợp.</td></tr>';
      $("#usersPager").innerHTML = `
        <span>Hiển thị ${total ? (S.page - 1) * S.per + 1 : 0}–${Math.min(S.page * S.per, total)} / ${total}</span>
        <div class="adm-actions">
          <button class="btn-outline-brown btn-sm" data-pg="-1" ${S.page <= 1 ? "disabled" : ""}><i class="bi bi-chevron-left"></i> Trước</button>
          <span style="align-self:center">Trang ${S.page}/${pages}</span>
          <button class="btn-outline-brown btn-sm" data-pg="1" ${S.page >= pages ? "disabled" : ""}>Sau <i class="bi bi-chevron-right"></i></button>
        </div>`;
    }

    const userForm = (u) => `
      <div class="adm-form-grid">
        <div class="adm-field"><label>Tên đăng nhập *</label><input name="username" value="${escHtml(u?.username || "")}" ${u ? "readonly" : 'required placeholder="vd: sv_nguyenan"'} /></div>
        <div class="adm-field"><label>Họ và tên *</label><input name="fullName" value="${escHtml(u?.fullName || "")}" placeholder="Nguyễn Văn An" /></div>
        <div class="adm-field"><label>Email</label><input name="email" type="email" value="${escHtml(u?.email || "")}" placeholder="an@bnq.edu.vn" /></div>
        <div class="adm-field"><label>Vai trò</label>
          <select name="role" ${u && u.username === STATE.me.username ? "disabled" : ""}>${Object.entries(ROLE_LABEL).map(([v, l]) => `<option value="${v}" ${(u?.role || "student") === v ? "selected" : ""}>${l}</option>`).join("")}</select></div>
        <div class="adm-field ${u ? "" : "full"}"><label>${u ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu (≥ 6 ký tự) *"}</label><input name="password" type="password" autocomplete="new-password" /></div>
        ${u ? `<div class="adm-field"><label>Trạng thái</label><select name="status" ${u.username === STATE.me.username ? "disabled" : ""}>
          <option value="active" ${u.status !== "locked" ? "selected" : ""}>Hoạt động</option><option value="locked" ${u.status === "locked" ? "selected" : ""}>Đã khóa</option></select></div>` : ""}
      </div>`;

    function openCreate() {
      openModal({
        icon: "bi-person-plus-fill", title: "Tạo tài khoản mới", body: userForm(null), submitText: "Tạo tài khoản",
        onSubmit: async (d) => {
          const r = await api("/api/admin/users/create", "POST", d);
          if (!r.ok) return r.error || "Không thể tạo tài khoản.";
          toast(`Đã tạo tài khoản @${r.username || d.username} thành công!`, "ok"); await load(); return null;
        },
      });
    }
    function openEdit(username) {
      const u = S.users.find((x) => x.username === username);
      if (!u) return;
      openModal({
        icon: "bi-pencil-square", title: `Sửa tài khoản @${u.username}`, body: userForm(u), submitText: "Lưu thay đổi",
        onSubmit: async (d) => {
          if (!(d.fullName || "").trim()) return "Vui lòng nhập họ và tên.";
          if (d.email && !/^\S+@\S+\.\S+$/.test(d.email)) return "Email không hợp lệ.";
          const r = await api("/api/admin/users/update", "POST", { ...d, role: d.role || u.role, status: d.status || u.status, targetUsername: u.username });
          if (!r.ok) return r.error || "Không thể cập nhật.";
          toast(`Đã cập nhật @${u.username}.`, "ok"); await load(); return null;
        },
      });
    }

    $("#openCreateUserBtn").addEventListener("click", openCreate);
    $("#admFilterApplyBtn").addEventListener("click", () => {
      S.q = $("#admUserSearch").value.trim(); S.role = $("#admRoleFilter").value; S.status = $("#admStatusFilter").value; S.page = 1; load();
    });
    $("#admUserSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") $("#admFilterApplyBtn").click(); });
    $("#admRoleFilter").addEventListener("change", () => $("#admFilterApplyBtn").click());
    $("#admStatusFilter").addEventListener("change", () => $("#admFilterApplyBtn").click());

    $("#usersPager").addEventListener("click", (e) => {
      const b = e.target.closest("[data-pg]"); if (!b) return; S.page += Number(b.dataset.pg); render();
    });
    $("#usersBody").addEventListener("change", async (e) => {
      const sel = e.target.closest('[data-act="role"]'); if (!sel) return;
      const r = await api("/api/admin/users/role", "POST", { targetUsername: sel.dataset.user, role: sel.value });
      toast(r.ok ? `Đã đổi vai trò @${sel.dataset.user} thành ${ROLE_LABEL[sel.value]}.` : (r.error || "Không thể đổi vai trò."), r.ok ? "ok" : "error");
      await load();
    });
    $("#usersBody").addEventListener("click", async (e) => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const user = b.dataset.user;
      if (b.dataset.act === "edit") return openEdit(user);
      if (b.dataset.act === "lock") {
        const next = b.dataset.next;
        if (!(await confirmBox(`Xác nhận <strong>${next === "locked" ? "KHÓA" : "MỞ KHÓA"}</strong> tài khoản <strong>@${escHtml(user)}</strong>?${next === "locked" ? " Các phiên đăng nhập hiện tại sẽ bị thu hồi." : ""}`, next === "locked" ? "Khóa tài khoản" : "Mở khóa", next === "locked"))) return;
        const r = await api("/api/admin/users/status", "POST", { targetUsername: user, status: next });
        toast(r.ok ? (next === "locked" ? `Đã khóa @${user} và thu hồi phiên đăng nhập.` : `Đã mở khóa @${user}.`) : (r.error || "Không thể cập nhật trạng thái."), r.ok ? "ok" : "error");
        await load();
      }
      if (b.dataset.act === "del") {
        if (!(await confirmBox(`Xóa vĩnh viễn tài khoản <strong>@${escHtml(user)}</strong>? Hành động này không thể hoàn tác.`, "Xóa tài khoản", true, "Xóa tài khoản"))) return;
        const r = await api("/api/admin/users/delete", "POST", { targetUsername: user });
        toast(r.ok ? `Đã xóa tài khoản @${user}.` : (r.error || "Không thể xóa."), r.ok ? "ok" : "error");
        await load();
      }
    });
    await load();
  }

  /* =================================================================== COURSE CONFIG */
  async function pageCourses() {
    const S = { courses: [], lecturers: [], id: null, draft: null, saved: "", tab: "info" };
    const dirty = () => S.draft && JSON.stringify(S.draft) !== S.saved;
    const STATUS = { draft: ["Bản nháp", "amber"], published: ["Đang mở", "green"], archived: ["Lưu trữ", ""] };

    async function load(selectId) {
      const [c, u] = await Promise.all([api("/api/admin/courses"), api("/api/admin/users?role=lecturer")]);
      renderModeNote();
      if (!c.ok) { $("#courseList").innerHTML = `<div class="adm-empty">${escHtml(c.error || "Không tải được khóa học.")}</div>`; return; }
      S.courses = c.courses || [];
      S.lecturers = (u.users || []).filter((x) => x.status !== "locked");
      const id = selectId || S.id || (S.courses[0] && S.courses[0].id);
      select(id, true);
    }

    function select(id, force) {
      if (!force && dirty() && id !== S.id) { confirmBox("Bạn có thay đổi chưa lưu. Chuyển khóa học sẽ mất các thay đổi này.", "Bỏ thay đổi", true, "Thay đổi chưa lưu").then((ok) => ok && select(id, true)); return; }
      const c = S.courses.find((x) => x.id === id);
      S.id = c ? c.id : null; S.draft = c ? clone(c) : null; S.saved = c ? JSON.stringify(S.draft) : "";
      renderList(); renderEditor();
    }

    function renderList() {
      $("#courseCount").textContent = S.courses.length;
      $("#courseList").innerHTML = S.courses.map((c) => {
        const st = STATUS[c.status] || STATUS.draft;
        return `<button type="button" class="course-pick ${c.id === S.id ? "active" : ""}" data-id="${escHtml(c.id)}">
          <strong>${escHtml(c.name)}</strong>
          <small><span>${escHtml(c.code)} · ${c.chapters.length} chương</span><span class="adm-badge ${st[1]}">${st[0]}</span></small></button>`;
      }).join("") || '<div class="adm-empty">Chưa có khóa học. Bấm “Tạo khóa học”.</div>';
    }

    const toggle = (name, label, checked, hint = "") =>
      `<label class="adm-switch"><input type="checkbox" data-bind="${name}" ${checked ? "checked" : ""}/> <span>${label}${hint ? `<br/><small class="adm-muted">${hint}</small>` : ""}</span></label>`;

    function tabInfo(d) {
      return `<div class="adm-form-grid">
        <div class="adm-field"><label>Mã khóa học</label><input data-bind="code" value="${escHtml(d.code)}" /></div>
        <div class="adm-field"><label>Trạng thái</label><select data-bind="status">
          ${Object.entries(STATUS).map(([v, s]) => `<option value="${v}" ${d.status === v ? "selected" : ""}>${s[0]}</option>`).join("")}</select>
          <small>Khóa học “Lưu trữ” sẽ ẩn khỏi sinh viên (không xóa dữ liệu).</small></div>
        <div class="adm-field full"><label>Tên khóa học</label><input data-bind="name" value="${escHtml(d.name)}" /></div>
        <div class="adm-field full"><label>Mô tả</label><textarea data-bind="description">${escHtml(d.description)}</textarea></div>
        <div class="adm-field"><label>Số tín chỉ</label><input type="number" min="0" max="20" data-bind="credits" data-num value="${escHtml(d.credits)}" /></div>
        <div class="adm-field"><label>Học kỳ</label><input data-bind="semester" value="${escHtml(d.semester)}" placeholder="HK1 2026–2027" /></div>
      </div>`;
    }
    function chapterRows(d) {
      const rows = d.chapters.map((c, i) => `
        <div class="chapter-row ${c.enabled ? "" : "off"}" data-i="${i}">
          <span class="no">${i + 1}</span>
          <input type="text" data-ch="title" value="${escHtml(c.title)}" aria-label="Tên chương" />
          <span class="col-hours"><input type="number" min="0" max="99" data-ch="hours" value="${escHtml(c.hours)}" aria-label="Số tiết" title="Số tiết" /></span>
          <span class="col-type"><select data-ch="type" aria-label="Loại">${Object.entries(CHAPTER_TYPES).map(([v, l]) => `<option value="${v}" ${c.type === v ? "selected" : ""}>${l}</option>`).join("")}</select></span>
          <div class="adm-actions">
            <button type="button" class="btn-outline-brown btn-sm" data-chact="up" ${i === 0 ? "disabled" : ""} title="Lên"><i class="bi bi-arrow-up"></i></button>
            <button type="button" class="btn-outline-brown btn-sm" data-chact="down" ${i === d.chapters.length - 1 ? "disabled" : ""} title="Xuống"><i class="bi bi-arrow-down"></i></button>
            <button type="button" class="btn-outline-brown btn-sm" data-chact="toggle">${c.enabled ? "Ẩn" : "Hiện"}</button>
            <button type="button" class="btn-danger" data-chact="rm" title="Gỡ chương khỏi khóa học"><i class="bi bi-x-lg"></i></button>
          </div>
        </div>`).join("");
      return rows || '<div class="adm-empty">Chưa có chương nào.</div>';
    }
    function tabChapters(d) {
      const hrs = d.chapters.filter((c) => c.enabled).reduce((a, c) => a + Number(c.hours || 0), 0);
      return `<div class="adm-card-head"><small>${d.chapters.filter((c) => c.enabled).length}/${d.chapters.length} chương đang bật · tổng <strong>${hrs}</strong> tiết</small>
        <button type="button" class="btn-solid-brown btn-sm" id="addChapterBtn"><i class="bi bi-plus-lg"></i> Thêm chương</button></div>
        <div id="chapterRows">${chapterRows(d)}</div>`;
    }
    function tabDatasets(d) {
      const have = new Set(d.datasets.map((x) => x.name));
      const missing = Object.keys(DATASET_CATALOG).filter((n) => !have.has(n));
      const cards = d.datasets.map((x, i) => `
        <div class="dataset-card ${x.enabled ? "" : "off"}" data-i="${i}">
          <h4><span><i class="bi bi-database-fill"></i> ${escHtml(x.name)}</span><span class="adm-badge ${x.enabled ? "green" : ""}">${x.enabled ? "Đang bật" : "Tắt"}</span></h4>
          <p>${escHtml(x.description || "—")}</p>
          <div class="tables">${(x.tables || []).map((t) => `<span>${escHtml(t)}</span>`).join("")}</div>
          <div class="access-box">
            <label class="adm-switch"><input type="checkbox" data-ds="enabled" ${x.enabled ? "checked" : ""}/> <span>Cho phép dùng trong khóa học</span></label>
            <label class="adm-switch"><input type="checkbox" data-ds="readOnly" ${x.readOnly ? "checked" : ""}/> <span>Chỉ đọc (chỉ cho SELECT)</span></label>
            <label class="adm-switch"><input type="checkbox" data-ds="allowReset" ${x.allowReset ? "checked" : ""}/> <span>Cho SV khôi phục dữ liệu mẫu</span></label>
            ${x.custom ? '<button type="button" class="btn-danger" data-dsact="rm">Gỡ dataset</button>' : ""}
          </div>
        </div>`).join("");
      return `<div class="adm-card-head"><small>Dataset mẫu mà sinh viên chạy SQL trong khóa học này.</small>
        <div class="adm-actions">
          ${missing.map((n) => `<button type="button" class="btn-outline-brown btn-sm" data-addds="${n}"><i class="bi bi-plus-lg"></i> ${n}</button>`).join("")}
          <button type="button" class="btn-solid-brown btn-sm" id="addCustomDsBtn"><i class="bi bi-plus-lg"></i> Dataset tùy chỉnh</button></div></div>
        <div class="dataset-grid">${cards || '<div class="adm-empty" style="grid-column:1/-1">Chưa gắn dataset nào.</div>'}</div>`;
    }
    function tabAccess(d) {
      const a = d.access;
      return `<div class="adm-form-grid">
        <div class="adm-field"><label>Phạm vi truy cập</label><select data-bind="access.visibility">
          <option value="enrolled" ${a.visibility === "enrolled" ? "selected" : ""}>Chỉ sinh viên được ghi danh</option>
          <option value="public" ${a.visibility === "public" ? "selected" : ""}>Công khai (mọi tài khoản đăng nhập)</option>
          <option value="private" ${a.visibility === "private" ? "selected" : ""}>Riêng tư (chỉ giảng viên & admin)</option></select></div>
        <div class="adm-field"><label>Sĩ số tối đa</label><input type="number" min="0" data-bind="access.maxStudents" data-num value="${escHtml(a.maxStudents)}" /></div>
        <div class="adm-field"><label>Ngày mở</label><input type="date" data-bind="access.openAt" value="${escHtml(a.openAt)}" /></div>
        <div class="adm-field"><label>Ngày đóng</label><input type="date" data-bind="access.closeAt" value="${escHtml(a.closeAt)}" /></div>
        <div class="adm-field full access-box">
          ${toggle("access.requireApproval", "Yêu cầu giảng viên duyệt khi sinh viên ghi danh", a.requireApproval)}
          ${toggle("access.allowGuestPreview", "Cho khách xem thử chương đầu (không đăng nhập)", a.allowGuestPreview)}
          ${toggle("access.allowSqlRun", "Cho phép chạy SQL trong môi trường thực hành", a.allowSqlRun)}
          ${toggle("access.allowLateSubmit", "Cho phép nộp bài sau khi khóa học đóng", a.allowLateSubmit)}
        </div>
        <div class="adm-field full"><label>Giảng viên phụ trách</label>
          <div class="access-lecturers">${S.lecturers.map((l) => `<label><input type="checkbox" data-lec="${escHtml(l.username)}" ${a.lecturers.includes(l.username) ? "checked" : ""}/> ${escHtml(l.fullName)} <small class="adm-muted">@${escHtml(l.username)}</small></label>`).join("") || '<span class="adm-muted">Chưa có giảng viên hoạt động.</span>'}</div>
        </div>
      </div>`;
    }

    function renderEditor() {
      const root = $("#courseEditor");
      const d = S.draft;
      if (!d) { root.innerHTML = '<div class="adm-card"><div class="adm-empty">Chọn một khóa học bên trái hoặc tạo khóa học mới.</div></div>'; return; }
      const tabs = [["info", "<i class='bi bi-info-circle-fill'></i> Thông tin"], ["chapters", "<i class='bi bi-journal-bookmark-fill'></i> Chương"], ["datasets", "<i class='bi bi-database-fill'></i> Dataset mẫu"], ["access", "<i class='bi bi-shield-lock-fill'></i> Quyền truy cập"]];
      const body = { info: tabInfo, chapters: tabChapters, datasets: tabDatasets, access: tabAccess }[S.tab](d);
      root.innerHTML = `
        <div class="adm-card">
          <div class="adm-card-head"><h3>${escHtml(d.name || "Khóa học")}</h3><small>Cập nhật: ${fmtDate(d.updatedAt)}</small></div>
          <div class="adm-tabs">${tabs.map(([k, l]) => `<button type="button" class="adm-tab ${S.tab === k ? "active" : ""}" data-tab="${k}">${l}</button>`).join("")}</div>
          <div id="tabBody">${body}</div>
          <div class="sticky-savebar">
            <span class="dirty" id="dirtyMsg"></span>
            <div class="adm-actions">
              <button type="button" class="btn-outline-brown" id="resetDraftBtn">Hoàn tác</button>
              <button type="button" class="btn-solid-brown" id="saveCourseBtn"><i class="bi bi-floppy-fill"></i> Lưu cấu hình</button>
            </div>
          </div>
        </div>`;
      updateDirty();
    }
    function updateDirty() {
      const m = $("#dirtyMsg"), sv = $("#saveCourseBtn"), rs = $("#resetDraftBtn");
      if (!m) return;
      const d = dirty();
      m.className = d ? "dirty" : "adm-muted"; m.textContent = d ? "Có thay đổi chưa lưu" : "Đã lưu — không có thay đổi";
      sv.disabled = !d; rs.disabled = !d;
    }

    const setPath = (obj, path, val) => { const k = path.split("."); let o = obj; while (k.length > 1) o = o[k.shift()]; o[k[0]] = val; };

    /* ----- sự kiện editor (delegation) ----- */
    const editor = $("#courseEditor");
    editor.addEventListener("input", (e) => {
      const t = e.target;
      if (t.dataset.bind) { setPath(S.draft, t.dataset.bind, t.type === "checkbox" ? t.checked : t.hasAttribute("data-num") ? Number(t.value) : t.value); updateDirty(); }
      else if (t.dataset.ch) {
        const i = Number(t.closest("[data-i]").dataset.i);
        S.draft.chapters[i][t.dataset.ch] = t.dataset.ch === "hours" ? Number(t.value) : t.value; updateDirty();
      }
    });
    editor.addEventListener("change", (e) => {
      const t = e.target;
      if (t.dataset.bind && t.type === "checkbox") { setPath(S.draft, t.dataset.bind, t.checked); updateDirty(); }
      if (t.dataset.ch === "hours" || t.dataset.ch === "type") { updateDirty(); }
      if (t.dataset.ds) { S.draft.datasets[Number(t.closest("[data-i]").dataset.i)][t.dataset.ds] = t.checked; renderEditor(); }
      if (t.dataset.lec) {
        const l = S.draft.access.lecturers, i = l.indexOf(t.dataset.lec);
        if (t.checked && i < 0) l.push(t.dataset.lec); if (!t.checked && i >= 0) l.splice(i, 1); updateDirty();
      }
    });
    editor.addEventListener("click", async (e) => {
      const t = e.target.closest("button"); if (!t) return;
      if (t.dataset.tab) { S.tab = t.dataset.tab; return renderEditor(); }
      if (t.id === "resetDraftBtn") { S.draft = JSON.parse(S.saved); return renderEditor(); }
      if (t.id === "saveCourseBtn") return save();
      if (t.id === "addChapterBtn") {
        S.draft.chapters.push({ id: uid("ch"), title: `Chương ${S.draft.chapters.length + 1}`, type: "theory", hours: 3, enabled: true }); return renderEditor();
      }
      if (t.dataset.chact) {
        const i = Number(t.closest("[data-i]").dataset.i), arr = S.draft.chapters;
        if (t.dataset.chact === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
        if (t.dataset.chact === "down" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
        if (t.dataset.chact === "toggle") arr[i].enabled = !arr[i].enabled;
        if (t.dataset.chact === "rm") {
          if (!(await confirmBox(`Gỡ <strong>${escHtml(arr[i].title)}</strong> khỏi cấu hình khóa học? (Chỉ có hiệu lực sau khi bấm Lưu.)`, "Gỡ chương", true))) return;
          arr.splice(i, 1);
        }
        return renderEditor();
      }
      if (t.dataset.addds) {
        const n = t.dataset.addds, c = DATASET_CATALOG[n];
        S.draft.datasets.push({ name: n, description: c.description, tables: c.tables.slice(), enabled: true, readOnly: true, allowReset: true, custom: false }); return renderEditor();
      }
      if (t.dataset.dsact === "rm") { S.draft.datasets.splice(Number(t.closest("[data-i]").dataset.i), 1); return renderEditor(); }
      if (t.id === "addCustomDsBtn") {
        openModal({
          icon: "bi-database-add", title: "Dataset tùy chỉnh", submitText: "Thêm dataset",
          body: `<div class="adm-form-grid">
            <div class="adm-field full"><label>Tên dataset *</label><input name="name" required placeholder="VD: QLThuVien" /></div>
            <div class="adm-field full"><label>Mô tả</label><input name="description" /></div>
            <div class="adm-field full"><label>Các bảng (cách nhau bằng dấu phẩy)</label><input name="tables" placeholder="SACH, DOCGIA, MUONTRA" /></div></div>`,
          onSubmit: (v) => {
            const name = (v.name || "").trim();
            if (!/^[A-Za-z][A-Za-z0-9_]{1,40}$/.test(name)) return "Tên dataset: bắt đầu bằng chữ, chỉ gồm chữ/số/gạch dưới.";
            if (S.draft.datasets.some((x) => x.name.toLowerCase() === name.toLowerCase())) return "Dataset này đã được gắn.";
            S.draft.datasets.push({ name, description: v.description || "", tables: (v.tables || "").split(",").map((x) => x.trim().toUpperCase()).filter(Boolean), enabled: true, readOnly: true, allowReset: true, custom: true });
            renderEditor(); return null;
          },
        });
      }
    });

    async function save() {
      const d = S.draft;
      if (!d.name.trim()) { toast("Tên khóa học không được để trống.", "error"); S.tab = "info"; return renderEditor(); }
      if (!d.code.trim()) { toast("Mã khóa học không được để trống.", "error"); S.tab = "info"; return renderEditor(); }
      if (d.chapters.some((c) => !String(c.title).trim())) { toast("Có chương chưa đặt tên.", "error"); S.tab = "chapters"; return renderEditor(); }
      if (d.access.openAt && d.access.closeAt && d.access.closeAt < d.access.openAt) { toast("Ngày đóng phải sau ngày mở.", "error"); S.tab = "access"; return renderEditor(); }
      d.code = d.code.trim().toUpperCase();
      const r = await api("/api/admin/courses/update", "POST", d);
      if (!r.ok) return toast(r.error || "Không thể lưu cấu hình.", "error");
      toast("Đã lưu cấu hình khóa học.", "ok");
      await load(d.id);
    }

    $("#courseList").addEventListener("click", (e) => { const b = e.target.closest("[data-id]"); if (b) select(b.dataset.id); });
    $("#openCreateCourseBtn").addEventListener("click", () => {
      openModal({
        icon: "bi-journal-plus", title: "Tạo khóa học", submitText: "Tạo khóa học",
        body: `<div class="adm-form-grid">
          <div class="adm-field"><label>Mã khóa học *</label><input name="code" required placeholder="BNQ-CSDL02" /></div>
          <div class="adm-field"><label>Tên khóa học *</label><input name="name" required placeholder="Cơ sở dữ liệu nâng cao" /></div>
          <div class="adm-field full"><label>Mô tả</label><textarea name="description"></textarea></div></div>`,
        onSubmit: async (v) => {
          const r = await api("/api/admin/courses/create", "POST", v);
          if (!r.ok) return r.error || "Không thể tạo khóa học.";
          toast("Đã tạo khóa học mới (bản nháp).", "ok"); S.tab = "info"; S.id = null; S.draft = null; await load(r.course && r.course.id); return null;
        },
      });
    });
    window.addEventListener("beforeunload", (e) => { if (dirty()) { e.preventDefault(); e.returnValue = ""; } });
    await load();
  }

  /* ------------------------------------------------------------------ khởi động */
  document.addEventListener("DOMContentLoaded", async () => {
    const page = document.body.dataset.page;
    await initShell();
    const run = { dashboard: pageDashboard, users: pageUsers, courses: pageCourses }[page];
    if (run) await run();
    renderModeNote();
  });
  window.BNQAdmin = { api, toast, escHtml, fmtDate };
})();