/* BNQ LMS Admin Module (/admin)
   Dashboard KPIs & Charts, User Management (CRUD + Lock/Unlock),
   Shared-IP Security Alerts, and Audit Logs (strictly privacy-compliant) */

(function (LMS) {
  const adminState = {
    tab: "dashboard",
    range: "7d",
    search: "",
    roleFilter: "",
    statusFilter: "",
    dashboard: null,
    users: [],
    chapters: [],
    alerts: [],
    accessRequests: [],
    activity: null,
    usingMock: false,
  };

  async function loadMockDb() {
    const KEY = "datalesson_btl22_store_v1";
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    try {
      const r = await fetch("db.json");
      if (r.ok) {
        const d = await r.json();
        try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {}
        return d;
      }
    } catch {}
    return { users: [], chapters: [], exercises: [], schemaBlueprints: [], topicFeedbacks: [] };
  }

  function saveMockDb(db) {
    try { localStorage.setItem("datalesson_btl22_store_v1", JSON.stringify(db)); } catch {}
  }

  function renderBarChart(title, series, valueKey, unit, altClass = "") {
    const recent = (series || []).slice(-14);
    const maxVal = Math.max(1, ...recent.map((r) => Number(r[valueKey] || 0)));
    const bars = recent.map((r) => {
      const v = Number(r[valueKey] || 0);
      const h = Math.max(4, Math.round((v / maxVal) * 115));
      const lbl = String(r.date || "").slice(5);
      return `
        <div class="lms-bar-col" title="${escHtml(r.date)}: ${v} ${unit}">
          <span class="lms-bar-val">${v}</span>
          <div class="lms-bar-fill ${altClass}" style="height:${h}px"></div>
          <span class="lms-bar-lbl">${escHtml(lbl)}</span>
        </div>`;
    }).join("");
    return `
      <div class="lms-chart-box">
        <div style="font-weight:700;color:#4E2B15;margin-bottom:6px;">${title}</div>
        <div class="lms-chart-bars">${bars || '<div class="lms-empty">Chưa có dữ liệu</div>'}</div>
      </div>`;
  }

  async function fetchAdminTabData() {
    adminState.usingMock = false;
    if (adminState.tab === "dashboard") {
      const res = await LMS.api(`/api/admin/dashboard?range=${encodeURIComponent(adminState.range)}`);
      if (res.ok) {
        adminState.dashboard = res;
      } else {
        adminState.usingMock = true;
        const localUsers = window.BNQLocalBackend?.getAdminUsers?.()?.users || [];
        const db = await loadMockDb();
        const users = localUsers.length ? localUsers : (db.users || []);
        const today = new Date();
        const series = Array.from({ length: 7 }, (_, i) => {
          const dt = new Date(today.getTime() - (6 - i) * 86400000);
          return {
            date: dt.toISOString().slice(0, 10),
            activeMinutes: 35 + ((i * 17) % 45),
            visits: 12 + ((i * 7) % 18),
            activeUsers: Math.max(2, Math.min(users.length, 3 + (i % 4))),
          };
        });
        adminState.dashboard = {
          ok: true,
          kpis: {
            totalUsers: users.length,
            totalStudents: users.filter((u) => u.role === "student").length,
            totalLecturers: users.filter((u) => u.role === "lecturer").length,
            activeUsers24h: users.filter((u) => u.status !== "disabled" && u.status !== "locked").length,
            newUsersRange: 3,
            totalClasses: (db.courses || []).length || 2,
            totalAssignments: (db.exercises || []).length || 4,
            totalExams: (db.chapters || []).length || 6,
            totalActiveMinutes: series.reduce((s, r) => s + r.activeMinutes, 0),
            openSecurityAlerts: 0,
          },
          series,
        };
      }
    } else if (adminState.tab === "users") {
      const qs = new URLSearchParams();
      if (adminState.search) qs.set("q", adminState.search);
      if (adminState.roleFilter) qs.set("role", adminState.roleFilter);
      if (adminState.statusFilter) qs.set("status", adminState.statusFilter);
      const res = await LMS.api(`/api/admin/users?${qs.toString()}`);
      if (res.ok) {
        adminState.users = res.users || [];
      } else {
        adminState.usingMock = true;
        const localUsers = window.BNQLocalBackend?.getAdminUsers?.()?.users || [];
        let list = localUsers.map((u) => ({
          username: u.username,
          full_name: u.full_name,
          email: u.email,
          role: u.role,
          status: u.status || "active",
          xp: u.xp || 0,
        }));
        if (adminState.search) {
          const kw = adminState.search.toLowerCase();
          list = list.filter((u) => `${u.username} ${u.full_name} ${u.email}`.toLowerCase().includes(kw));
        }
        if (adminState.roleFilter) list = list.filter((u) => u.role === adminState.roleFilter);
        if (adminState.statusFilter) list = list.filter((u) => u.status === adminState.statusFilter);
        adminState.users = list;
      }
    } else if (adminState.tab === "courses") {
      const db = await loadMockDb();
      adminState.chapters = db.chapters || [];
    } else if (adminState.tab === "security") {
      const res = await LMS.api("/api/admin/security/alerts");
      if (res.ok) adminState.alerts = res.alerts || [];
      else adminState.alerts = [];
    } else if (adminState.tab === "access") {
      const res = await LMS.api("/api/admin/access-requests");
      if (res.ok) adminState.accessRequests = res.requests || [];
      else adminState.accessRequests = [];
    } else if (adminState.tab === "activity") {
      const res = await LMS.api("/api/admin/activity");
      if (res.ok) adminState.activity = res;
      else adminState.activity = { activeNow: [], recentLogs: [] };
    }
  }

  function renderAdminUI() {
    const root = $("#lmsAdminRoot");
    if (!root) return;

    const quickBannerHtml = `
      <div class="lms-card" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:#FFFBF5;border:1.5px solid #E4D5C1;">
        <div>
          <strong style="color:#4E2B15;">🛡️ 3 Bảng Quản trị chuẩn (BTL-22):</strong>
          <span style="font-size:0.85rem;color:#725544;">Mở nhanh từng trang chuyên biệt hoặc quay về Trang chủ</span>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn-outline-brown btn-sm" id="admGoHomeBtn">🏠 Về Trang chủ</button>
          <a class="btn-outline-brown btn-sm" href="pages/admin/admin-dashboard.html" style="text-decoration:none;">📊 Bảng 1: Tổng quan Admin</a>
          <a class="btn-outline-brown btn-sm" href="pages/admin/admin-user-management.html" style="text-decoration:none;">👥 Bảng 2: Quản lý người dùng</a>
          <a class="btn-solid-brown btn-sm" href="pages/admin/admin-course-config.html" style="text-decoration:none;">⚙️ Bảng 3: Cấu hình khóa học</a>
        </div>
      </div>`;

    const tabsHtml = quickBannerHtml + `
      <div class="lms-tabs">
        <button class="lms-tab-btn ${adminState.tab === "dashboard" ? "active" : ""}" data-admtab="dashboard"><i class="bi bi-graph-up me-1"></i> 1. Dashboard Thống kê</button>
        <button class="lms-tab-btn ${adminState.tab === "users" ? "active" : ""}" data-admtab="users"><i class="bi bi-people-fill me-1"></i> 2. Quản lý Tài khoản</button>
        <button class="lms-tab-btn ${adminState.tab === "courses" ? "active" : ""}" data-admtab="courses"><i class="bi bi-book-half me-1"></i> 3. Cấu hình Khóa học</button>
        <button class="lms-tab-btn ${adminState.tab === "access" ? "active" : ""}" data-admtab="access"><i class="bi bi-person-check-fill me-1"></i> Yêu cầu quyền /admin</button>
        <button class="lms-tab-btn ${adminState.tab === "security" ? "active" : ""}" data-admtab="security"><i class="bi bi-shield-exclamation me-1"></i> Cảnh báo IP &amp; Bảo mật</button>
        <button class="lms-tab-btn ${adminState.tab === "activity" ? "active" : ""}" data-admtab="activity"><i class="bi bi-clock-history me-1"></i> Nhật ký Hoạt động</button>
      </div>`;

    let bodyHtml = "";

    if (adminState.tab === "dashboard") {
      const d = adminState.dashboard;
      if (!d) {
        bodyHtml = '<div class="lms-empty">Đang tải dữ liệu thống kê...</div>';
      } else {
        const k = d.kpis || {};
        bodyHtml = `
          <div class="lms-toolbar">
            <strong>Khoảng thời gian:</strong>
            <select id="admRangeSel">
              <option value="7d" ${adminState.range === "7d" ? "selected" : ""}>7 ngày gần nhất</option>
              <option value="30d" ${adminState.range === "30d" ? "selected" : ""}>30 ngày gần nhất</option>
              <option value="90d" ${adminState.range === "90d" ? "selected" : ""}>90 ngày gần nhất</option>
            </select>
            <button class="btn-outline-brown btn-sm" id="admRefreshBtn">🔄 Làm mới</button>
          </div>
          <div class="lms-kpi-grid">
            <div class="lms-kpi-card"><span>Tổng tài khoản</span><strong>${k.totalUsers ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Sinh viên</span><strong>${k.totalStudents ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Giảng viên</span><strong>${k.totalLecturers ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Đang hoạt động (24h)</span><strong>${k.activeUsers24h ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Người dùng mới (${adminState.range})</span><strong>${k.newUsersRange ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Tổng lớp học</span><strong>${k.totalClasses ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Tổng bài tập</span><strong>${k.totalAssignments ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Tổng bài kiểm tra</span><strong>${k.totalExams ?? 0}</strong></div>
            <div class="lms-kpi-card"><span>Phút hoạt động thực tế</span><strong>${k.totalActiveMinutes ?? 0} phút</strong></div>
            <div class="lms-kpi-card ${(k.openSecurityAlerts || 0) > 0 ? "danger" : ""}">
              <span>Cảnh báo bảo mật mở</span><strong>${k.openSecurityAlerts ?? 0}</strong>
            </div>
          </div>
          <div class="lms-chart-grid">
            ${renderBarChart("⏱️ Thời gian sử dụng thực tế (phút/ngày)", d.series, "activeMinutes", "phút")}
            ${renderBarChart("📈 Lượt truy cập & đăng nhập (lượt/ngày)", d.series, "visits", "lượt", "alt")}
            ${renderBarChart("👤 Người dùng hoạt động theo ngày", d.series, "activeUsers", "người")}
          </div>
          <div class="lms-formula-box">
            <strong>🔒 Cam kết Quyền riêng tư:</strong> Bảng điều khiển quản trị chỉ hiển thị số liệu vận hành tổng hợp và nhật ký bảo mật. Nội dung trò chuyện riêng tư giữa sinh viên và Chatbot học tập được tách biệt hoàn toàn khỏi khu vực Admin.
          </div>
          <div class="lms-card">
            <div class="lms-card-head"><h3>🔗 Đường dẫn Đăng ký, Đăng nhập &amp; OAuth Callback</h3></div>
            <div class="lms-item-list">
              <div class="lms-item-card">
                <div><strong>Đăng ký chung:</strong> <code>${escHtml(window.location.origin)}/register</code></div>
                <div><strong>Đăng ký Sinh viên:</strong> <code>${escHtml(window.location.origin)}/register/student</code></div>
                <div><strong>Đăng ký Giảng viên:</strong> <code>${escHtml(window.location.origin)}/register/lecturer</code></div>
                <div><strong>Đăng nhập:</strong> <code>${escHtml(window.location.origin)}/login</code></div>
                <div><strong>OAuth Callbacks:</strong> <code>/auth/google/callback</code> · <code>/auth/github/callback</code> · <code>/auth/microsoft/callback</code></div>
              </div>
            </div>
          </div>`;
      }
    } else if (adminState.tab === "users") {
      const rows = adminState.users.map((u) => {
        const isLocked = u.status === "locked";
        const isSelf = u.username === STATE.user?.username;
        return `
          <tr>
            <td><strong>${escHtml(u.fullName)}</strong><br/><small>@${escHtml(u.username)} · ${escHtml(u.email)}</small></td>
            <td>
              <select class="adm-role-sel" data-user="${escHtml(u.username)}" ${isSelf ? "disabled" : ""}>
                <option value="student" ${u.role === "student" ? "selected" : ""}>Sinh viên</option>
                <option value="lecturer" ${u.role === "lecturer" ? "selected" : ""}>Giảng viên</option>
                <option value="admin" ${u.role === "admin" ? "selected" : ""}>Quản trị viên</option>
              </select>
            </td>
            <td><span class="lms-badge ${isLocked ? "red" : "green"}">${isLocked ? "Đã khóa" : "Hoạt động"}</span></td>
            <td>${u.activeMinutes || 0} phút<br/><small>${u.loginCount || 0} lượt đăng nhập</small></td>
            <td>${LMS.fmtDate(u.lastLoginAt)}</td>
            <td>
              <div class="lms-actions">
                ${!isSelf ? `<button class="btn-outline-brown btn-sm adm-toggle-lock" data-user="${escHtml(u.username)}" data-next="${isLocked ? "active" : "locked"}">${isLocked ? "🔓 Mở khóa" : "🔒 Khóa"}</button>` : '<span class="lms-badge gray">Tài khoản của bạn</span>'}
              </div>
            </td>
          </tr>`;
      }).join("");

      bodyHtml = `
        <div class="lms-card">
          <div class="lms-card-head">
            <h3>➕ Tạo tài khoản mới</h3>
          </div>
          <form id="admCreateUserForm" class="lms-form-grid">
            <div class="lms-field"><label>Tên đăng nhập *</label><input name="username" required minlength="3" placeholder="vd: sv_nguyenan" /></div>
            <div class="lms-field"><label>Họ và tên *</label><input name="fullName" required placeholder="Nguyễn Văn An" /></div>
            <div class="lms-field"><label>Email</label><input name="email" type="email" placeholder="an@bnq.edu.vn" /></div>
            <div class="lms-field"><label>Mật khẩu (>=6 ký tự) *</label><input name="password" type="password" required minlength="6" /></div>
            <div class="lms-field">
              <label>Vai trò</label>
              <select name="role">
                <option value="student">Sinh viên</option>
                <option value="lecturer">Giảng viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </div>
            <div class="lms-field" style="justify-content:flex-end;">
              <button type="submit" class="btn-solid-brown">Tạo tài khoản</button>
            </div>
          </form>
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3>👥 Danh sách người dùng (${adminState.users.length})</h3></div>
          <div class="lms-toolbar">
            <input id="admUserSearch" placeholder="Tìm tên, username, email..." value="${escHtml(adminState.search)}" />
            <select id="admRoleFilter">
              <option value="">Tất cả vai trò</option>
              <option value="student" ${adminState.roleFilter === "student" ? "selected" : ""}>Sinh viên</option>
              <option value="lecturer" ${adminState.roleFilter === "lecturer" ? "selected" : ""}>Giảng viên</option>
              <option value="admin" ${adminState.roleFilter === "admin" ? "selected" : ""}>Quản trị viên</option>
            </select>
            <select id="admStatusFilter">
              <option value="">Tất cả trạng thái</option>
              <option value="active" ${adminState.statusFilter === "active" ? "selected" : ""}>Đang hoạt động</option>
              <option value="locked" ${adminState.statusFilter === "locked" ? "selected" : ""}>Đã khóa</option>
            </select>
            <button class="btn-solid-brown btn-sm" id="admFilterApplyBtn">Lọc</button>
          </div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Trạng thái</th><th>Thời gian hoạt động</th><th>Đăng nhập gần nhất</th><th>Thao tác</th></tr></thead>
              <tbody>${rows || '<tr><td colspan="6" class="lms-empty">Không tìm thấy tài khoản phù hợp.</td></tr>'}</tbody>
            </table>
          </div>
        </div>`;
    } else if (adminState.tab === "access") {
      const rows = (adminState.accessRequests || []).map((r) => `
        <tr>
          <td><strong>${escHtml(r.fullName)}</strong><br/><small>@${escHtml(r.username)} · ${escHtml(r.email)} · Vai trò hiện tại: ${escHtml(r.currentRole)}</small></td>
          <td>${escHtml(r.reason || "—")}</td>
          <td>${LMS.fmtDate(r.createdAt)}</td>
          <td><span class="lms-badge ${r.status === "pending" ? "amber" : r.status === "approved" ? "green" : "red"}">${r.status === "pending" ? "Đang chờ duyệt" : r.status === "approved" ? "Đã chấp nhận" : "Đã từ chối"}</span></td>
          <td>
            ${r.status === "pending" ? `
              <div class="lms-actions">
                <button class="btn-solid-brown btn-sm adm-acc-act" data-id="${r.id}" data-act="approve"><i class="bi bi-check-lg"></i> Chấp nhận</button>
                <button class="btn-outline-brown btn-sm adm-acc-act" data-id="${r.id}" data-act="reject"><i class="bi bi-x-lg"></i> Từ chối</button>
              </div>` : `<small>Xử lý bởi @${escHtml(r.reviewedBy || "admin")} lúc ${LMS.fmtDate(r.reviewedAt)}</small>`}
          </td>
        </tr>`).join("");
      bodyHtml = `
        <div class="lms-card">
          <div class="lms-card-head"><h3><i class="bi bi-shield-check me-1"></i> Danh sách yêu cầu truy cập trang quản trị (/admin)</h3></div>
          <p style="margin-top:0;color:#7D5A3C;">Chỉ Quản trị viên mới có quyền phê duyệt hoặc từ chối yêu cầu. Mọi thay đổi vai trò đều được lưu vào Nhật ký hoạt động.</p>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Người gửi yêu cầu</th><th>Lý do</th><th>Thời gian gửi</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>${rows || '<tr><td colspan="5" class="lms-empty">Chưa có yêu cầu truy cập /admin nào.</td></tr>'}</tbody>
            </table>
          </div>
        </div>`;
    } else if (adminState.tab === "courses") {
      const chRows = (adminState.chapters || []).map((c) => `
        <tr>
          <td><strong>${escHtml(c.order ?? c.id)}</strong></td>
          <td>${escHtml(c.title)}</td>
          <td>${escHtml(c.lessonCount ?? 3)} bài</td>
          <td><span class="lms-badge ${c.status === "published" ? "green" : "amber"}">${escHtml(c.status || "published")}</span></td>
          <td>
            <button class="btn-outline-brown btn-sm adm-toggle-ch" data-chid="${escHtml(c.id)}">
              ${c.status === "published" ? "Lưu trữ" : "Xuất bản"}
            </button>
          </td>
        </tr>`).join("");
      bodyHtml = `
        <div class="lms-card">
          <div class="lms-card-head">
            <h3>📚 Quản lý Chương học &amp; Dataset mẫu SQL</h3>
            <a class="btn-solid-brown btn-sm" href="pages/admin/admin-course-config.html" style="text-decoration:none;">Mở toàn màn hình Cấu hình khóa học →</a>
          </div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>STT</th><th>Tên chương</th><th>Số bài</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
              <tbody>${chRows || '<tr><td colspan="5" class="lms-empty">Chưa có dữ liệu chương học.</td></tr>'}</tbody>
            </table>
          </div>
        </div>`;
    } else if (adminState.tab === "security") {
      const cards = adminState.alerts.map((a) => `
        <div class="lms-item-card">
          <div class="lms-item-top">
            <div>
              <strong>${a.alertType === "shared_ip" ? "🌐 Phát hiện trùng địa chỉ IP" : escHtml(a.alertType)}</strong>
              <span class="lms-badge ${a.severity === "high" ? "red" : "amber"}">${escHtml(a.severity.toUpperCase())}</span>
              <span class="lms-badge ${a.status === "open" ? "red" : "green"}">${escHtml(a.status)}</span>
            </div>
            <small>${LMS.fmtDate(a.createdAt)}</small>
          </div>
          <div>${escHtml(a.summary)}</div>
          <div><strong>IP (chỉ hiển thị cho Admin):</strong> <code>${escHtml(a.ipAddress)}</code> · <strong>Tài khoản liên quan:</strong> ${(a.usernames || []).map((u) => `<code>@${escHtml(u)}</code>`).join(", ")}</div>
          <div class="lms-actions">
            ${a.status === "open" ? `
              <button class="btn-solid-brown btn-sm adm-alert-act" data-id="${a.id}" data-status="reviewed">✓ Đánh dấu đã kiểm tra</button>
              <button class="btn-outline-brown btn-sm adm-alert-act" data-id="${a.id}" data-status="dismissed">Bỏ qua (Wi-Fi dùng chung)</button>
            ` : `<small>Đã xử lý bởi @${escHtml(a.reviewedBy || "admin")} lúc ${LMS.fmtDate(a.reviewedAt)}</small>`}
          </div>
        </div>`).join("");
      bodyHtml = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>🛡️ Cảnh báo địa chỉ IP &amp; Bất thường bảo mật</h3></div>
          <p style="margin-top:0;color:#7D5A3C;">Hệ thống tự động ghi nhận khi nhiều tài khoản đăng nhập từ cùng một địa chỉ IP, gửi thông báo nhắc nhở kín đáo nhưng <strong>không tự động khóa tài khoản</strong> (tránh nhầm lẫn Wi-Fi trường học/công cộng).</p>
          <div class="lms-item-list">${cards || '<div class="lms-empty">Hiện chưa có cảnh báo bảo mật nào.</div>'}</div>
        </div>`;
    } else if (adminState.tab === "activity") {
      const act = adminState.activity || { loginLogs: [], activityLogs: [] };
      bodyHtml = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>🔑 Nhật ký Đăng nhập / Đăng xuất gần đây</h3></div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Thời gian</th><th>Tài khoản</th><th>Sự kiện</th><th>IP</th><th>Thiết bị</th></tr></thead>
              <tbody>
                ${(act.loginLogs || []).map((l) => `
                  <tr>
                    <td>${LMS.fmtDate(l.createdAt)}</td>
                    <td><strong>@${escHtml(l.username)}</strong></td>
                    <td><span class="lms-badge ${l.eventType === "failed_login" ? "red" : l.eventType === "login" ? "green" : "gray"}">${escHtml(l.eventType)}</span></td>
                    <td><code>${escHtml(l.ipAddress)}</code></td>
                    <td><small>${escHtml((l.userAgent || "").slice(0, 65))}</small></td>
                  </tr>`).join("") || '<tr><td colspan="5" class="lms-empty">Chưa có nhật ký đăng nhập.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
        <div class="lms-card">
          <div class="lms-card-head"><h3>📋 Nhật ký Thao tác Quản trị &amp; Hệ thống</h3></div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Thời gian</th><th>Người thực hiện</th><th>Hành động</th><th>Đối tượng</th><th>Chi tiết</th></tr></thead>
              <tbody>
                ${(act.activityLogs || []).map((l) => `
                  <tr>
                    <td>${LMS.fmtDate(l.createdAt)}</td>
                    <td><strong>@${escHtml(l.username)}</strong></td>
                    <td><code>${escHtml(l.action)}</code></td>
                    <td>${escHtml(l.targetType)} ${escHtml(l.targetId)}</td>
                    <td>${escHtml(l.detail)}</td>
                  </tr>`).join("") || '<tr><td colspan="5" class="lms-empty">Chưa có nhật ký hoạt động.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>`;
    }

    root.innerHTML = tabsHtml + bodyHtml;
    bindAdminEvents(root);
  }

  function bindAdminEvents(root) {
    root.querySelectorAll("[data-admtab]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        adminState.tab = btn.dataset.admtab;
        await fetchAdminTabData();
        renderAdminUI();
      });
    });

    const rangeSel = $("#admRangeSel", root);
    if (rangeSel) {
      rangeSel.addEventListener("change", async () => {
        adminState.range = rangeSel.value;
        await fetchAdminTabData();
        renderAdminUI();
      });
    }

    const refBtn = $("#admRefreshBtn", root);
    if (refBtn) {
      refBtn.addEventListener("click", async () => {
        await fetchAdminTabData();
        renderAdminUI();
        showToast("Đã cập nhật dữ liệu thống kê.");
      });
    }

    const createForm = $("#admCreateUserForm", root);
    if (createForm) {
      createForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(createForm);
        const res = await LMS.api("/api/admin/users/create", "POST", Object.fromEntries(fd.entries()));
        if (!res.ok) return showToast(res.error || "Không thể tạo tài khoản.");
        showToast(`Đã tạo tài khoản @${res.username} thành công!`);
        await fetchAdminTabData();
        renderAdminUI();
      });
    }

    const applyBtn = $("#admFilterApplyBtn", root);
    if (applyBtn) {
      applyBtn.addEventListener("click", async () => {
        adminState.search = $("#admUserSearch", root)?.value.trim() || "";
        adminState.roleFilter = $("#admRoleFilter", root)?.value || "";
        adminState.statusFilter = $("#admStatusFilter", root)?.value || "";
        await fetchAdminTabData();
        renderAdminUI();
      });
    }

    const goHomeBtn = $("#admGoHomeBtn", root);
    if (goHomeBtn) {
      goHomeBtn.addEventListener("click", () => {
        if (typeof window.switchView === "function") window.switchView("home");
      });
    }

    root.querySelectorAll(".adm-toggle-ch").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const db = await loadMockDb();
        const ch = (db.chapters || []).find((x) => String(x.id) === String(btn.dataset.chid));
        if (ch) {
          ch.status = ch.status === "published" ? "archived" : "published";
          saveMockDb(db);
          showToast(`Đã chuyển "${ch.title}" sang trạng thái ${ch.status}.`);
          await fetchAdminTabData();
          renderAdminUI();
        }
      });
    });

    root.querySelectorAll(".adm-role-sel").forEach((sel) => {
      sel.addEventListener("change", async () => {
        let res = await LMS.api("/api/admin/users/role", "POST", {
          targetUsername: sel.dataset.user,
          role: sel.value,
        });
        if (!res.ok && window.BNQLocalBackend?.updateUserRole) {
          res = window.BNQLocalBackend.updateUserRole({ targetUsername: sel.dataset.user, role: sel.value });
        }
        if (!res.ok) showToast(res.error || "Không thể đổi vai trò.");
        else showToast(`Đã đổi vai trò @${sel.dataset.user} thành ${sel.value}.`);
        await fetchAdminTabData();
        renderAdminUI();
      });
    });

    root.querySelectorAll(".adm-toggle-lock").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const u = btn.dataset.user;
        const next = btn.dataset.next;
        if (!confirm(`Xác nhận ${next === "locked" ? "KHÓA" : "MỞ KHÓA"} tài khoản @${u}?`)) return;
        const res = await LMS.api("/api/admin/users/status", "POST", { targetUsername: u, status: next });
        if (!res.ok) showToast(res.error || "Không thể cập nhật trạng thái.");
        else showToast(next === "locked" ? `Đã khóa tài khoản @${u} và thu hồi phiên đăng nhập.` : `Đã mở khóa tài khoản @${u}.`);
        await fetchAdminTabData();
        renderAdminUI();
      });
    });

    root.querySelectorAll(".adm-acc-act").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.act;
        if (!confirm(`Xác nhận ${act === "approve" ? "CHẤP NHẬN (cấp quyền Admin)" : "TỪ CHỐI"} yêu cầu #${btn.dataset.id}?`)) return;
        const res = await LMS.api("/api/admin/access-requests/review", "POST", {
          requestId: Number(btn.dataset.id), action: act,
        });
        if (!res.ok) return showToast(res.error || "Không thể xử lý yêu cầu.");
        showToast(act === "approve" ? `Đã cấp quyền Admin cho @${res.targetUsername}.` : `Đã từ chối yêu cầu của @${res.targetUsername}.`);
        await fetchAdminTabData();
        renderAdminUI();
      });
    });

    root.querySelectorAll(".adm-alert-act").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const res = await LMS.api("/api/admin/security/alerts/review", "POST", {
          alertId: Number(btn.dataset.id),
          status: btn.dataset.status,
        });
        if (!res.ok) showToast(res.error || "Không thể cập nhật cảnh báo.");
        else showToast("Đã cập nhật trạng thái cảnh báo bảo mật.");
        await fetchAdminTabData();
        renderAdminUI();
      });
    });
  }

  LMS.loadAdminApp = async function () {
    await fetchAdminTabData();
    renderAdminUI();
  };
})(window.BNQLms);
