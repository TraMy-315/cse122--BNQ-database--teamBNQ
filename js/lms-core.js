/* BNQ LMS Core — Unified Single-Domain Routing (/admin, /lecturer, /student),
   Active Usage Heartbeat, Notifications, and Shared Helpers */

window.BNQLms = window.BNQLms || {};

(function (LMS) {
  LMS.fmtDate = function (epochSec) {
    if (!epochSec) return "—";
    const d = new Date(Number(epochSec) * 1000);
    return d.toLocaleString("vi-VN", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  };

  LMS.toLocalInput = function (epochSec) {
    if (!epochSec) return "";
    const d = new Date(Number(epochSec) * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  LMS.fromLocalInput = function (str) {
    if (!str) return 0;
    const ms = Date.parse(str);
    return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0;
  };

  LMS.readFileBase64 = function (file) {
    return new Promise((resolve, reject) => {
      if (!file) return resolve({ fileName: "", fileType: "", fileBase64: "" });
      if (file.size > 5 * 1024 * 1024) {
        return reject(new Error("Tệp vượt quá giới hạn 5 MB."));
      }
      const reader = new FileReader();
      reader.onload = () => resolve({
        fileName: file.name,
        fileType: file.type || "application/octet-stream",
        fileBase64: String(reader.result || ""),
      });
      reader.onerror = () => reject(new Error("Không thể đọc tệp đã chọn."));
      reader.readAsDataURL(file);
    });
  };

  LMS.downloadAuthFile = async function (url, fallbackName) {
    try {
      const resp = await fetch(url, {
        headers: {
          "X-BNQ-User": STATE.username,
          ...(STATE.sessionToken ? { "X-BNQ-Session": STATE.sessionToken } : {}),
        },
      });
      if (!resp.ok) {
        let msg = "Không thể tải tệp.";
        try { const j = await resp.json(); if (j.error) msg = j.error; } catch {}
        showToast(msg);
        return;
      }
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = fallbackName || "tai_lieu";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
    } catch (err) {
      showToast(err.message || "Lỗi khi tải tệp.");
    }
  };

  // Safe API wrapper that never falls back to offline mock for LMS endpoints
  LMS.api = async function (url, method = "GET", body = null) {
    const opts = {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-BNQ-User": STATE.username || "guest",
        ...(STATE.sessionToken ? { "X-BNQ-Session": STATE.sessionToken } : {}),
      },
    };
    if (body && method !== "GET") {
      opts.body = JSON.stringify(body);
    }
    if (standaloneMode) return { ok: false, error: "Chức năng lớp học cần máy chủ BNQ." };
    const data = await requestJson(url, opts);
    if (data.error) showToast(data.error);
    return data;
  };

  // Active usage tracking: only count seconds when tab is visible AND user interacted recently
  let lastInteractionAt = Date.now();
  ["click", "keydown", "mousemove", "scroll", "touchstart"].forEach((ev) => {
    window.addEventListener(ev, () => { lastInteractionAt = Date.now(); }, { passive: true });
  });

  async function sendHeartbeat(isPageView = false) {
    if (!isAuthenticated() || standaloneMode) return;
    const activeRecently = (Date.now() - lastInteractionAt) < 90000;
    const isVisible = document.visibilityState === "visible";
    const activeSeconds = (isVisible && activeRecently) ? 30 : 0;
    if (!isPageView && activeSeconds === 0) return;
    try {
      await LMS.api("/api/telemetry/heartbeat", "POST", { activeSeconds, pageView: isPageView });
    } catch {}
  }

  setInterval(() => sendHeartbeat(false), 30000);

  // Notifications UI
  LMS.refreshNotifications = async function () {
    const navAuth = $("#navAuthArea");
    if (!navAuth || !isAuthenticated() || standaloneMode) return;
    let btn = $("#lmsNotifBtn");
    if (!btn) {
      btn = document.createElement("button");
      btn.id = "lmsNotifBtn";
      btn.type = "button";
      btn.className = "lms-notif-btn";
      btn.title = "Thông báo hệ thống";
      btn.innerHTML = '🔔 <span id="lmsNotifDot" class="lms-notif-dot hidden">0</span>';
      btn.addEventListener("click", LMS.openNotificationsModal);
      navAuth.prepend(btn);
    }
    try {
      const res = await LMS.api("/api/notifications");
      if (res.ok) {
        LMS._notifications = res.notifications || [];
        const dot = $("#lmsNotifDot");
        if (dot) {
          dot.textContent = String(res.unreadCount || 0);
          dot.classList.toggle("hidden", !res.unreadCount);
        }
      }
    } catch {}
  };

  LMS.openNotificationsModal = async function () {
    const items = LMS._notifications || [];
    const html = items.length
      ? items.map((n) => `
          <div class="lms-item-card">
            <div class="lms-item-top">
              <strong>${escHtml(n.title)}</strong>
              <span class="lms-badge ${n.category === "security" ? "red" : "blue"}">${LMS.fmtDate(n.createdAt)}</span>
            </div>
            <div>${escHtml(n.message)}</div>
          </div>`).join("")
      : '<div class="lms-empty">Chưa có thông báo mới nào.</div>';

    const titleEl = $("#viewSubmissionsTitle");
    const bodyEl = $("#viewSubmissionsBody");
    const modal = $("#viewSubmissionsModal");
    if (titleEl && bodyEl && modal) {
      titleEl.textContent = "🔔 Thông báo hệ thống";
      bodyEl.innerHTML = `<div class="lms-item-list">${html}</div>`;
      modal.classList.remove("hidden");
      await LMS.api("/api/notifications/read", "POST", {});
      LMS.refreshNotifications();
    }
  };

  // Single-Domain Clean Path Routing (/admin, /lecturer, /student, /)
  function pathForView(viewName) {
    if (viewName === "admin") return "/admin";
    if (viewName === "lecturer") return "/lecturer";
    if (viewName === "lms-student") return "/student";
    if (viewName === "arcade") return "/arcade";
    if (viewName === "home") return "/";
    return null;
  }

  const studentPages = {
    "dashboard": "dashboard", "lesson-library": "lectures", "er-diagram-editor": "er",
    "normalization-exercise": "lab", "sql-playground": "sql"
  };

  function viewForPathname(pathname) {
    const p = (pathname || "/").replace(/ỉ|%E1%BB%89/gi, "i").replace(/\/+$/, "") || "/";
    if (p === "/admin" || p.startsWith("/admin/")) return "admin";
    if (p === "/lecturer" || p.startsWith("/lecturer/")) return "lecturer";
    const page = p.match(/student-([a-z-]+)\.html$/);
    if (page && Object.hasOwn(studentPages, page[1])) return studentPages[page[1]];
    if (p === "/student" || p.startsWith("/student/")) return "lms-student";
    if (p === "/arcade" || p.startsWith("/arcade/")) return "arcade";
    return null;
  }

  // Wrap app.js's switchView cleanly
  const origSwitchView = window.switchView;
  window.switchView = function (viewName, opts = {}) {
    const role = STATE.user?.role || "guest";

    if (viewName === "lms-student") {
      if (!isAuthenticated()) {
        showToast("Vui lòng đăng nhập để truy cập Cổng học tập Sinh viên.");
        openAuthModal("login");
        return;
      }
      if (role !== "student") {
        showToast("Khu vực này dành riêng cho Sinh viên.");
        return;
      }
    }

    // Admin stays strictly inside dedicated Admin Workspace (/admin or profile)
    if (role === "admin" && !["admin", "profile"].includes(viewName)) {
      viewName = "admin";
    }

    origSwitchView(viewName);

    // Apply clean Admin-only UI mode whenever logged in as admin
    document.body.classList.toggle("lms-admin-mode", role === "admin");

    if (!opts.skipPush) {
      const targetPath = pathForView(STATE.currentView);
      if (targetPath && window.location.pathname !== targetPath) {
        try { window.history.pushState({ view: STATE.currentView }, "", targetPath); } catch {}
      }
    }

    sendHeartbeat(true);

    if (STATE.currentView === "admin" && LMS.loadAdminApp) {
      LMS.loadAdminApp();
    } else if (STATE.currentView === "lecturer" && LMS.loadLecturerApp) {
      LMS.loadLecturerApp();
    } else if (STATE.currentView === "lms-student" && LMS.loadStudentApp) {
      LMS.loadStudentApp();
    } else if (STATE.currentView === "arcade" && window.BNQArcade) {
      window.BNQArcade.mount();
    }
  };

  function authRouteFromPath(pathname, search) {
    const p = (pathname || "/").replace(/\/+$/, "").toLowerCase() || "/";
    const qs = new URLSearchParams(search || "");
    const qRole = (qs.get("role") || "").toLowerCase();
    if (p === "/register" || p === "/dang-ky") {
      return { mode: "register", role: qRole === "lecturer" ? "lecturer" : "student" };
    }
    if (p === "/register/student" || p === "/dang-ky/sinh-vien") {
      return { mode: "register", role: "student" };
    }
    if (p === "/register/lecturer" || p === "/dang-ky/giang-vien") {
      return { mode: "register", role: "lecturer" };
    }
    if (p === "/login" || p === "/dang-nhap") {
      return { mode: "login", role: null };
    }
    return null;
  }

  function openAuthWithUrl(mode, presetRole = null, skipPush = false) {
    if (typeof window.openAuthModal !== "function") return;
    window.openAuthModal(mode);
    const roleSel = $("#modalAuthRole");
    if (mode === "register" && presetRole && roleSel && ["student", "lecturer"].includes(presetRole)) {
      roleSel.value = presetRole;
    }
    if (!skipPush && !standaloneMode) {
      const targetUrl = mode === "register"
        ? (presetRole === "lecturer" ? "/register/lecturer" : presetRole === "student" ? "/register/student" : "/register")
        : "/login";
      if (window.location.pathname !== targetUrl) {
        try { window.history.pushState({ auth: mode, role: presetRole }, "", targetUrl); } catch {}
      }
    }
  }

  // Sync URL when opening/switching/closing Auth Modal
  const origOpenAuthModal = window.openAuthModal;
  if (typeof origOpenAuthModal === "function") {
    window.openAuthModal = function (mode = "login", presetRole = null) {
      origOpenAuthModal(mode);
      const roleSel = $("#modalAuthRole");
      if (mode === "register" && presetRole && roleSel && ["student", "lecturer"].includes(presetRole)) {
        roleSel.value = presetRole;
      }
      if (!standaloneMode) {
        const targetUrl = mode === "register"
          ? (presetRole === "lecturer" ? "/register/lecturer" : presetRole === "student" ? "/register/student" : "/register")
          : "/login";
        if (window.location.pathname !== targetUrl) {
          try { window.history.pushState({ auth: mode, role: presetRole }, "", targetUrl); } catch {}
        }
      }
    };
  }

  function restoreUrlAfterAuthClose() {
    if (standaloneMode) return;
    if (authRouteFromPath(window.location.pathname, window.location.search)) {
      const back = pathForView(STATE.currentView) || "/";
      try { window.history.replaceState({ view: STATE.currentView }, "", back); } catch {}
    }
  }

  window.addEventListener("load", () => {
    $("#closeAuthModal")?.addEventListener("click", restoreUrlAfterAuthClose);
    $("#modalTabLogin")?.addEventListener("click", () => {
      if (!standaloneMode) try { window.history.replaceState({ auth: "login" }, "", "/login"); } catch {}
    });
    $("#modalTabRegister")?.addEventListener("click", () => {
      if (!standaloneMode) try { window.history.replaceState({ auth: "register" }, "", "/register"); } catch {}
    });
    $("#modalAuthRole")?.addEventListener("change", (e) => {
      if (!standaloneMode && window.location.pathname.startsWith("/register")) {
        const r = e.target.value === "lecturer" ? "/register/lecturer" : "/register/student";
        try { window.history.replaceState({ auth: "register", role: e.target.value }, "", r); } catch {}
      }
    });
  });

  window.addEventListener("popstate", () => {
    const authRt = authRouteFromPath(window.location.pathname, window.location.search);
    if (authRt && !isAuthenticated()) {
      openAuthWithUrl(authRt.mode, authRt.role, true);
      return;
    }
    const v = viewForPathname(window.location.pathname);
    if (v && !isAuthenticated() && ["admin", "lecturer", "lms-student", "profile", "dashboard"].includes(v)) {
      window.switchView("home", { skipPush: true });
      try { window.history.replaceState({ view: "home" }, "", "/"); } catch {}
      return;
    }
    if (v) window.switchView(v, { skipPush: true });
    else if (window.location.pathname === "/") window.switchView("home", { skipPush: true });
  });

  // Section 19: Dedicated /admin Access Request Gate (for logged-in non-admin users)
  LMS.renderAdminGate = async function () {
    const root = $("#lmsAdminGateRoot");
    if (!root) return;
    root.innerHTML = '<div class="lms-empty"><i class="bi bi-hourglass-split me-1"></i> Đang kiểm tra quyền truy cập /admin...</div>';
    const res = await LMS.api("/api/admin/access-requests/me");
    if (!res.ok) {
      root.innerHTML = `<div class="lms-card"><div class="lms-empty">${escHtml(res.error || "Không thể kiểm tra quyền.")}</div></div>`;
      return;
    }
    if (res.isAdmin) {
      window.switchView("admin", { skipPush: false });
      return;
    }
    const status = res.status || "none";
    const reqObj = res.request;
    const statusMap = {
      none: { cls: "gray", text: "Chưa gửi yêu cầu" },
      pending: { cls: "amber", text: "Đang chờ Admin phê duyệt" },
      approved: { cls: "green", text: "Đã chấp nhận (hãy tải lại trang)" },
      rejected: { cls: "red", text: "Đã từ chối" },
    };
    const stInfo = statusMap[status] || statusMap.none;

    root.innerHTML = `
      <div class="lms-card" style="max-width:680px;margin:24px auto;">
        <div class="lms-card-head">
          <h3><i class="bi bi-shield-lock-fill me-2"></i>Yêu cầu quyền truy cập trang quản trị (/admin)</h3>
          <span class="lms-badge ${stInfo.cls}">${stInfo.text}</span>
        </div>
        <p style="margin-top:0;color:#5C3A21;">
          Tài khoản hiện tại <strong>@${escHtml(STATE.user?.username || "")}</strong> (${escHtml(STATE.user?.role || "")}) chưa có quyền Quản trị viên (Admin).
          Hệ thống không tự động cấp quyền Admin — bạn cần gửi yêu cầu để Quản trị viên xem xét và phê duyệt.
        </p>
        ${reqObj ? `
          <div class="lms-formula-box" style="margin-bottom:14px;">
            <div><strong>Yêu cầu gần nhất:</strong> gửi lúc ${LMS.fmtDate(reqObj.createdAt)}</div>
            ${reqObj.reason ? `<div><strong>Lý do:</strong> ${escHtml(reqObj.reason)}</div>` : ""}
            ${reqObj.reviewedAt ? `<div><strong>Xử lý lúc:</strong> ${LMS.fmtDate(reqObj.reviewedAt)} bởi @${escHtml(reqObj.reviewedBy)}</div>` : ""}
          </div>` : ""}
        ${status === "pending" ? `
          <div class="lms-empty">
            <i class="bi bi-clock-history me-1"></i> Yêu cầu của bạn đang chờ Quản trị viên phê duyệt. Không thể gửi trùng lặp khi yêu cầu trước đang chờ xử lý.
          </div>` : `
          <form id="adminAccessReqForm" class="lms-form-grid" style="grid-template-columns:1fr;">
            <div class="lms-field">
              <label>Lý do xin cấp quyền quản trị (tùy chọn)</label>
              <textarea name="reason" rows="3" placeholder="VD: Được phân công quản trị tài khoản và lớp học khoa CNTT..."></textarea>
            </div>
            <div class="lms-actions">
              <button type="submit" class="btn-solid-brown"><i class="bi bi-send-check me-1"></i> Gửi yêu cầu truy cập</button>
              <button type="button" class="btn-outline-brown" id="adminGateBackHome"><i class="bi bi-house-door me-1"></i> Quay về trang chủ</button>
            </div>
          </form>`}
      </div>`;

    $("#adminGateBackHome", root)?.addEventListener("click", () => window.switchView("home"));
    $("#adminAccessReqForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const r = await LMS.api("/api/admin/access-requests/create", "POST", { reason: fd.get("reason") || "" });
      if (!r.ok) return showToast(r.error || "Không thể gửi yêu cầu.");
      showToast("Đã gửi yêu cầu cấp quyền /admin tới Quản trị viên!");
      LMS.renderAdminGate();
    });
  };

  // Route initial URL after app.js bootstrap completes
  function applyInitialRoute(route) {
    const authRt = authRouteFromPath(window.location.pathname, window.location.search);
    const slug = location.hash.slice(1);
    const desired = viewForPathname(route) || (Object.hasOwn(studentPages, slug) ? studentPages[slug] : null);
    if (Object.values(studentPages).includes(desired)) {
      window.switchView(desired, { skipPush: true });
      return;
    }
    const role = STATE.user?.role || "guest";
    if (authRt) {
      if (isAuthenticated()) {
        if (role === "admin") window.switchView("admin", { skipPush: false });
        else if (role === "lecturer") window.switchView("lecturer", { skipPush: false });
        else window.switchView("lms-student", { skipPush: false });
      } else {
        openAuthWithUrl(authRt.mode, authRt.role, true);
      }
      return;
    }
    if (desired === "admin") {
      if (role === "admin") {
        window.switchView("admin", { skipPush: true });
      } else if (!isAuthenticated()) {
        sessionStorage.setItem("bnq_pending_admin_route", "1");
        showToast("Vui lòng đăng nhập để kiểm tra quyền truy cập /admin.");
        openAuthModal("login");
      } else {
        $$(".view").forEach((v) => v.classList.remove("active"));
        $("#view-admin-gate")?.classList.add("active");
        STATE.currentView = "admin-gate";
        LMS.renderAdminGate();
      }
    } else if (desired === "lecturer") {
      if (role === "lecturer") {
        window.switchView("lecturer", { skipPush: true });
      } else {
        showToast("Khu vực /lecturer chỉ dành cho tài khoản Giảng viên.");
        if (!isAuthenticated()) openAuthModal("login");
        else if (role === "admin") window.switchView("admin", { skipPush: false });
      }
    } else if (desired === "lms-student") {
      if (role === "student") {
        window.switchView("lms-student", { skipPush: true });
      } else if (!isAuthenticated()) {
        showToast("Vui lòng đăng nhập để truy cập khu vực Sinh viên (/student).");
        openAuthModal("login");
      } else if (role === "admin") {
        window.switchView("admin", { skipPush: false });
      } else if (role === "lecturer") {
        window.switchView("lecturer", { skipPush: false });
      }
    } else if (desired === "arcade") {
      if (role === "admin") window.switchView("admin", { skipPush: false });
      else window.switchView("arcade", { skipPush: true });
    } else if (role === "admin") {
      window.switchView("admin", { skipPush: false });
    } else if (role === "lecturer") {
      window.switchView("lecturer", { skipPush: false });
    } else if (role === "student") {
      window.switchView("dashboard", { skipPush: true });
    }
  }

  const origLoadBootstrap = window.loadBootstrap;
  if (typeof origLoadBootstrap === "function") {
    window.loadBootstrap = async function (...args) {
      const res = await origLoadBootstrap.apply(this, args);
      if (!res) return false;
      LMS.refreshNotifications();
      const role = STATE.user?.role || "guest";
      if (sessionStorage.getItem("bnq_pending_admin_route") === "1" && isAuthenticated()) {
        sessionStorage.removeItem("bnq_pending_admin_route");
        if (role === "admin") {
          window.switchView("admin");
        } else {
          $$(".view").forEach((v) => v.classList.remove("active"));
          $("#view-admin-gate")?.classList.add("active");
          STATE.currentView = "admin-gate";
          try { window.history.replaceState({ view: "admin-gate" }, "", "/admin"); } catch {}
          LMS.renderAdminGate();
        }
        return res;
      }
      if (args[0]?.initial) return res;
      if (role === "admin" && !["admin", "profile"].includes(STATE.currentView)) {
        window.switchView("admin");
      } else if (role === "lecturer" && STATE.currentView === "home") {
        window.switchView("lecturer");
      } else if (role !== "admin") {
        document.body.classList.remove("lms-admin-mode");
      }
      return res;
    };
  }

  LMS.applyInitialRoute = applyInitialRoute;
})(window.BNQLms);
