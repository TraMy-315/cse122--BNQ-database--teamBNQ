/* BNQ Database Learning Platform - Frontend Application */

const MIN_LESSON_STUDY_MS = 7 * 60 * 1000;

const STATE = {
  username: localStorage.getItem("bnq_user") || "guest",
  sessionToken: localStorage.getItem("bnq_session") || "",
  user: null,
  chapters: [],
  presetRoadmaps: [],
  customRoadmaps: [],
  presetStates: {},
  customLectures: [],
  sqlChallenges: [],
  labExercises: [],
  groupAssignments: [],
  labSubmissions: [],
  schemas: {},
  progress: [],
  currentView: "home",
  readToEnd: new Set(),
  activeChapterId: "ch1",
  activeCustomLectureId: null,
  activeSqlChallengeId: "sql-1",
  activeSqlDb: "QLHangHoa",
  activeSqlTabId: "sql-tab-1",
  sqlTabCounter: 1,
  sqlTabs: [{ id: "sql-tab-1", label: "SQL1", sql: "", challengeId: "sql-1", db: "QLHangHoa" }],
  chatGroups: [],
  activeChatGroupId: "grp-onthi",
  chatPollTimer: null,
  erModel: loadErModel(),
};

let activeLabSubmissionId = "";
let activePdfObjectUrl = "";
let activeLessonStudy = null;
let lessonStudyIntervalId = null;
let standaloneMode = location.protocol === "file:" || location.hostname.endsWith(".github.io");
let standaloneNoticeShown = false;

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function isAuthenticated() {
  if (!STATE.user) return false;
  return standaloneMode ? STATE.username !== "guest" : Boolean(STATE.sessionToken);
}

function canManageLectures() {
  return STATE.user?.role === "lecturer";
}

function getRememberAccountPreference() {
  return localStorage.getItem("bnq_remember_account") !== "false";
}

function updateRememberedAccount(username, remember) {
  localStorage.setItem("bnq_remember_account", String(remember));
  if (remember && username) {
    localStorage.setItem("bnq_remembered_user", username);
  } else {
    localStorage.removeItem("bnq_remembered_user");
  }
}

function escHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function mdInline(str) {
  return escHtml(str)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function showToast(msg) {
  const box = $("#toastContainer");
  if (!box) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function activateStandaloneMode() {
  standaloneMode = true;
  if (!standaloneNoticeShown) {
    standaloneNoticeShown = true;
    showToast("Đang chạy ngoại tuyến. Dữ liệu được lưu trên trình duyệt này.");
  }
}

function chapterPdfUrl(fileName) {
  return standaloneMode
    ? `CSDL/${encodeURIComponent(fileName)}`
    : `/pdfs/${encodeURIComponent(fileName)}`;
}

function openPdfViewer(title, url, fileName = "tai_lieu.pdf") {
  if (activePdfObjectUrl) URL.revokeObjectURL(activePdfObjectUrl);
  activePdfObjectUrl = url.startsWith("blob:") ? url : "";
  $("#pdfModalTitle").textContent = title;
  $("#pdfModalFrame").src = url;
  $("#downloadPdfBtn").href = standaloneMode || url.startsWith("data:") || url.startsWith("blob:")
    ? url
    : `${url}${url.includes("?") ? "&" : "?"}download=1`;
  $("#downloadPdfBtn").setAttribute("download", fileName);
  $("#openPdfNewTabBtn").href = url;
  $("#pdfViewerModal").classList.remove("hidden");
}

async function openLectureSourceFile(url, fileName, title, download = false) {
  if (!canManageLectures()) {
    showToast("Chỉ giảng viên và quản trị viên được xem hoặc tải tệp bài giảng gốc.");
    return;
  }
  if (!url) {
    showToast("Không tìm thấy tệp bài giảng.");
    return;
  }

  try {
    let fileUrl = url;
    if (!standaloneMode && !url.startsWith("data:")) {
      const response = await fetch(url, {
        headers: STATE.sessionToken ? { "X-BNQ-Session": STATE.sessionToken } : {},
      });
      if (!response.ok) {
        throw new Error(response.status === 401 || response.status === 403
          ? "Tài khoản không có quyền truy cập tệp bài giảng gốc."
          : "Không thể tải tệp bài giảng.");
      }
      fileUrl = URL.createObjectURL(await response.blob());
    }

    if (download) {
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (fileUrl.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } else {
      openPdfViewer(title, fileUrl, fileName);
    }
  } catch (error) {
    showToast(`Không thể mở tệp bài giảng: ${error.message}`);
  }
}

function isDone(type, id) {
  return STATE.progress.some((p) => p.item_type === type && p.item_id === id);
}

function lessonReadKey(type, id) {
  return `${STATE.username}:${type}:${id}`;
}

function hasReadLesson(type, id) {
  return STATE.readToEnd.has(lessonReadKey(type, id));
}

function lessonStudyStorageKey() {
  return `bnq_lesson_study:${STATE.username}`;
}

function getSavedLessonStudyMs(type, id) {
  try {
    const stored = JSON.parse(localStorage.getItem(lessonStudyStorageKey()) || "{}");
    const elapsed = Number(stored[`${type}:${id}`]);
    return Number.isFinite(elapsed) && elapsed > 0 ? elapsed : 0;
  } catch {
    return 0;
  }
}

function saveLessonStudyMs(study, elapsedMs) {
  try {
    const storageKey = lessonStudyStorageKey();
    const stored = JSON.parse(localStorage.getItem(storageKey) || "{}");
    stored[`${study.type}:${study.id}`] = Math.floor(elapsedMs);
    localStorage.setItem(storageKey, JSON.stringify(stored));
  } catch (error) {
    console.error("Could not save lesson study time.", error);
  }
}

function lessonStudyIsVisible(type) {
  if (STATE.currentView !== "lectures" || document.visibilityState !== "visible") return false;
  const activePanel = type === "chapter" ? $("#panelBnqLectures") : $("#panelMyLectures");
  return activePanel && !activePanel.classList.contains("hidden");
}

function getLessonStudyElapsedMs(type, id) {
  const key = lessonReadKey(type, id);
  if (activeLessonStudy?.key === key) {
    return activeLessonStudy.elapsedMs
      + (activeLessonStudy.startedAt ? Date.now() - activeLessonStudy.startedAt : 0);
  }
  return getSavedLessonStudyMs(type, id);
}

function hasMetMinimumStudyTime(type, id) {
  return getLessonStudyElapsedMs(type, id) >= MIN_LESSON_STUDY_MS;
}

function formatStudyDuration(milliseconds) {
  const totalSeconds = Math.ceil(Math.max(0, milliseconds) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  return `${String(minutes).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
}

function updateLessonReadGate(reader, button, type, id, availableText, completed) {
  const status = reader.querySelector("[data-lesson-read-status]");
  if (completed) {
    button.disabled = false;
    if (status) status.textContent = "Bài học này đã được hoàn thành.";
    return;
  }

  const elapsedMs = getLessonStudyElapsedMs(type, id);
  const remainingMs = Math.max(0, MIN_LESSON_STUDY_MS - elapsedMs);
  const timeComplete = remainingMs === 0;
  const readToEnd = hasReadLesson(type, id);
  button.disabled = !(timeComplete && readToEnd);

  if (timeComplete && readToEnd) {
    button.textContent = availableText;
    if (status) status.textContent = `✅ Đã học đủ 7 phút (${formatStudyDuration(elapsedMs)}) và đọc đến cuối bài. Bạn có thể nhận XP.`;
  } else if (!timeComplete) {
    button.textContent = `🔒 Cần học đủ 7 phút · còn ${formatStudyDuration(remainingMs)}`;
    if (status) {
      status.textContent = `Thời gian học: ${formatStudyDuration(elapsedMs)} / 07:00 · còn ${formatStudyDuration(remainingMs)}. Giữ bài học đang mở để tiếp tục tính giờ.`
        + (readToEnd ? " Đã đọc đến cuối bài." : " Đồng thời cần đọc đến cuối bài.");
    }
  } else {
    button.textContent = "🔒 Cuộn đến cuối bài để nhận XP";
    if (status) status.textContent = "✅ Đã học đủ 7 phút. Hãy đọc đến cuối bài để mở khóa XP.";
  }
}

function syncActiveLessonStudy() {
  if (!activeLessonStudy) return;
  const now = Date.now();
  if (lessonStudyIsVisible(activeLessonStudy.type)) {
    if (!activeLessonStudy.startedAt) activeLessonStudy.startedAt = now;
  } else if (activeLessonStudy.startedAt) {
    activeLessonStudy.elapsedMs += now - activeLessonStudy.startedAt;
    activeLessonStudy.startedAt = 0;
    saveLessonStudyMs(activeLessonStudy, activeLessonStudy.elapsedMs);
  }

  const elapsedMs = getLessonStudyElapsedMs(activeLessonStudy.type, activeLessonStudy.id);
  if (elapsedMs - activeLessonStudy.lastSavedMs >= 5000) {
    saveLessonStudyMs(activeLessonStudy, elapsedMs);
    activeLessonStudy.lastSavedMs = elapsedMs;
  }
  if (activeLessonStudy.completed) {
    const remainingMs = Math.max(0, MIN_LESSON_STUDY_MS - elapsedMs);
    const status = activeLessonStudy.reader.querySelector("[data-lesson-read-status]");
    if (status) {
      status.textContent = remainingMs
        ? `Bài đã hoàn thành. Thời gian học cho bài kiểm tra: ${formatStudyDuration(elapsedMs)} / 07:00 · còn ${formatStudyDuration(remainingMs)}.`
        : "Bài đã hoàn thành và đủ thời gian học. Đọc đến cuối bài để nhận XP từ bài kiểm tra.";
    }
  } else {
    updateLessonReadGate(
      activeLessonStudy.reader,
      activeLessonStudy.button,
      activeLessonStudy.type,
      activeLessonStudy.id,
      activeLessonStudy.availableText,
      false,
    );
  }
}

function pauseActiveLessonStudyTimer() {
  if (!activeLessonStudy) return;
  if (activeLessonStudy.startedAt) {
    activeLessonStudy.elapsedMs += Date.now() - activeLessonStudy.startedAt;
    activeLessonStudy.startedAt = 0;
  }
  saveLessonStudyMs(activeLessonStudy, activeLessonStudy.elapsedMs);
  activeLessonStudy = null;
  if (lessonStudyIntervalId) {
    clearInterval(lessonStudyIntervalId);
    lessonStudyIntervalId = null;
  }
}

function watchLessonReadEnd(reader, button, type, id, availableText, completed) {
  if (reader._lessonReadObserver) reader._lessonReadObserver.disconnect();
  if (reader._lessonReadFallback) {
    window.removeEventListener("scroll", reader._lessonReadFallback);
    window.removeEventListener("resize", reader._lessonReadFallback);
  }
  reader._lessonReadObserver = null;
  reader._lessonReadFallback = null;

  const key = lessonReadKey(type, id);
  const completedQuizPending = completed && type === "chapter" && !isDone("quiz", id);
  if (completed && !completedQuizPending) {
    if (activeLessonStudy?.key === key) pauseActiveLessonStudyTimer();
    updateLessonReadGate(reader, button, type, id, availableText, true);
    return;
  }

  updateLessonReadGate(reader, button, type, id, availableText, completed);
  if (lessonStudyIsVisible(type)) {
    if (activeLessonStudy?.key !== key) {
      pauseActiveLessonStudyTimer();
      activeLessonStudy = {
        key,
        type,
        id,
        elapsedMs: getSavedLessonStudyMs(type, id),
        lastSavedMs: getSavedLessonStudyMs(type, id),
        startedAt: 0,
        reader,
        button,
        availableText,
        completed,
      };
    } else {
      Object.assign(activeLessonStudy, { reader, button, availableText, completed });
    }
    syncActiveLessonStudy();
    if (!lessonStudyIntervalId) lessonStudyIntervalId = setInterval(syncActiveLessonStudy, 1000);
  } else if (activeLessonStudy?.key === key) {
    pauseActiveLessonStudyTimer();
  }

  const markReadToEnd = () => {
    STATE.readToEnd.add(key);
    if (reader._lessonReadObserver) {
      reader._lessonReadObserver.disconnect();
      reader._lessonReadObserver = null;
    }
    if (reader._lessonReadFallback) {
      window.removeEventListener("scroll", reader._lessonReadFallback);
      window.removeEventListener("resize", reader._lessonReadFallback);
      reader._lessonReadFallback = null;
    }
    if (activeLessonStudy?.key === key) syncActiveLessonStudy();
    else updateLessonReadGate(reader, button, type, id, availableText, completed);
  };
  if (hasReadLesson(type, id)) return;

  const marker = reader.querySelector(".lesson-read-end");
  if (!marker) return;
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) markReadToEnd();
    }, { threshold: 0 });
    reader._lessonReadObserver = observer;
    observer.observe(marker);
  } else {
    const checkEndVisible = () => {
      const bounds = marker.getBoundingClientRect();
      if (bounds.top <= window.innerHeight && bounds.bottom >= 0) markReadToEnd();
    };
    reader._lessonReadFallback = checkEndVisible;
    window.addEventListener("scroll", checkEndVisible, { passive: true });
    window.addEventListener("resize", checkEndVisible);
    checkEndVisible();
  }
}

/* ==================== BOOTSTRAP & NAVIGATION ==================== */
async function loadBootstrap({ initial = false } = {}) {
  const wasAuthenticated = isAuthenticated() && STATE.user?.username === STATE.username;
  const status = $("#bootstrapStatus");
  status.hidden = false;
  status.textContent = "Đang tải học liệu…";
  const data = await api("/api/bootstrap");
  if (!validBootstrap(data)) {
    status.textContent = data.error || "Dữ liệu học liệu không hợp lệ.";
    const retry = document.createElement("button");
    retry.textContent = "Thử lại";
    retry.onclick = () => location.reload();
    status.append(" ", retry);
    return false;
  }
  status.hidden = true;
  $("#sqlMode").textContent = standaloneMode
    ? "Mô phỏng SELECT trên dữ liệu mẫu. Chỉ hỗ trợ một phần cú pháp SQL."
    : "Truy vấn trên dữ liệu mẫu của máy chủ.";
  if (activeLessonStudy && data.user?.username !== STATE.username) pauseActiveLessonStudyTimer();
  if (STATE.sessionToken && data.user.username === "guest") {
    STATE.sessionToken = "";
    localStorage.removeItem("bnq_session");
  }
  STATE.user = data.user;
  STATE.username = data.user.username;
  localStorage.setItem("bnq_user", STATE.username);
  STATE.chapters = data.chapters || [];
  STATE.presetRoadmaps = data.presetRoadmaps || [];
  STATE.customRoadmaps = data.customRoadmaps || [];
  STATE.presetStates = data.presetStates || {};
  STATE.customLectures = data.customLectures || [];
  STATE.sqlChallenges = data.sqlChallenges || [];
  STATE.labExercises = data.labExercises || [];
  STATE.groupAssignments = data.groupAssignments || [];
  STATE.labSubmissions = data.labSubmissions || [];
  STATE.schemas = data.schemas || {};
  STATE.progress = data.progress || [];
  if (!STATE.activeCustomLectureId && STATE.customLectures.length) {
    STATE.activeCustomLectureId = STATE.customLectures[0].id;
  }
  renderAll();
  if (!initial && !wasAuthenticated && isAuthenticated()) switchView("dashboard");
  return true;
}

function switchView(viewName) {
  const role = STATE.user?.role || "guest";
  if (viewName === "dashboard") {
    viewName = role === "lecturer" ? "lecturer" : role === "admin" ? "admin" : role === "student" ? "dashboard" : "home";
  }
  if (["dashboard", "roadmap", "summary", "chat", "lecturer", "admin", "profile"].includes(viewName) && !isAuthenticated()) {
    showToast("Vui lòng đăng nhập để sử dụng chức năng này.");
    openAuthModal("login");
    return;
  }
  if (viewName === "lecturer" && role !== "lecturer") {
    showToast("Không gian này chỉ dành cho giảng viên.");
    return;
  }
  if (viewName === "admin" && (role !== "admin" || standaloneMode)) {
    showToast("Bạn không có quyền truy cập khu vực quản trị.");
    return;
  }
  if (role === "admin" && !["admin", "profile"].includes(viewName)) {
    viewName = "admin";
  }
  pauseActiveLessonStudyTimer();
  STATE.currentView = viewName;
  $$(".view").forEach((v) => v.classList.remove("active"));
  const target = $(`#view-${viewName}`);
  if (target) target.classList.add("active");
  $("#toggleGlobalMenu").classList.toggle("hidden", viewName === "dashboard");
  if (viewName !== "dashboard") {
    $("#studentSidebarNav").classList.add("hidden");
    $("#toggleStudentMenu").setAttribute("aria-expanded", "false");
    $("#toggleStudentMenu").setAttribute("aria-label", "Mở thanh chức năng");
  }

  $$(".nav-link").forEach((btn) => btn.classList.toggle("active", btn.dataset.nav === viewName));
  $$(".student-sidebar-link").forEach((btn) => btn.classList.toggle("active", btn.dataset.nav === viewName));
  window.scrollTo({ top: 0, behavior: "smooth" });

  if (STATE.chatPollTimer) {
    clearInterval(STATE.chatPollTimer);
    STATE.chatPollTimer = null;
  }

  if (viewName === "lectures") {
    if ($("#panelMyLectures").classList.contains("hidden")) renderLectures();
    else renderMyLectures();
  } else if (viewName === "chat") {
    loadChatGroups(true);
    STATE.chatPollTimer = setInterval(() => loadChatMessages(STATE.activeChatGroupId, false), 3000);
  } else if (viewName === "rank") {
    loadLeaderboard();
  } else if (viewName === "summary") {
    renderSummary();
  } else if (viewName === "sql") {
    renderSqlWorkbench();
  } else if (viewName === "lecturer") {
    loadLecturerDashboard();
  } else if (viewName === "admin") {
    loadAdminUsers();
  } else if (viewName === "profile") {
    renderProfile();
  } else if (viewName === "er") {
    requestAnimationFrame(drawErConnections);
  }
}

function renderAll() {
  renderRoleNavigation();
  renderNavAuth();
  renderProfile();
  renderHomeAuthCard();
  renderHeroStats();
  renderStudentDashboard();
  renderLectures();
  renderMyLectures();
  renderRoadmaps();
  renderLabs();
  renderSqlWorkbench();
  renderErModel();
  renderSummary();
}

function loadErModel() {
  const saved = localStorage.getItem("bnq_er_model");
  if (saved) {
    try {
      const model = JSON.parse(saved);
      if (Array.isArray(model.entities) && Array.isArray(model.relations)
          && model.entities.every(item => item?.name && Array.isArray(item.attributes) && item.attributes.every(attr => attr?.name))
          && model.relations.every(item => item?.entityA && item.entityB)) return model;
    } catch (error) {
      localStorage.removeItem("bnq_er_model");
    }
  }
  return {
    entities: [
      { id: "entity-student", name: "SINHVIEN", attributes: [{ name: "MaSV", isKey: true }, { name: "HoTen", isKey: false }, { name: "NgaySinh", isKey: false }] },
      { id: "entity-class", name: "LOP", attributes: [{ name: "MaLop", isKey: true }, { name: "TenLop", isKey: false }] },
    ],
    relations: [{ id: "relation-belongs", name: "thuoc ve", entityA: "entity-class", entityB: "entity-student", cardinality: "1:N" }],
  };
}

function startErEdit(form, id) {
  form.dataset.editId = id;
  const submit = form.querySelector("[type=submit]");
  submit.textContent = "Lưu thay đổi";
  form.querySelector("[type=reset]").hidden = false;
  form.querySelector("input").focus();
}

function saveErModel() {
  $("#erSqlExport").classList.add("hidden");
  $$(".er-form[data-edit-id]").forEach(form => form.reset());
  localStorage.setItem("bnq_er_model", JSON.stringify(STATE.erModel));
  $("#erModelStatus").textContent = "Đã lưu tự động trên trình duyệt này.";
}

function renderErModel() {
  const canvas = $("#erModelCanvas");
  if (!canvas) return;
  const { entities, relations } = STATE.erModel;
  const projectEntities = $("#erEntityList");
  projectEntities.innerHTML = entities.length
    ? entities.map((entity) => `<button class="er-project-entity" type="button" data-focus-entity="${escHtml(entity.id)}">▦ ${escHtml(entity.name)}</button>`).join("")
    : '<span class="er-project-empty">Chưa có thực thể</span>';
  const entityCards = entities.map((entity) => `
    <article class="er-entity-card" data-er-node="${escHtml(entity.id)}">
      <header><strong>${escHtml(entity.name)}</strong><button class="btn-outline-brown btn-sm" data-edit-entity="${escHtml(entity.id)}">Sửa</button><button class="er-delete-btn" data-remove-entity="${escHtml(entity.id)}" aria-label="Xóa ${escHtml(entity.name)}">×</button></header>
      <ul>${entity.attributes.map((attr) => `<li class="${attr.isKey ? "er-primary-key" : ""}">${attr.isKey ? "🔑 " : ""}${escHtml(attr.name)}${attr.isKey ? " (PK)" : ""}</li>`).join("")}</ul>
    </article>`).join("");
  const relationList = relations.length
    ? `<div class="er-relations-list"><h4>Liên kết</h4>${relations.map((relation) => {
      const entityA = entities.find((entity) => entity.id === relation.entityA);
      const entityB = entities.find((entity) => entity.id === relation.entityB);
      if (!entityA || !entityB) return "";
      return `<div class="er-relation-item"><span>${escHtml(entityA.name)} <b>${escHtml(relation.name)} · ${escHtml(relation.cardinality)}</b> ${escHtml(entityB.name)}</span><button class="btn-outline-brown btn-sm" data-edit-relation="${escHtml(relation.id)}">Sửa</button><button class="er-delete-btn" data-remove-relation="${escHtml(relation.id)}" aria-label="Xóa liên kết">×</button></div>`;
    }).join("")}</div>`
    : "";
  canvas.innerHTML = entities.length
    ? `<div class="er-diagram-stage">
         <svg class="er-connection-layer" aria-hidden="true"></svg>
         <div class="er-entity-grid">${entityCards}</div>
       </div>${relationList}`
    : '<div class="er-empty-state">Chưa có thực thể. Hãy thêm thực thể đầu tiên ở bảng công cụ.</div>';
  if (entities.length) requestAnimationFrame(drawErConnections);

  const options = entities.map((entity) => `<option value="${escHtml(entity.id)}">${escHtml(entity.name)}</option>`).join("");
  $("#erEntityA").innerHTML = options || '<option value="">Thêm ít nhất hai thực thể</option>';
  $("#erEntityB").innerHTML = options || '<option value="">Thêm ít nhất hai thực thể</option>';
  if (entities.length > 1) $("#erEntityB").value = entities[1].id;
  $("#erRelationForm button[type=submit]").disabled = entities.length < 2;
  $$("[data-focus-entity]", projectEntities).forEach((button) => {
    button.onclick = () => {
      const node = $(`[data-er-node="${CSS.escape(button.dataset.focusEntity)}"]`, canvas);
      node?.scrollIntoView({ behavior: "smooth", block: "center" });
    };
  });
  $$("[data-edit-entity]", canvas).forEach(button => {
    button.onclick = () => {
      const entity = entities.find(item => item.id === button.dataset.editEntity);
      $("#erEntityName").value = entity.name;
      $("#erEntityAttributes").value = entity.attributes.map(attr => attr.name + (attr.isKey ? "*" : "")).join(", ");
      startErEdit($("#erEntityForm"), entity.id);
    };
  });
  $$("[data-edit-relation]", canvas).forEach(button => {
    button.onclick = () => {
      const relation = relations.find(item => item.id === button.dataset.editRelation);
      $("#erRelationName").value = relation.name;
      $("#erEntityA").value = relation.entityA;
      $("#erEntityB").value = relation.entityB;
      $("#erCardinality").value = relation.cardinality;
      startErEdit($("#erRelationForm"), relation.id);
    };
  });
  $$("[data-remove-entity]", canvas).forEach((button) => {
    button.onclick = () => {
      if (!confirm("Xóa thực thể và các liên kết của nó?")) return;
      const id = button.dataset.removeEntity;
      STATE.erModel.entities = entities.filter((entity) => entity.id !== id);
      STATE.erModel.relations = relations.filter((relation) => relation.entityA !== id && relation.entityB !== id);
      saveErModel();
      renderErModel();
    };
  });
  $$("[data-remove-relation]", canvas).forEach((button) => {
    button.onclick = () => {
      if (!confirm("Xóa liên kết này?")) return;
      STATE.erModel.relations = relations.filter((relation) => relation.id !== button.dataset.removeRelation);
      saveErModel();
      renderErModel();
    };
  });
}

function drawErConnections() {
  const stage = $("#erModelCanvas .er-diagram-stage");
  const svg = $(".er-connection-layer", stage || document);
  if (!stage || !svg) return;
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  const stageRect = stage.getBoundingClientRect();
  const paths = STATE.erModel.relations.map((relation) => {
    const nodeA = $(`[data-er-node="${CSS.escape(relation.entityA)}"]`, stage);
    const nodeB = $(`[data-er-node="${CSS.escape(relation.entityB)}"]`, stage);
    if (!nodeA || !nodeB) return "";
    const rectA = nodeA.getBoundingClientRect();
    const rectB = nodeB.getBoundingClientRect();
    const ax = rectA.left - stageRect.left + rectA.width / 2;
    const ay = rectA.top - stageRect.top + rectA.height / 2;
    const bx = rectB.left - stageRect.left + rectB.width / 2;
    const by = rectB.top - stageRect.top + rectB.height / 2;
    const dx = bx - ax;
    const dy = by - ay;
    const edgeA = Math.min((rectA.width / 2) / (Math.abs(dx) || 1), (rectA.height / 2) / (Math.abs(dy) || 1));
    const edgeB = Math.min((rectB.width / 2) / (Math.abs(dx) || 1), (rectB.height / 2) / (Math.abs(dy) || 1));
    const x1 = ax + dx * edgeA;
    const y1 = ay + dy * edgeA;
    const x2 = bx - dx * edgeB;
    const y2 = by - dy * edgeB;
    const label = `${relation.name} · ${relation.cardinality}`;
    return `<path d="M ${x1} ${y1} L ${x2} ${y2}" />
      <text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 7}" text-anchor="middle">${escHtml(label)}</text>`;
  }).join("");
  svg.innerHTML = `<defs><marker id="erArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z"></path></marker></defs>${paths}`;
}

function makeErSql() {
  const entities = STATE.erModel.entities;
  const relations = STATE.erModel.relations;
  if (!entities.length) return "";
  const lines = [];
  entities.forEach((entity) => {
    const columns = entity.attributes.map((attribute) => `  ${attribute.name} TEXT`);
    const primaryKeys = entity.attributes.filter((attribute) => attribute.isKey).map((attribute) => attribute.name);
    const foreignRelations = relations
      .filter((relation) => ["1:N", "1:1"].includes(relation.cardinality) && relation.entityB === entity.id)
      .map((relation) => {
        const owner = entities.find((item) => item.id === relation.entityA);
        const key = owner?.attributes.find((attribute) => attribute.isKey);
        return owner && key ? { column: `${key.name}_${owner.name}`, owner, key } : null;
      })
      .filter(Boolean);
    const definitions = [
      ...columns,
      ...foreignRelations.map((relation) => `  ${relation.column} TEXT`),
      ...(primaryKeys.length ? [`  PRIMARY KEY (${primaryKeys.join(", ")})`] : []),
      ...foreignRelations.map((relation) => `  FOREIGN KEY (${relation.column}) REFERENCES ${relation.owner.name}(${relation.key.name})`),
      ...foreignRelations
        .filter((relation) => relations.some((item) => item.cardinality === "1:1" && item.entityA === relation.owner.id && item.entityB === entity.id))
        .map((relation) => `  UNIQUE (${relation.column})`),
    ];
    lines.push(`CREATE TABLE ${entity.name} (\n${definitions.join(",\n")}\n);`);
  });
  relations.filter((relation) => relation.cardinality === "N:M").forEach((relation) => {
    const entityA = entities.find((entity) => entity.id === relation.entityA);
    const entityB = entities.find((entity) => entity.id === relation.entityB);
    const keyA = entityA?.attributes.find((attribute) => attribute.isKey);
    const keyB = entityB?.attributes.find((attribute) => attribute.isKey);
    if (entityA && entityB && keyA && keyB) {
      const tableName = relation.name.toUpperCase().replace(/[^A-Z0-9_]/g, "_") || "LIEN_KET";
      lines.push(`CREATE TABLE ${tableName} (\n  ${keyA.name} TEXT,\n  ${keyB.name} TEXT,\n  PRIMARY KEY (${keyA.name}, ${keyB.name}),\n  FOREIGN KEY (${keyA.name}) REFERENCES ${entityA.name}(${keyA.name}),\n  FOREIGN KEY (${keyB.name}) REFERENCES ${entityB.name}(${keyB.name})\n);`);
    }
  });
  return lines.join("\n\n");
}

function renderStudentDashboard() {
  const panel = $("#studentDashboard");
  if (!panel) return;
  if (!STATE.user || STATE.user.role !== "student") {
    panel.innerHTML = "";
    return;
  }

  const chaptersDone = STATE.progress.filter((item) => item.item_type === "chapter").length;
  const sqlDone = STATE.progress.filter((item) => item.item_type === "sql").length;
  const completion = Math.round((chaptersDone / Math.max(STATE.chapters.length, 1)) * 100);
  const nextChapter = STATE.chapters.find((chapter) => !isDone("chapter", chapter.id));
  const nextChallenge = STATE.sqlChallenges.find((challenge) => !isDone("sql", challenge.id));
  const name = STATE.user.full_name || STATE.username;

  const tasks = [
    nextChapter && {
      icon: "📘",
      title: `Học Chương ${nextChapter.number}: ${nextChapter.title}`,
      detail: `Khoảng ${nextChapter.estimated_minutes} phút · ${nextChapter.difficulty}`,
      action: "Mở bài giảng",
      run: () => { STATE.activeChapterId = nextChapter.id; switchView("lectures"); },
    },
    nextChallenge && {
      icon: "⚡",
      title: nextChallenge.title,
      detail: `${nextChallenge.db} · Thử thách SQL tiếp theo`,
      action: "Luyện SQL",
      run: () => { STATE.activeSqlChallengeId = nextChallenge.id; switchView("sql"); },
    },
  ].filter(Boolean);

  panel.innerHTML = `
    <header class="student-welcome">
      <div>
        <span class="student-eyebrow">KHÔNG GIAN HỌC TẬP CỦA BẠN</span>
        <h1>Chào ${escHtml(name)}! 👋</h1>
        <p>Tiếp tục hành trình chinh phục Cơ sở dữ liệu và SQL hôm nay.</p>
      </div>
      <button class="btn-solid-brown" id="studentContinueBtn">▶ Tiếp tục học</button>
    </header>
    <div class="student-stat-grid">
      <article class="student-stat-card"><span>📚 Chương đã học</span><strong>${chaptersDone}<small> / ${STATE.chapters.length}</small></strong><div class="student-progress-track"><i style="width:${completion}%"></i></div></article>
      <article class="student-stat-card"><span>⚡ Bài SQL hoàn thành</span><strong>${sqlDone}<small> / ${STATE.sqlChallenges.length}</small></strong><p>Tiếp tục luyện tập để tăng kỹ năng.</p></article>
      <article class="student-stat-card"><span>🔥 Chuỗi học tập</span><strong>${STATE.user.streak || 0}<small> ngày</small></strong><p>Duy trì thói quen học mỗi ngày.</p></article>
      <article class="student-stat-card"><span>⭐ Điểm tích lũy</span><strong>${STATE.user.xp || 0}<small> XP</small></strong><p>Hoàn thành bài học để nhận thêm XP.</p></article>
    </div>
    <section class="student-dashboard-section">
      <div class="student-section-heading"><div><h2>Nhiệm vụ tiếp theo</h2><p>Các nội dung chưa hoàn thành trong lộ trình học.</p></div><button class="text-action" id="studentRoadmapBtn">Xem lộ trình →</button></div>
      <div class="student-task-list">
        ${tasks.length ? tasks.map((task, index) => `
          <article class="student-task-card">
            <span class="student-task-icon">${task.icon}</span>
            <div class="student-task-copy"><strong>${escHtml(task.title)}</strong><span>${escHtml(task.detail)}</span></div>
            <button class="btn-outline-brown btn-sm" data-student-task="${index}">${task.action}</button>
          </article>`).join("") : '<div class="student-empty-state">Bạn đã hoàn thành các bài giảng và thử thách SQL hiện có. Hãy xem lại kiến thức hoặc khám phá bài tập mới nhé!</div>'}
      </div>
    </section>
    <section class="student-dashboard-section student-shortcuts">
      <div class="student-section-heading"><div><h2>Không gian học tập</h2><p>Mở nhanh công cụ bạn cần.</p></div></div>
      <div class="student-shortcut-grid">
        <button data-nav="lab"><span>🧪</span><strong>Bài tập &amp; Lab</strong><small>Ôn tập theo chương</small></button>
        <button data-nav="er"><span>🧩</span><strong>Thiết kế mô hình ER</strong><small>Vẽ thực thể và liên kết</small></button>
        <button data-nav="summary"><span>📊</span><strong>Kết quả học tập</strong><small>Theo dõi tiến độ chi tiết</small></button>
        <button data-nav="rank"><span>🏆</span><strong>Bảng xếp hạng</strong><small>Xem thứ hạng học viên</small></button>
      </div>
    </section>`;

  $("#studentContinueBtn").onclick = () => {
    if (nextChapter) {
      STATE.activeChapterId = nextChapter.id;
      switchView("lectures");
    } else {
      switchView("sql");
    }
  };
  $("#studentRoadmapBtn").onclick = () => switchView("roadmap");
  $$("button[data-nav]", panel).forEach((button) => {
    button.onclick = () => switchView(button.dataset.nav);
  });
  $$("[data-student-task]", panel).forEach((button) => {
    button.onclick = tasks[Number(button.dataset.studentTask)].run;
  });
}

async function loadLecturerDashboard() {
  const panel = $("#lecturerDashboard");
  panel.innerHTML = '<div class="role-dashboard-card">Đang tải không gian quản lý giảng dạy…</div>';
  const data = await api("/api/lecturer/overview");
  if (!data.ok) {
    panel.innerHTML = `<div class="role-dashboard-card role-error">${escHtml(data.error || "Không thể tải dữ liệu lớp học.")}</div>`;
    return;
  }
  const learners = data.learners || [];
  const students = learners.filter((learner) => learner.role === "student");
  const activeStudents = students.filter((learner) => learner.chapters_done || learner.sql_done);
  const studentSqlCompletions = students.reduce((total, learner) => total + learner.sql_done, 0);
  const ownLectureCount = STATE.customLectures.filter((lecture) => lecture.username === STATE.username).length;
  panel.innerHTML = `
    <section class="lecturer-welcome">
      <div><span class="lecturer-eyebrow">BẢNG ĐIỀU KHIỂN GIẢNG VIÊN</span><h2>Xin chào ${escHtml(STATE.user.full_name || STATE.username)}</h2><p>Theo dõi lớp học, đẩy bài tập cho nhóm và quản lý tài liệu giảng dạy của bạn.</p></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button class="btn-solid-brown" id="lecturerPushAsgBtn" type="button">📤 Đẩy bài tập vào nhóm</button>
        <button class="btn-outline-brown" id="lecturerUploadLectureBtn" type="button">📚 Tải bài giảng</button>
      </div>
    </section>
    <div class="role-stat-grid lecturer-stat-grid">
      <article class="role-dashboard-card"><span>Sinh viên</span><strong>${students.length}</strong><small>Tài khoản trong lớp</small></article>
      <article class="role-dashboard-card"><span>Đang học</span><strong>${activeStudents.length}</strong><small>Đã có tiến độ học tập</small></article>
      <article class="role-dashboard-card"><span>Bài tập đã đẩy</span><strong>${STATE.groupAssignments.length}</strong><small>Tự hiện khi SV vào nhóm</small></article>
      <article class="role-dashboard-card"><span>Bài giảng của tôi</span><strong>${ownLectureCount}</strong><small>Tài liệu đã tải lên</small></article>
    </div>
    <div class="lecturer-action-grid">
      <button class="lecturer-action-card" id="lecturerPushAsgCardBtn" type="button"><span>📤</span><strong>Đẩy bài tập vào nhóm</strong><small>Giao bài cho 1 nhóm hoặc tất cả</small></button>
      <button class="lecturer-action-card" id="lecturerManageStudentsBtn" type="button"><span>👥</span><strong>Quản lý sinh viên</strong><small>Xem tiến độ từng sinh viên</small></button>
      <button class="lecturer-action-card" id="lecturerOpenChatBtn" type="button"><span>💬</span><strong>Nhóm chat</strong><small>Trao đổi và hỗ trợ lớp học</small></button>
      <button class="lecturer-action-card" id="lecturerOpenLecturesBtn" type="button"><span>📚</span><strong>Kho bài giảng</strong><small>Quản lý tài liệu đã tải lên</small></button>
    </div>
    <section class="role-dashboard-card" style="margin-bottom:16px;">
      <div class="lecturer-students-heading">
        <div><span class="lecturer-eyebrow">BÀI TẬP NHÓM LỚP</span><h3>Bài tập đã đẩy cho các nhóm (${STATE.groupAssignments.length})</h3><p>Mọi sinh viên tham gia nhóm sẽ tự động nhìn thấy và nộp bài trực tiếp.</p></div>
        <button class="btn-solid-brown btn-sm" id="lecturerPushAsgInlineBtn" type="button">+ Đẩy bài tập mới</button>
      </div>
      <div class="role-table-wrap"><table class="role-table">
        <thead><tr><th>Tiêu đề bài tập</th><th>Nhóm lớp</th><th>Hạn nộp</th><th>Bài nộp</th><th>Thao tác</th></tr></thead>
        <tbody>${STATE.groupAssignments.length ? STATE.groupAssignments.map((asg) => `
          <tr>
            <td><strong>${escHtml(asg.title)}</strong><small>${escHtml(asg.chapter || "Bài tập nhóm")}</small></td>
            <td><span class="tag-pill group-tag">👥 ${escHtml(asg.group_name || asg.group_id)}</span></td>
            <td>${asg.due_date ? escHtml(asg.due_date) : "Không giới hạn"}</td>
            <td><strong>${asg.submission_count || 0}</strong> SV</td>
            <td style="display:flex;gap:6px;flex-wrap:wrap;">
              <button class="btn-outline-brown btn-sm" data-view-asg-subs="${escHtml(asg.id)}" type="button">👁️ Xem bài nộp</button>
              <button class="btn-outline-brown btn-sm" data-del-asg="${escHtml(asg.id)}" type="button">🗑️</button>
            </td>
          </tr>`).join("") : '<tr><td colspan="5">Chưa có bài tập nhóm nào được đẩy. Bấm "Đẩy bài tập vào nhóm" để giao bài cho lớp!</td></tr>'}</tbody>
      </table></div>
    </section>
    <section class="role-dashboard-card lecturer-students-card" id="lecturerStudentManagement">
      <div class="lecturer-students-heading">
        <div><span class="lecturer-eyebrow">THEO DÕI LỚP HỌC</span><h3>Quản lý sinh viên</h3><p>Xem số chương, bài SQL hoàn thành và XP tích lũy.</p></div>
        <button class="btn-outline-brown btn-sm" id="refreshLecturerDashboardBtn" type="button">↻ Làm mới</button>
      </div>
      <div class="lecturer-student-filters">
        <input id="lecturerStudentSearch" type="search" placeholder="Tìm tên hoặc tài khoản sinh viên..." aria-label="Tìm sinh viên" />
        <select id="lecturerStudentActivity" class="cream-input" aria-label="Lọc theo tiến độ">
          <option value="">Tất cả sinh viên</option>
          <option value="active">Đã bắt đầu học</option>
          <option value="idle">Chưa có tiến độ</option>
        </select>
      </div>
      <div class="role-table-wrap"><table class="role-table lecturer-student-table"><thead><tr><th>Sinh viên</th><th>Chương hoàn thành</th><th>Bài SQL</th><th>XP</th><th>Trạng thái</th></tr></thead>
      <tbody>${students.length ? students.map((learner) => {
        const isActive = Boolean(learner.chapters_done || learner.sql_done);
        return `<tr class="lecturer-student-row" data-active="${isActive ? "true" : "false"}"><td><strong>${escHtml(learner.full_name)}</strong><small>${escHtml(learner.username)}</small></td><td>${learner.chapters_done}</td><td>${learner.sql_done}</td><td>${learner.xp} XP</td><td><span class="lecturer-activity-badge ${isActive ? "active" : ""}">${isActive ? "Đang học" : "Chưa bắt đầu"}</span></td></tr>`;
      }).join("") : '<tr><td colspan="5">Chưa có sinh viên trong danh sách.</td></tr>'}</tbody></table></div>
      <p class="lecturer-no-students hidden" id="lecturerNoStudents">Không tìm thấy sinh viên phù hợp.</p>
    </section>`;

  const filterStudents = () => {
    const query = $("#lecturerStudentSearch").value.trim().toLocaleLowerCase();
    const activity = $("#lecturerStudentActivity").value;
    let visibleRows = 0;
    $$(".lecturer-student-row", panel).forEach((row) => {
      const matchesQuery = row.textContent.toLocaleLowerCase().includes(query);
      const matchesActivity = !activity || (activity === "active") === (row.dataset.active === "true");
      const matches = matchesQuery && matchesActivity;
      row.classList.toggle("hidden", !matches);
      if (matches) visibleRows += 1;
    });
    $("#lecturerNoStudents").classList.toggle("hidden", visibleRows > 0 || !students.length);
  };
  $("#lecturerStudentSearch").addEventListener("input", filterStudents);
  $("#lecturerStudentActivity").addEventListener("change", filterStudents);
  $("#refreshLecturerDashboardBtn").onclick = loadLecturerDashboard;
  $("#lecturerManageStudentsBtn").onclick = () => $("#lecturerStudentManagement").scrollIntoView({ behavior: "smooth", block: "start" });
  $("#lecturerOpenChatBtn").onclick = () => switchView("chat");
  $("#lecturerPushAsgBtn").onclick = $("#lecturerPushAsgCardBtn").onclick = $("#lecturerPushAsgInlineBtn").onclick = () => openPushAssignmentModal();
  $$("[data-view-asg-subs]", panel).forEach((btn) => {
    btn.onclick = () => openAssignmentSubmissionsModal(btn.dataset.viewAsgSubs);
  });
  $$("[data-del-asg]", panel).forEach((btn) => {
    btn.onclick = () => deleteGroupAssignment(btn.dataset.delAsg);
  });
  $("#lecturerOpenLecturesBtn").onclick = $("#lecturerUploadLectureBtn").onclick = () => {
    switchView("lectures");
    $("#tabMyLectures").click();
    requestAnimationFrame(() => $("#lectureDropzone").scrollIntoView({ behavior: "smooth", block: "center" }));
  };
}

async function loadAdminUsers() {
  const panel = $("#adminDashboard");
  panel.innerHTML = '<div class="role-dashboard-card">Đang tải danh sách tài khoản…</div>';
  const data = await api("/api/admin/users");
  if (!data.ok) {
    panel.innerHTML = `<div class="role-dashboard-card role-error">${escHtml(data.error || "Không thể tải danh sách tài khoản.")}</div>`;
    return;
  }
  const roleLabels = { guest: "Khách", student: "Sinh viên", lecturer: "Giảng viên", admin: "Quản trị viên" };
  const counts = data.users.reduce((total, user) => {
    total[user.role] = (total[user.role] || 0) + 1;
    return total;
  }, {});
  panel.innerHTML = `
    <section class="admin-overview-banner" id="adminOverview">
      <div><span>TỔNG QUAN NỀN TẢNG</span><h3>Chào mừng, ${escHtml(STATE.user.full_name || STATE.username)}</h3><p>Quản lý quyền truy cập và nội dung học tập từ một nơi.</p></div>
      <span class="admin-online-badge"><i></i> Kết nối dữ liệu thành công</span>
    </section>
    <div class="role-stat-grid admin-stat-grid">
      <article class="role-dashboard-card"><span>Tổng tài khoản</span><strong>${data.users.length}</strong><small>👥 Tất cả vai trò</small></article>
      <article class="role-dashboard-card"><span>Sinh viên</span><strong>${counts.student || 0}</strong><small>🎓 Tài khoản học tập</small></article>
      <article class="role-dashboard-card"><span>Giảng viên</span><strong>${counts.lecturer || 0}</strong><small>📚 Tài khoản giảng dạy</small></article>
      <article class="role-dashboard-card"><span>Chương học</span><strong>${STATE.chapters.length}</strong><small>🗂️ Nội dung BNQ</small></article>
      <article class="role-dashboard-card"><span>Quản trị viên</span><strong>${counts.admin || 0}</strong><small>🔐 Quản trị hệ thống</small></article>
    </div>
    <section class="role-dashboard-card admin-users-card" id="adminUserManagement">
      <div class="admin-users-heading">
        <div><span>QUẢN LÝ TRUY CẬP</span><h3>Tài khoản người dùng</h3><p>Tìm kiếm tài khoản hoặc cập nhật vai trò được cấp.</p></div>
        <button class="btn-outline-brown btn-sm" id="refreshAdminUsersBtn">↻ Làm mới</button>
      </div>
      <div class="admin-user-filters">
        <label class="admin-user-search"><span aria-hidden="true">⌕</span><input id="adminUserSearch" type="search" placeholder="Tìm tên, tài khoản hoặc email..." /></label>
        <select id="adminRoleFilter" class="cream-input" aria-label="Lọc theo vai trò">
          <option value="">Tất cả vai trò</option>
          ${Object.keys(roleLabels).map((role) => `<option value="${role}">${roleLabels[role]}</option>`).join("")}
        </select>
      </div>
      <div class="role-table-wrap"><table class="role-table admin-users-table" id="adminUsersTable">
        <thead><tr><th>Tài khoản</th><th>Email</th><th>Vai trò hiện tại</th><th>Thao tác</th></tr></thead>
        <tbody>${data.users.map((user) => `<tr data-user-role="${escHtml(user.role)}"><td><strong>${escHtml(user.full_name)}</strong><small>${escHtml(user.username)}</small></td><td>${escHtml(user.email)}</td>
          <td><select class="cream-input admin-role-select" data-role-user="${escHtml(user.username)}">${Object.keys(roleLabels).map((role) => `<option value="${role}" ${role === user.role ? "selected" : ""}>${roleLabels[role]}</option>`).join("")}</select></td>
          <td><button class="btn-outline-brown btn-sm" data-save-role="${escHtml(user.username)}">Lưu quyền</button></td></tr>`).join("")}</tbody>
      </table></div>
      <p class="admin-empty-filter hidden" id="adminNoUsers">Không tìm thấy tài khoản phù hợp.</p>
    </section>`;

  const filterUsers = () => {
    const query = $("#adminUserSearch").value.trim().toLocaleLowerCase();
    const selectedRole = $("#adminRoleFilter").value;
    const rows = $$("#adminUsersTable tbody tr");
    let visibleRows = 0;
    rows.forEach((row) => {
      const matches = row.textContent.toLocaleLowerCase().includes(query)
        && (!selectedRole || row.dataset.userRole === selectedRole);
      row.classList.toggle("hidden", !matches);
      if (matches) visibleRows += 1;
    });
    $("#adminNoUsers").classList.toggle("hidden", visibleRows > 0);
  };
  $("#adminUserSearch").addEventListener("input", filterUsers);
  $("#adminRoleFilter").addEventListener("change", filterUsers);
  $("#refreshAdminUsersBtn").onclick = loadAdminUsers;

  $$("[data-save-role]", panel).forEach((button) => {
    button.onclick = async () => {
      const username = button.dataset.saveRole;
      const role = $$("[data-role-user]", panel).find((select) => select.dataset.roleUser === username).value;
      const result = await api("/api/admin/users/role", "POST", { targetUsername: username, role });
      if (result.ok) {
        showToast(`Đã cập nhật vai trò cho ${username}.`);
        loadAdminUsers();
      } else {
        showToast(result.error || "Không thể cập nhật vai trò.");
      }
    };
  });
}

function renderRoleNavigation() {
  const role = STATE.user?.role || "guest";
  const authenticated = isAuthenticated();
  const canManage = canManageLectures();
  $$("[data-auth-required]").forEach((el) => el.classList.toggle("hidden", !authenticated));
  $$(".lecture-manager-only").forEach((el) => el.classList.toggle("hidden", !canManage));

  const customLectureTab = $("#tabMyLectures");
  const hasCustomLectures = canManage || STATE.customLectures.length > 0;
  customLectureTab.classList.toggle("hidden", !hasCustomLectures);
  customLectureTab.textContent = canManage ? "Bài giảng của tôi" : "Bài giảng giảng viên";
  if (!hasCustomLectures && !$("#panelMyLectures").classList.contains("hidden")) {
    $("#tabBnqLectures").classList.add("active");
    customLectureTab.classList.remove("active");
    $("#panelBnqLectures").classList.remove("hidden");
    $("#panelMyLectures").classList.add("hidden");
  }

  const visibleViews = {
    guest: ["home", "lectures", "roadmap", "lab", "er", "sql", "arcade", "rank"],
    student: ["home", "dashboard", "lms-student", "arcade", "profile", "lectures", "roadmap", "lab", "er", "sql", "summary", "chat", "rank"],
    lecturer: ["lecturer", "arcade", "profile", "lectures", "chat"],
    admin: ["admin", "profile"],
  }[role] || ["home", "lectures", "lab", "er", "sql", "arcade", "rank"];
  $$(".nav-link[data-nav]").forEach((link) => {
    link.classList.toggle("hidden", !visibleViews.includes(link.dataset.nav));
  });

  $("#adminNavLink").classList.toggle("hidden", !authenticated || role !== "admin" || standaloneMode);
  $("#lecturerNavLink").classList.toggle("hidden", !authenticated || role !== "lecturer");
  $("#studentDashboardNavLink").classList.toggle("hidden", !authenticated || role !== "student");
  const studentLmsLink = $("#studentLmsNavLink");
  if (studentLmsLink) studentLmsLink.classList.toggle("hidden", !authenticated || role !== "student");
  document.body.classList.toggle("lms-admin-mode", authenticated && role === "admin");
  $$(".student-sidebar-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === STATE.currentView);
  });
}

function renderProfile() {
  if (!STATE.user) return;
  const user = STATE.user;
  const roleLabels = { guest: "Khách", student: "Sinh viên", lecturer: "Giảng viên", admin: "Quản trị viên" };
  const fullName = user.full_name || user.username;
  $("#profileAvatar").textContent = fullName.charAt(0).toUpperCase();
  $("#profileDisplayName").textContent = fullName;
  $("#profileUsername").textContent = `@${user.username}`;
  $("#profileRole").textContent = roleLabels[user.role] || "Người học";
  $("#profileFullName").value = fullName;
  $("#profileEmail").value = user.email || "";
  $("#profileUsernameInput").value = user.username;
  $("#profileRoleInput").value = roleLabels[user.role] || "Người học";
  $("#profileXp").textContent = `${Number(user.xp) || 0} XP`;
  $("#profileStreak").textContent = `${Number(user.streak) || 0} ngày`;
  $("#profileChapters").textContent = String(STATE.progress.filter((item) => item.item_type === "chapter").length);
  $("#profileSql").textContent = String(STATE.progress.filter((item) => item.item_type === "sql").length);
}

/* ==================== NAVBAR & HOME AUTH CARD ==================== */
function renderNavAuth() {
  const el = $("#navAuthArea");
  if (!STATE.user || STATE.username === "guest") {
    el.innerHTML = `
      <button class="btn-outline-brown" id="openLoginBtn">Đăng nhập</button>
      <button class="btn-solid-brown" id="openRegisterBtn">Đăng ký</button>`;
    $("#openLoginBtn").onclick = () => openAuthModal("login");
    $("#openRegisterBtn").onclick = () => openAuthModal("register");
  } else {
    const initial = (STATE.user.full_name || STATE.username)[0].toUpperCase();
    const roleLabel = { guest: "Khách", student: "Sinh viên", lecturer: "Giảng viên", admin: "Quản trị viên" }[STATE.user.role] || "Người học";
    el.innerHTML = `
      <button class="user-pill" id="openProfileBtn" type="button" aria-label="Mở trang cá nhân">
        <span class="user-avatar">${escHtml(initial)}</span>
        <span class="user-identity">
          <span class="user-name">${escHtml(STATE.user.full_name || STATE.username)}</span>
          <span class="user-role">${roleLabel}</span>
        </span>
      </button>
      <span class="xp-chip">⭐ ${STATE.user.xp} XP</span>
      <button class="btn-outline-brown btn-sm" id="logoutBtn">Đăng xuất</button>`;
    $("#openProfileBtn").onclick = () => switchView("profile");
    $("#logoutBtn").onclick = async () => {
      pauseActiveLessonStudyTimer();
      try { await api("/api/auth/logout", "POST", {}); } catch {}
      STATE.sessionToken = "";
      localStorage.removeItem("bnq_session");
      STATE.username = "guest";
      localStorage.setItem("bnq_user", "guest");
      STATE.user = null;
      document.body.classList.remove("lms-admin-mode");
      $("#lmsNotifBtn")?.remove();
      $$(".modal-overlay").forEach((m) => m.classList.add("hidden"));
      await loadBootstrap();
      switchView("home", { skipPush: true });
      if (!standaloneMode) {
        try { window.history.replaceState({ view: "home", loggedOut: true }, "", "/"); } catch {}
      }
      showToast("Đã đăng xuất thành công.");
    };
  }
}

function renderHeroStats() {
  const chDone = STATE.progress.filter((p) => p.item_type === "chapter").length;
  const sqlDone = STATE.progress.filter((p) => p.item_type === "sql").length;
  $("#heroQuickStats").innerHTML = `
    <span class="stat-chip">📘 ${chDone}/${STATE.chapters.length} Chương đã học</span>
    <span class="stat-chip">⚡ ${sqlDone}/${STATE.sqlChallenges.length} Bài SQL hoàn thành</span>
    <span class="stat-chip">📂 ${STATE.customLectures.length} Bài giảng tự tải</span>
    <span class="stat-chip">🔥 Chuỗi ${STATE.user ? STATE.user.streak : 1} ngày</span>`;
}

function renderHomeAuthCard() {
  const card = $("#homeAuthCard");
  if (!STATE.user || STATE.username === "guest") {
    card.innerHTML = `
      <h3>Học SQL cơ sở dữ liệu từ nền tảng đến thực hành</h3>
      <form id="inlineLoginForm">
        <input id="inlineUsername" class="slate-input" type="text" placeholder="Tên đăng nhập (thử: gialinh)" value="${escHtml(localStorage.getItem("bnq_remembered_user") || "")}" required />
        <div class="pw-wrap">
          <input id="inlinePassword" class="slate-input" type="password" placeholder="Mật khẩu (thử: 123456)" required />
          <button type="button" class="pw-toggle" id="inlinePwToggle" title="Hiện/ẩn mật khẩu">👁️</button>
        </div>
        <label class="remember-account">
          <input id="inlineRememberAccount" type="checkbox" ${getRememberAccountPreference() ? "checked" : ""} />
          <span>Ghi nhớ tài khoản trên thiết bị này</span>
        </label>
        <div style="text-align:right;margin:-6px 0 10px;">
          <a href="#" id="forgotHintLink" style="color:#67E8F9;font-size:12px;">Quên mật khẩu ?</a>
        </div>
        <button type="submit" class="btn-blue-auth">ĐĂNG NHẬP</button>
      </form>
      <div style="text-align:center;font-size:12.5px;margin-top:12px;opacity:0.9;">Hoặc tiếp tục với</div>
      <div class="oauth-row">
        <button class="oauth-btn" data-oauth="Google" title="Google">
          <svg width="22" height="22" viewBox="0 0 24 24"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.6 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"/></svg>
        </button>
        <button class="oauth-btn" data-oauth="Microsoft" title="Microsoft">
          <svg width="20" height="20" viewBox="0 0 22 22"><rect x="1" y="1" width="9" height="9" fill="#F25022"/><rect x="12" y="1" width="9" height="9" fill="#7FBA00"/><rect x="1" y="12" width="9" height="9" fill="#00A4EF"/><rect x="12" y="12" width="9" height="9" fill="#FFB900"/></svg>
        </button>
        <button class="oauth-btn" data-oauth="GitHub" title="GitHub">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="#111827"><path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.9 1.57 2.35 1.12 2.92.85.09-.67.35-1.12.64-1.38-2.22-.26-4.56-1.14-4.56-5.07 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.73 0 0 .84-.28 2.75 1.05A9.3 9.3 0 0 1 12 6.84c.85 0 1.71.12 2.51.34 1.91-1.33 2.75-1.05 2.75-1.05.55 1.42.2 2.47.1 2.73.64.72 1.03 1.64 1.03 2.76 0 3.94-2.34 4.8-4.57 5.06.36.32.68.94.68 1.9 0 1.37-.01 2.47-.01 2.81 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2z"/></svg>
        </button>
      </div>
      <div class="brown-card-foot">
        Nếu bạn chưa có tài khoản, vui lòng <a href="#" id="inlineGoRegister">Đăng ký</a>
      </div>`;
    $("#inlinePwToggle").onclick = () => {
      const inp = $("#inlinePassword");
      inp.type = inp.type === "password" ? "text" : "password";
    };
    $("#inlineRememberAccount").onchange = () => {
      if (!$("#inlineRememberAccount").checked) updateRememberedAccount("", false);
      else localStorage.setItem("bnq_remember_account", "true");
    };
    $("#forgotHintLink").onclick = (e) => {
      e.preventDefault();
      showToast("Tài khoản học thử sẵn có: gialinh / 123456 (hoặc đăng ký tài khoản mới!)");
    };
    $("#inlineGoRegister").onclick = (e) => {
      e.preventDefault();
      openAuthModal("register");
    };
    $("#inlineLoginForm").onsubmit = async (e) => {
      e.preventDefault();
      const res = await api("/api/auth/login", "POST", {
        username: $("#inlineUsername").value,
        password: $("#inlinePassword").value,
      });
      if (res.ok) {
        STATE.username = res.user.username;
        STATE.sessionToken = res.sessionToken || "";
        localStorage.setItem("bnq_user", STATE.username);
        if (STATE.sessionToken) localStorage.setItem("bnq_session", STATE.sessionToken);
        updateRememberedAccount(STATE.username, $("#inlineRememberAccount").checked);
        showToast(`Chào mừng ${res.user.full_name} quay lại BNQ Database!`);
        loadBootstrap();
      } else {
        showToast(res.error || "Đăng nhập thất bại");
      }
    };
    card.querySelectorAll(".oauth-btn").forEach((b) =>
      b.addEventListener("click", () => loginOAuth(b.dataset.oauth, $("#inlineRememberAccount").checked))
    );
  } else if (STATE.user.role === "guest") {
    card.innerHTML = `
      <h3>👋 Chào mừng bạn trải nghiệm BNQ Database!</h3>
      <p style="font-size:13.5px;color:#F3E9D8;margin:0 0 16px;">Bạn đang dùng giao diện Khách. Có thể xem bài giảng và thử các truy vấn SQL mẫu.</p>
      <button class="btn-blue-auth" id="guestGoLectureBtn">KHÁM PHÁ BÀI GIẢNG</button>
      <button class="btn-blue-auth" id="guestGoSqlBtn" style="margin-top:8px;background:#906459;">THỬ SQL TRỰC TIẾP</button>`;
    $("#guestGoLectureBtn").onclick = () => switchView("lectures");
    $("#guestGoSqlBtn").onclick = () => switchView("sql");
  } else {
    const chDone = STATE.progress.filter((p) => p.item_type === "chapter").length;
    const pct = Math.round((chDone / Math.max(1, STATE.chapters.length)) * 100);
    card.innerHTML = `
      <h3>👋 Xin chào, ${escHtml(STATE.user.full_name)}!</h3>
      <p style="font-size:13.5px;color:#F3E9D8;margin:0 0 16px;">Bạn đang tích lũy <strong>${STATE.user.xp} XP</strong> · Chuỗi học <strong>${STATE.user.streak} ngày</strong>.</p>
      <div style="background:rgba(255,255,255,0.12);border-radius:12px;padding:14px;margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px;">
          <span>Tiến độ Bài giảng BNQ</span><strong>${pct}%</strong>
        </div>
        <div style="height:10px;background:rgba(255,255,255,0.2);border-radius:999px;overflow:hidden;">
          <div style="width:${pct}%;height:100%;background:#FFE074;"></div>
        </div>
      </div>
      <button class="btn-blue-auth" id="cardGoSummaryBtn">XEM TỔNG KẾT TIẾN TRÌNH</button>
      <button class="btn-blue-auth" id="cardGoChatBtn" style="margin-top:8px;background:#906459;">VÀO CHAT NHÓM HỌC CHUNG</button>`;
    $("#cardGoSummaryBtn").onclick = () => switchView("summary");
    $("#cardGoChatBtn").onclick = () => switchView("chat");
  }
}

/* ==================== AUTH MODAL (Page 3) ==================== */
let authModalMode = "register";
function openAuthModal(mode = "login") {
  authModalMode = mode;
  $("#authModal").classList.remove("hidden");
  syncAuthModalUI();
}

async function continueAsGuest() {
  pauseActiveLessonStudyTimer();
  if (isAuthenticated()) {
    const result = await api("/api/auth/logout", "POST", {});
    if (!result.ok) {
      showToast(result.error || "Không thể kết thúc phiên đăng nhập.");
      return;
    }
  }
  STATE.sessionToken = "";
  localStorage.removeItem("bnq_session");
  STATE.username = "guest";
  STATE.user = null;
  localStorage.setItem("bnq_user", "guest");
  $("#authModal").classList.add("hidden");
  await loadBootstrap();
  switchView("home");
  showToast("Bạn đang tiếp tục với tư cách khách. Không cần đăng ký.");
}

function syncAuthModalUI() {
  const isReg = authModalMode === "register";
  $("#modalTabLogin").classList.toggle("active", !isReg);
  $("#modalTabRegister").classList.toggle("active", isReg);
  $("#authModalLead").textContent = isReg ? "Đăng ký tài khoản mới" : "Đăng nhập tài khoản BNQ";
  $("#modalAuthEmail").classList.toggle("hidden", !isReg);
  $("#modalAuthRoleLabel").classList.toggle("hidden", !isReg);
  $("#modalAuthRole").classList.toggle("hidden", !isReg);
  $("#modalRememberAccount").checked = getRememberAccountPreference();
  if (!isReg && !$("#modalAuthUsername").value) {
    $("#modalAuthUsername").value = localStorage.getItem("bnq_remembered_user") || "";
  }
  $("#modalAuthSubmitBtn").textContent = isReg ? "Đăng ký" : "Đăng nhập";
  $("#authSwitchHint").innerHTML = isReg
    ? 'Bạn đã có tài khoản? <a href="/login" id="switchAuthLink">Đăng nhập</a>'
    : 'Chưa có tài khoản? <a href="/register" id="switchAuthLink">Đăng ký ngay</a>';
  $("#modalAuthError").classList.add("hidden");
  $("#switchAuthLink").onclick = (e) => {
    e.preventDefault();
    authModalMode = isReg ? "login" : "register";
    syncAuthModalUI();
  };
}

function loginOAuth(provider, rememberAccount = true) {
  const providerId = provider.toLowerCase();
  if (standaloneMode) {
    showToast("Đăng nhập Google/GitHub/Microsoft cần mở BNQ qua máy chủ web, không dùng file trực tiếp.");
    return;
  }

  const popup = window.open(
    `/auth/${encodeURIComponent(providerId)}/start`,
    `bnq-oauth-${providerId}`,
    "popup=yes,width=520,height=680",
  );
  if (!popup) {
    showToast("Trình duyệt đã chặn cửa sổ đăng nhập. Hãy cho phép cửa sổ bật lên rồi thử lại.");
    return;
  }

  const cleanup = () => {
    window.removeEventListener("message", handleMessage);
    window.clearInterval(closeWatcher);
  };
  const handleMessage = (event) => {
    if (event.origin !== window.location.origin || event.source !== popup || event.data?.type !== "bnq-oauth-result") {
      return;
    }
    cleanup();
    const result = event.data;
    if (!result.ok || !result.sessionToken || !result.user?.username) {
      showToast(result.error || `Đăng nhập bằng ${provider} chưa hoàn tất.`);
      return;
    }
    pauseActiveLessonStudyTimer();
    STATE.username = result.user.username;
    STATE.sessionToken = result.sessionToken;
    localStorage.setItem("bnq_user", STATE.username);
    localStorage.setItem("bnq_session", STATE.sessionToken);
    updateRememberedAccount(STATE.username, rememberAccount);
    $("#authModal").classList.add("hidden");
    showToast(`Đăng nhập bằng ${provider} thành công.`);
    loadBootstrap();
  };
  window.addEventListener("message", handleMessage);
  const closeWatcher = window.setInterval(() => {
    if (popup.closed) cleanup();
  }, 500);
}

/* ==================== LECTURES (BNQ 6 CHAPTERS) ==================== */
function renderLectures() {
  const sidebar = $("#chapterSidebar");
  const reader = $("#lectureContent");
  if (!STATE.chapters.length) {
    sidebar.textContent = "Chưa có chương.";
    reader.textContent = "Chưa có bài giảng BNQ.";
    return;
  }

  sidebar.innerHTML = STATE.chapters
    .map((ch) => {
      const done = isDone("chapter", ch.id);
      return `
        <button class="chapter-nav-item ${ch.id === STATE.activeChapterId ? "active" : ""}" data-chid="${ch.id}">
          <div class="chapter-nav-top">
            <span>CHƯƠNG ${ch.number} · ${ch.hours} tiết</span>
            <span>${done ? "✅ Đã học" : "⏳"}</span>
          </div>
          <div class="chapter-nav-title">${escHtml(ch.title)}</div>
        </button>`;
    })
    .join("");

  $$("[data-chid]", sidebar).forEach((btn) =>
    btn.addEventListener("click", () => {
      STATE.activeChapterId = btn.dataset.chid;
      renderLectures();
    })
  );

  Study.filter(sidebar);
  const ch = STATE.chapters.find((c) => c.id === STATE.activeChapterId) || STATE.chapters[0];
  const chDone = isDone("chapter", ch.id);
  const chapterReadKey = lessonReadKey("chapter", ch.id);
  const chapterRead = STATE.readToEnd.has(chapterReadKey);

  reader.innerHTML = `
    <div class="lecture-hero-bar">
      <div>
        <div class="badge-row">
          <span class="tag-pill">Chương ${ch.number} · ${ch.hours} tiết (${ch.theory_hours} LT + ${ch.lab_hours} BT)</span>
          <span class="tag-pill">${escHtml(ch.difficulty)}</span>
          <span class="tag-pill">⏱️ ~${ch.estimated_minutes} phút</span>
          ${chDone ? '<span class="tag-pill done">✅ Đã hoàn thành</span>' : ""}
        </div>
        <h2 style="margin:4px 0 6px;color:#4E2B15;font-family:'Baloo 2',sans-serif;font-size:26px;">${escHtml(ch.title)}</h2>
        <p style="margin:0;color:#725544;font-size:14.5px;">${escHtml(ch.subtitle)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${canManageLectures() ? `
          <button class="btn-outline-brown btn-sm" id="openOrigPdfBtn">📄 Xem Slide PDF gốc</button>
          <button class="btn-outline-brown btn-sm" id="downloadOrigPdfBtn">⬇️ Tải PDF</button>
        ` : ""}
        <button class="btn-solid-brown btn-sm" id="toggleChDoneBtn" ${!chDone && !chapterRead ? "disabled" : ""}>${chDone ? "↩️ Bỏ đánh dấu" : chapterRead ? "✅ Đánh dấu đã học (+25 XP)" : "🔒 Đọc đến cuối bài để mở khóa XP"}</button>
      </div>
    </div>

    <div class="objectives-box">
      <h4>🎯 Sau chương này bạn sẽ làm được gì?</h4>
      <ul>${ch.objectives.map((o) => `<li>${escHtml(o)}</li>`).join("")}</ul>
    </div>

    ${ch.sections
      .map(
        (sec, sIdx) => `
      <article class="lesson-section-card">
        <h3>${escHtml(sec.title)}</h3>
        <div class="analogy-callout"><strong>💡 Hiểu siêu nhanh qua ví dụ thực tế:</strong> ${mdInline(sec.analogy)}</div>
        <ul class="lesson-points">
          ${sec.explanation.map((pt) => `<li>${mdInline(pt)}</li>`).join("")}
        </ul>
        ${sec.diagram ? `<div class="diagram-mount" data-diagram="${sec.diagram}"></div>` : ""}
        ${
          sec.sql_demo
            ? `<div class="sql-snippet-bar">
                 <span><code>${escHtml(sec.sql_demo)}</code></span>
                 <button class="btn-solid-brown btn-sm try-sql-btn" data-sql="${escHtml(sec.sql_demo)}">⚡ Chạy thử trong SQL Sandbox</button>
               </div>`
            : ""
        }
        <div class="takeaway-box"><strong>📌 Chốt ý trọng tâm:</strong> ${mdInline(sec.takeaway)}</div>
      </article>`
      )
      .join("")}

    <div class="quiz-box">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <h3 style="margin:0;color:#4E2B15;">📝 Kiểm tra nhanh cuối Chương ${ch.number}</h3>
        <span class="tag-pill">${isDone("quiz", ch.id) ? "✅ Đã vượt qua Quiz" : "Làm đúng để cộng +30 XP"}</span>
      </div>
      <div id="chapterQuizList">
        ${ch.quiz
          .map(
            (q, qi) => `
          <div class="quiz-q" data-qid="${q.id}" data-ans="${q.answer}">
            <div style="font-weight:700;font-size:14px;">Câu ${qi + 1}: ${escHtml(q.question)}</div>
            ${q.options
              .map(
                (opt, oi) => `
              <label class="quiz-opt" data-oi="${oi}">
                <input type="radio" name="${q.id}" value="${oi}" />
                <span>${escHtml(opt)}</span>
              </label>`
              )
              .join("")}
            <div class="quiz-explain hidden">${escHtml(q.explain)}</div>
          </div>`
          )
          .join("")}
      </div>
      <button class="btn-solid-brown" id="submitChapterQuizBtn">Chấm điểm Quiz Chương ${ch.number}</button>
      <span id="quizScoreFeedback" style="margin-left:12px;font-weight:700;font-size:14px;"></span>
    </div>
    <p class="lesson-read-status" data-lesson-read-status>${chDone ? "Bài học này đã được hoàn thành." : chapterRead ? "✅ Đã đọc đến cuối bài. Bạn có thể nhận XP." : "Hãy đọc hết nội dung đến cuối bài để mở khóa XP."}</p>
    <div class="lesson-read-end" aria-hidden="true"></div>
  `;

  // Mount interactive visual diagrams
  $$(".diagram-mount", reader).forEach((m) => BNQDiagrams.render(m.dataset.diagram, m));
  watchLessonReadEnd(reader, $("#toggleChDoneBtn"), "chapter", ch.id, "✅ Đánh dấu đã học (+25 XP)", chDone);

  $$(".try-sql-btn", reader).forEach((b) =>
    b.addEventListener("click", () => {
      $("#sqlEditor").value = b.dataset.sql;
      STATE.activeSqlDb = "QLHangHoa";
      $("#sqlDbSelect").value = "QLHangHoa";
      switchView("sql");
      runSqlQuery();
    })
  );

  const openOriginalPdfButton = $("#openOrigPdfBtn");
  if (openOriginalPdfButton) {
    openOriginalPdfButton.onclick = () => openLectureSourceFile(
      chapterPdfUrl(ch.pdf_file),
      ch.pdf_file,
      `📄 Tài liệu gốc: ${ch.pdf_file}`
    );
  }
  const downloadOriginalPdfButton = $("#downloadOrigPdfBtn");
  if (downloadOriginalPdfButton) {
    downloadOriginalPdfButton.onclick = () => openLectureSourceFile(
      chapterPdfUrl(ch.pdf_file),
      ch.pdf_file,
      `📄 Tài liệu gốc: ${ch.pdf_file}`,
      true
    );
  }

  $("#toggleChDoneBtn").onclick = async () => {
    const readToEnd = hasReadLesson("chapter", ch.id);
    const studySeconds = Math.floor(getLessonStudyElapsedMs("chapter", ch.id) / 1000);
    if (!chDone && (!readToEnd || !hasMetMinimumStudyTime("chapter", ch.id))) {
      showToast("Mỗi bài cần học ít nhất 7 phút và đọc đến cuối bài trước khi nhận XP.");
      return;
    }
    const res = await api("/api/progress/toggle", "POST", {
      itemType: "chapter",
      itemId: ch.id,
      completed: !chDone,
      readToEnd,
      studySeconds,
      xp: 25,
    });
    if (res.ok) {
      STATE.progress = res.progress;
      if (res.user) STATE.user = res.user;
      showToast(!chDone ? `🎉 Tuyệt vời! Đã hoàn thành Chương ${ch.number} (+25 XP)` : "Đã bỏ đánh dấu hoàn thành.");
      renderAll();
    } else {
      showToast(res.error || "Không thể cập nhật tiến độ bài học.");
    }
  };

  const history = Study.quizHistory(ch);
  $("#submitChapterQuizBtn").onclick = async () => {
    let correct = 0;
    const qs = $$(".quiz-q", reader);
    if (!qs.length || qs.some(q => !q.querySelector("input:checked"))) {
      return showToast("Hãy trả lời đầy đủ các câu hỏi.");
    }
    qs.forEach((qEl) => {
      const ans = Number(qEl.dataset.ans);
      const checked = qEl.querySelector("input:checked");
      const chosen = checked ? Number(checked.value) : -1;
      $$(".quiz-opt", qEl).forEach((oEl) => {
        const oi = Number(oEl.dataset.oi);
        oEl.classList.remove("correct", "wrong");
        if (oi === ans) oEl.classList.add("correct");
        else if (oi === chosen && chosen !== ans) oEl.classList.add("wrong");
      });
      qEl.querySelector(".quiz-explain").classList.remove("hidden");
      if (chosen === ans) correct++;
    });
    const scorePct = Math.round((correct / qs.length) * 100);
    $("#quizScoreFeedback").textContent = `Kết quả: ${correct}/${qs.length} câu đúng (${scorePct}%)`;
    history(scorePct);
    if (correct >= Math.ceil(qs.length / 2)) {
      const readToEnd = hasReadLesson("chapter", ch.id);
      const studySeconds = Math.floor(getLessonStudyElapsedMs("chapter", ch.id) / 1000);
      if (!readToEnd || !hasMetMinimumStudyTime("chapter", ch.id)) {
        showToast("Mỗi bài cần học ít nhất 7 phút và đọc đến cuối bài trước khi nhận XP từ bài kiểm tra.");
        return;
      }
      const res = await api("/api/progress/toggle", "POST", {
        itemType: "quiz",
        itemId: ch.id,
        score: scorePct,
        completed: true,
        readToEnd,
        studySeconds,
        xp: 30,
      });
      if (res.ok) {
        STATE.progress = res.progress;
        if (res.user) STATE.user = res.user;
        renderNavAuth();
        renderHeroStats();
        showToast(`Đã lưu điểm Quiz Chương ${ch.number}: ${scorePct}%`);
      } else {
        showToast(res.error || "Không lưu được tiến độ.");
      }
    }
  };
}

/* ==================== USER-UPLOADED LECTURES ("Bài giảng của tôi") ==================== */
function renderMyLectures() {
  const sidebar = $("#myLecturesSidebar");
  const reader = $("#myLectureReader");

  if (!STATE.customLectures.length) {
    sidebar.innerHTML = `<div style="padding:12px;font-size:13px;color:#725544;">${canManageLectures() ? "Chưa có bài giảng nào. Hãy tải tài liệu lên ở khung phía trên!" : "Hiện chưa có bài giảng bổ sung từ giảng viên."}</div>`;
    reader.innerHTML = `
      <div style="text-align:center;padding:34px 16px;">
        <div style="font-size:44px;margin-bottom:8px;">📖</div>
        <h3 style="color:#4E2B15;margin:0 0 8px;">${canManageLectures() ? "Không gian quản lý bài giảng" : "Bài giảng bổ sung từ giảng viên"}</h3>
        <p style="color:#725544;max-width:520px;margin:0 auto 16px;font-size:14px;">${canManageLectures() ? "Tải bài giảng lên để tự động tạo nội dung học tập trực quan và flashcard." : "Nội dung bài giảng do giảng viên chia sẻ sẽ xuất hiện tại đây."}</p>
      </div>`;
    return;
  }

  sidebar.innerHTML = STATE.customLectures
    .map((lec) => {
      const done = isDone("custom_lecture", lec.id);
      return `
        <button class="chapter-nav-item ${lec.id === STATE.activeCustomLectureId ? "active" : ""}" data-lecid="${lec.id}">
          <div class="chapter-nav-top">
            <span>${escHtml(lec.fileType.toUpperCase())}</span>
            <span>${done ? "✅ Đã học" : lec.username === STATE.username ? "📄 Của tôi" : "📚 Giảng viên"}</span>
          </div>
          <div class="chapter-nav-title">${escHtml(lec.title)}</div>
        </button>`;
    })
    .join("");

  $$("[data-lecid]", sidebar).forEach((b) =>
    b.addEventListener("click", () => {
      STATE.activeCustomLectureId = b.dataset.lecid;
      renderMyLectures();
    })
  );

  Study.filter(sidebar);
  const lec = STATE.customLectures.find((l) => l.id === STATE.activeCustomLectureId) || STATE.customLectures[0];
  STATE.activeCustomLectureId = lec.id;
  const done = isDone("custom_lecture", lec.id);
  const customLectureRead = hasReadLesson("custom_lecture", lec.id);

  reader.innerHTML = `
    <div class="lecture-hero-bar">
      <div>
        <div class="badge-row">
          <span class="tag-pill">📎 ${escHtml(lec.fileName)}</span>
          <span class="tag-pill">${lec.sections.length} phần · ${lec.flashcards.length} Flashcards</span>
          ${done ? '<span class="tag-pill done">✅ Đã hoàn thành</span>' : ""}
        </div>
        <h2 style="margin:4px 0 6px;color:#4E2B15;font-family:'Baloo 2',sans-serif;">${escHtml(lec.title)}</h2>
        <p style="margin:0;color:#725544;font-size:14px;">${escHtml(lec.description)}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        ${canManageLectures() && lec.fileUrl && lec.fileType === "pdf" ? `<button class="btn-outline-brown btn-sm" id="openCustomPdfBtn">📄 Xem PDF gốc</button>` : ""}
        ${canManageLectures() && lec.fileUrl ? `<button class="btn-outline-brown btn-sm" id="downloadCustomFileBtn">⬇️ Tải file gốc</button>` : ""}
        <button class="btn-solid-brown btn-sm" id="toggleCustomDoneBtn" ${!done && !customLectureRead ? "disabled" : ""}>${done ? "↩️ Bỏ đánh dấu" : customLectureRead ? "✅ Hoàn thành bài này (+25 XP)" : "🔒 Đọc đến cuối bài để mở khóa XP"}</button>
        ${canManageLectures() && (lec.username === STATE.username || STATE.user?.role === "admin") ? `<button class="btn-outline-brown btn-sm" id="deleteCustomLecBtn">🗑️ Xóa</button>` : ""}
      </div>
    </div>

    ${lec.sections
      .map(
        (sec) => `
      <article class="lesson-section-card">
        <h3>${escHtml(sec.title)}</h3>
        ${sec.highlight ? `<div class="analogy-callout"><strong>⭐ Ghi nhớ:</strong> ${mdInline(sec.highlight)}</div>` : ""}
        ${sec.bullets.length ? `<ul class="lesson-points">${sec.bullets.map((b) => `<li>${mdInline(b)}</li>`).join("")}</ul>` : ""}
        ${sec.code && sec.code.length ? sec.code.map((c) => `<pre style="background:#1E293B;color:#FFE074;padding:12px;border-radius:10px;overflow-x:auto;font-family:'JetBrains Mono',monospace;font-size:12.5px;">${escHtml(c)}</pre>`).join("") : ""}
      </article>`
      )
      .join("")}

    <div class="quiz-box">
      <h3 style="margin:0 0 6px;color:#4E2B15;">🃏 Bộ Flashcard Tự động tạo từ bài giảng của bạn (Bấm để lật thẻ!)</h3>
      <div class="flashcards-grid">
        ${lec.flashcards
          .map(
            (fc, i) => `
          <div class="flashcard" data-fc="${i}" data-flipped="0">
            <span class="flashcard-label">CÂU HỎI #${i + 1}</span>
            <div class="flashcard-body">${escHtml(fc.front)}</div>
            <span style="font-size:11.5px;opacity:0.7;">👆 Bấm để xem đáp án</span>
          </div>`
          )
          .join("")}
      </div>
    </div>
    <p class="lesson-read-status" data-lesson-read-status>${done ? "Bài học này đã được hoàn thành." : customLectureRead ? "✅ Đã đọc đến cuối bài. Bạn có thể nhận XP." : "Hãy đọc hết nội dung đến cuối bài để mở khóa XP."}</p>
    <div class="lesson-read-end" aria-hidden="true"></div>
  `;

  watchLessonReadEnd(reader, $("#toggleCustomDoneBtn"), "custom_lecture", lec.id, "✅ Hoàn thành bài này (+25 XP)", done);

  $$(".flashcard", reader).forEach((card) =>
    card.addEventListener("click", () => {
      const idx = Number(card.dataset.fc);
      const flipped = card.dataset.flipped === "1";
      const fc = lec.flashcards[idx];
      card.dataset.flipped = flipped ? "0" : "1";
      card.classList.toggle("flipped", !flipped);
      card.querySelector(".flashcard-label").textContent = !flipped ? `ĐÁP ÁN #${idx + 1}` : `CÂU HỎI #${idx + 1}`;
      card.querySelector(".flashcard-body").textContent = !flipped ? fc.back : fc.front;
    })
  );

  Study.cards(reader, lec);
  const pdfBtn = $("#openCustomPdfBtn");
  if (pdfBtn) {
    pdfBtn.onclick = () => openLectureSourceFile(lec.fileUrl, lec.fileName, `📄 ${lec.fileName}`);
  }
  const downloadBtn = $("#downloadCustomFileBtn");
  if (downloadBtn) {
    downloadBtn.onclick = () => openLectureSourceFile(lec.fileUrl, lec.fileName, lec.fileName, true);
  }

  $("#toggleCustomDoneBtn").onclick = async () => {
    const readToEnd = hasReadLesson("custom_lecture", lec.id);
    const studySeconds = Math.floor(getLessonStudyElapsedMs("custom_lecture", lec.id) / 1000);
    if (!done && (!readToEnd || !hasMetMinimumStudyTime("custom_lecture", lec.id))) {
      showToast("Mỗi bài cần học ít nhất 7 phút và đọc đến cuối bài trước khi nhận XP.");
      return;
    }
    const res = await api("/api/progress/toggle", "POST", {
      itemType: "custom_lecture",
      itemId: lec.id,
      completed: !done,
      readToEnd,
      studySeconds,
      xp: 25,
    });
    if (res.ok) {
      STATE.progress = res.progress;
      if (res.user) STATE.user = res.user;
      renderAll();
      showToast(!done ? "Đã ghi nhận hoàn thành bài giảng cá nhân (+25 XP)!" : "Đã cập nhật trạng thái.");
    } else {
      showToast(res.error || "Không thể cập nhật tiến độ bài giảng.");
    }
  };

  const delBtn = $("#deleteCustomLecBtn");
  if (delBtn) {
    Study.editor(delBtn, lec);
    delBtn.onclick = async () => {
      if (!confirm("Xóa bài giảng “" + lec.title + "” và tệp gốc?")) return;
      const result = await api("/api/lectures/delete", "POST", { id: lec.id });
      if (!result.ok) return showToast(result.error || "Không xóa được bài giảng.");
      STATE.activeCustomLectureId = null;
      showToast("Đã xóa bài giảng cá nhân.");
      loadBootstrap();
    };
  }
}

async function handleLectureUpload(fileName, fileDataBase64, plainText = "", title = "") {
  if (!canManageLectures()) {
    showToast("Chỉ giảng viên và quản trị viên được tải bài giảng lên.");
    return;
  }
  if (!fileDataBase64 && (!plainText.trim() || !title.trim())) {
    showToast("Hãy nhập tiêu đề và nội dung bài giảng.");
    return false;
  }
  $("#uploadStatusMsg").textContent = "⏳ Đang phân tích & chuyển thành bài học trực quan...";
  const res = await api("/api/lectures/upload", "POST", {
    title,
    fileName,
    fileDataBase64,
    plainText,
  });
  if (res.ok) {
    $("#uploadStatusMsg").textContent = `✅ Đã tạo bài học "${res.lecture.title}" (+30 XP)!`;
    STATE.activeCustomLectureId = res.lecture.id;
    await loadBootstrap();
    $("#tabMyLectures").click();
    return true;
  } else {
    $("#uploadStatusMsg").textContent = `❌ ${res.error || "Có lỗi khi tải file lên."}`;
  }
}

/* ==================== ROADMAPS (Preset + Personal Custom: Day/Week/Month/Year) ==================== */
const ROADMAP_UNITS = {
  day: { label: "ngày", titleLabel: "Ngày", max: 365, daysPerUnit: 1 },
  week: { label: "tuần", titleLabel: "Tuần", max: 52, daysPerUnit: 7 },
  month: { label: "tháng", titleLabel: "Tháng", max: 24, daysPerUnit: 30 },
  year: { label: "năm", titleLabel: "Năm", max: 5, daysPerUnit: 365 },
};

function getRoadmapDurationInfo(rm) {
  const unitKey = ROADMAP_UNITS[rm.targetUnit] ? rm.targetUnit : "week";
  const meta = ROADMAP_UNITS[unitKey];
  const duration = Math.max(1, Number(rm.targetDuration || rm.targetWeeks || rm.target_weeks || 4));
  const totalDays = duration * meta.daysPerUnit;
  const text = `${duration} ${meta.label}`;
  const detailText = unitKey === "day" ? text : `${text} (~${totalDays} ngày)`;
  return { unitKey, meta, duration, totalDays, text, detailText };
}

function allocateStepSchedules(count, duration, unitKey) {
  if (!count) return [];
  const meta = ROADMAP_UNITS[unitKey] || ROADMAP_UNITS.week;
  const labels = [];
  for (let i = 0; i < count; i++) {
    const startRaw = Math.floor((i * duration) / count) + 1;
    const endRaw = Math.max(startRaw, Math.ceil(((i + 1) * duration) / count));
    if (unitKey === "year" && duration === 1 && count > 1) {
      const mStart = Math.floor((i * 12) / count) + 1;
      const mEnd = Math.max(mStart, Math.ceil(((i + 1) * 12) / count));
      labels.push(mStart === mEnd ? `Tháng ${mStart}` : `Tháng ${mStart}–${mEnd}`);
    } else if (duration === 1 && unitKey !== "day") {
      const subTotal = meta.daysPerUnit;
      const dStart = Math.floor((i * subTotal) / count) + 1;
      const dEnd = Math.max(dStart, Math.ceil(((i + 1) * subTotal) / count));
      labels.push(dStart === dEnd ? `Ngày ${dStart}` : `Ngày ${dStart}–${dEnd}`);
    } else {
      labels.push(startRaw === endRaw ? `${meta.titleLabel} ${startRaw}` : `${meta.titleLabel} ${startRaw}–${endRaw}`);
    }
  }
  return labels;
}

function updateRoadmapSchedulePreview() {
  const preview = $("#rmSchedulePreview");
  const durInput = $("#rmDurationInput");
  const unitSel = $("#rmUnitSelect");
  const picker = $("#rmStepPicker");
  if (!preview || !durInput || !unitSel) return;

  const unitKey = ROADMAP_UNITS[unitSel.value] ? unitSel.value : "week";
  const meta = ROADMAP_UNITS[unitKey];
  durInput.max = String(meta.max);
  let duration = parseInt(durInput.value, 10);
  if (isNaN(duration) || duration < 1) duration = 1;
  if (duration > meta.max) duration = meta.max;

  const stepCount = picker ? $$("input:checked", picker).length : 0;
  const totalDays = duration * meta.daysPerUnit;
  const daysPerStep = stepCount ? Number((totalDays / stepCount).toFixed(1)) : 0;
  let paceLabel = "Chưa chọn chặng học";
  if (stepCount) {
    if (daysPerStep <= 1.5) paceLabel = "🔥 Nhịp độ cao (ôn cấp tốc)";
    else if (daysPerStep <= 5) paceLabel = "⚡ Nhịp độ tiêu chuẩn (tập trung đều)";
    else if (daysPerStep <= 15) paceLabel = "📘 Nhịp độ thoải mái (nắm chắc lý thuyết & thực hành)";
    else paceLabel = "🏆 Nhịp độ dài hạn (đào sâu & làm dự án thực tế)";
  }

  const sampleSlots = allocateStepSchedules(stepCount, duration, unitKey);
  const firstSlot = sampleSlots[0] || "";
  const lastSlot = sampleSlots[sampleSlots.length - 1] || "";

  preview.innerHTML = `
    <div><strong>📅 Tổng thời lượng:</strong> ${duration} ${meta.label}${unitKey !== "day" ? ` (~${totalDays} ngày)` : ""} · <strong>${stepCount} chặng học</strong></div>
    <div><strong>🎯 Tốc độ dự kiến:</strong> ${stepCount ? `trung bình ~${daysPerStep} ngày / chặng · ${paceLabel}` : "Hãy tick chọn ít nhất 1 chặng bên dưới."}</div>
    ${stepCount ? `<div><strong>🗓️ Phân bổ tự động:</strong> Chặng 1 (${escHtml(firstSlot)}) → Chặng ${stepCount} (${escHtml(lastSlot)})</div>` : ""}
  `;

  $$(".rm-preset-chip", $("#rmDurationPresets")).forEach((chip) => {
    chip.classList.toggle("active", Number(chip.dataset.dur) === duration && chip.dataset.unit === unitKey);
  });
}

function renderRoadmaps() {
  const grid = $("#roadmapGrid");
  const detail = $("#activeRoadmapDetail");

  const allRoadmaps = [
    ...STATE.presetRoadmaps.map((r) => {
      const st = STATE.presetStates[r.id] || { completedSteps: [], isActive: false };
      return { ...r, isPreset: true, completedSteps: st.completedSteps || [], isActive: st.isActive };
    }),
    ...STATE.customRoadmaps.map((r) => ({ ...r, isPreset: false, tag: "Cá nhân tự tạo" })),
  ];

  // Ensure at least one is active
  if (!allRoadmaps.some((r) => r.isActive) && allRoadmaps.length) {
    allRoadmaps[0].isActive = true;
  }

  grid.innerHTML = allRoadmaps
    .map((rm) => {
      const pct = rm.steps.length ? Math.round((rm.completedSteps.length / rm.steps.length) * 100) : 0;
      const durInfo = getRoadmapDurationInfo(rm);
      return `
        <div class="roadmap-card ${rm.isActive ? "active" : ""}">
          <div>
            <div class="badge-row">
              <span class="tag-pill">${escHtml(rm.tag || "Lộ trình")}</span>
              <span class="tag-pill">⏱️ ${escHtml(durInfo.text)}</span>
              ${rm.isActive ? '<span class="tag-pill done">Đang theo học</span>' : ""}
            </div>
            <h3 style="margin:6px 0;color:#4E2B15;font-size:17px;">${escHtml(rm.name)}</h3>
            <p style="margin:0;font-size:13px;color:#725544;">${escHtml(rm.description)}</p>
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;font-size:12.5px;font-weight:700;margin-bottom:5px;">
              <span>Hoàn thành ${rm.completedSteps.length}/${rm.steps.length} chặng</span>
              <span>${pct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div style="display:flex;gap:8px;margin-top:12px;">
              <button class="${rm.isActive ? "btn-solid-brown" : "btn-outline-brown"} btn-sm activate-rm-btn" data-rmid="${rm.id}" data-preset="${rm.isPreset ? "1" : "0"}">
                ${rm.isActive ? "Đang mở chi tiết ↓" : "Chọn lộ trình này"}
              </button>
              ${!rm.isPreset ? `<button class="btn-outline-brown btn-sm del-rm-btn" data-rmid="${rm.id}">🗑️</button>` : ""}
            </div>
          </div>
        </div>`;
    })
    .join("");

  $$(".activate-rm-btn", grid).forEach((b) =>
    b.addEventListener("click", async () => {
      await api("/api/roadmaps/activate", "POST", {
        roadmapId: b.dataset.rmid,
        isPreset: b.dataset.preset === "1",
      });
      loadBootstrap();
    })
  );

  $$(".del-rm-btn", grid).forEach((b) =>
    b.addEventListener("click", async () => {
      if (!confirm("Xóa lộ trình này?")) return;
      const result = await api("/api/roadmaps/delete", "POST", { roadmapId: b.dataset.rmid });
      if (!result.ok) return showToast(result.error);
      showToast("Đã xóa lộ trình cá nhân.");
      loadBootstrap();
    })
  );

  const activeRm = allRoadmaps.find((r) => r.isActive) || allRoadmaps[0];
  if (!activeRm) return;
  const pct = activeRm.steps.length ? Math.round((activeRm.completedSteps.length / activeRm.steps.length) * 100) : 0;
  const activeDur = getRoadmapDurationInfo(activeRm);
  const autoSlots = allocateStepSchedules(activeRm.steps.length, activeDur.duration, activeDur.unitKey);
  const paceDays = activeRm.steps.length ? Number((activeDur.totalDays / activeRm.steps.length).toFixed(1)) : 0;

  detail.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
      <div>
        <div class="badge-row">
          <span class="tag-pill">${escHtml(activeRm.tag)}</span>
          <span class="tag-pill">📅 ${escHtml(activeDur.detailText)}</span>
          ${paceDays ? `<span class="tag-pill">⚡ ~${paceDays} ngày/chặng</span>` : ""}
        </div>
        <h3 style="margin:6px 0 4px;color:#4E2B15;font-size:22px;">${escHtml(activeRm.name)}</h3>
        <p style="margin:0;color:#725544;font-size:13.5px;">Tick chọn từng chặng sau khi học xong để lưu vào Tổng kết tiến trình!</p>
      </div>
      <div style="font-family:'Baloo 2',sans-serif;font-size:28px;font-weight:800;color:#4E2B15;">${pct}%</div>
    </div>
    <div class="roadmap-timeline">
      ${activeRm.steps
        .map((st, idx) => {
          const checked = activeRm.completedSteps.includes(st.id);
          const slotLabel = st.schedule || autoSlots[idx] || "";
          return `
            <div class="rm-step-row ${checked ? "done" : ""}">
              <div class="rm-step-left">
                <input type="checkbox" class="rm-step-check" data-stepid="${st.id}" ${checked ? "checked" : ""} />
                <div>
                  <strong style="font-size:14.5px;color:#4E2B15;">Chặng ${idx + 1}: ${escHtml(st.title)}${slotLabel ? `<span class="rm-schedule-pill">🗓️ ${escHtml(slotLabel)}</span>` : ""}</strong>
                  <div style="font-size:12px;color:#725544;">Loại: ${st.type === "sql" ? "⚡ Thực hành SQL" : st.type === "custom" ? "📄 Bài giảng tự tải" : "📘 Bài giảng BNQ"} · Thời lượng: ${escHtml(st.est || "45 phút")}</div>
                </div>
              </div>
              <button class="btn-outline-brown btn-sm jump-step-btn" data-type="${st.type}" data-ref="${escHtml(st.ref)}">Mở bài học →</button>
            </div>`;
        })
        .join("")}
    </div>
  `;

  $$(".rm-step-check", detail).forEach((chk) =>
    chk.addEventListener("change", async () => {
      await api("/api/roadmaps/toggle-step", "POST", {
        roadmapId: activeRm.id,
        stepId: chk.dataset.stepid,
        isPreset: activeRm.isPreset,
      });
      loadBootstrap();
    })
  );

  $$(".jump-step-btn", detail).forEach((btn) =>
    btn.addEventListener("click", () => {
      const t = btn.dataset.type;
      const ref = btn.dataset.ref;
      if (t === "sql") {
        STATE.activeSqlChallengeId = ref;
        switchView("sql");
        renderSqlWorkbench();
      } else if (t === "custom") {
        STATE.activeCustomLectureId = ref;
        switchView("lectures");
        $("#tabMyLectures").click();
      } else {
        STATE.activeChapterId = ref;
        switchView("lectures");
        $("#tabBnqLectures").click();
      }
    })
  );
}

function openCustomRoadmapModal() {
  const picker = $("#rmStepPicker");
  const options = [
    ...STATE.chapters.map((c) => ({ id: `pick-${c.id}`, title: `Chương ${c.number}: ${c.title}`, type: "chapter", ref: c.id, est: `${c.hours} tiết` })),
    ...STATE.sqlChallenges.map((s) => ({ id: `pick-${s.id}`, title: `SQL: ${s.title}`, type: "sql", ref: s.id, est: "25 phút" })),
    ...STATE.customLectures.map((l) => ({ id: `pick-${l.id}`, title: `Bài tự tải: ${l.title}`, type: "custom", ref: l.id, est: "30 phút" })),
  ];
  picker.innerHTML = options
    .map(
      (o, i) => `
    <label class="step-pick-item">
      <input type="checkbox" value="${i}" ${i < 3 ? "checked" : ""} />
      <span>${escHtml(o.title)}</span>
      <span class="tag-pill" style="margin-left:auto;font-size:11px;">${escHtml(o.est)}</span>
    </label>`
    )
    .join("");
  picker._options = options;
  $$("input[type='checkbox']", picker).forEach((chk) => chk.addEventListener("change", updateRoadmapSchedulePreview));
  updateRoadmapSchedulePreview();
  $("#customRoadmapModal").classList.remove("hidden");
}

/* ==================== BT & LAB + GROUP ASSIGNMENTS ==================== */
function renderLabs() {
  const groupSection = $("#groupAssignmentsSection");
  const isManager = canManageLectures();
  if (groupSection) {
    if (STATE.groupAssignments.length) {
      groupSection.classList.remove("hidden");
      groupSection.innerHTML = `
        <div class="group-asg-header">
          <div>
            <h3>📌 ${isManager ? "Bài tập bạn/giảng viên đã đẩy cho các nhóm" : "Bài tập giảng viên giao theo nhóm của bạn"} (${STATE.groupAssignments.length})</h3>
            <p>${isManager ? "Sinh viên tham gia đúng nhóm sẽ tự động nhìn thấy toàn bộ các bài tập này." : "Toàn bộ bài tập giảng viên đẩy vào các nhóm bạn đã tham gia đều hiển thị tại đây."}</p>
          </div>
          ${!isManager ? '<button type="button" class="btn-outline-brown btn-sm" id="labsGoToGroupsBtn">💬 Xem nhóm học tập</button>' : ""}
        </div>
        <div class="lab-grid">
          ${STATE.groupAssignments.map((asg) => {
            const submission = STATE.labSubmissions.find((item) => item.lab_id === asg.id);
            return `
              <article class="lab-card group-asg-card">
                <div class="badge-row">
                  <span class="tag-pill group-tag">👥 ${escHtml(asg.group_name || asg.group_id)}</span>
                  <span class="tag-pill">${escHtml(asg.chapter || "Bài tập nhóm")}</span>
                  ${asg.due_date ? `<span class="tag-pill due-tag">⏰ Hạn: ${escHtml(asg.due_date)}</span>` : ""}
                  ${submission ? '<span class="tag-pill done">✅ Đã nộp</span>' : ""}
                </div>
                <h3>${escHtml(asg.title)}</h3>
                <p style="margin:0 0 6px;font-size:12px;color:#725544;">Giảng viên giao: <strong>${escHtml(asg.creator_name || asg.created_by)}</strong> · +${asg.xp || 40} XP</p>
                ${asg.description ? `<p class="lab-prompt-context">${escHtml(asg.description)}</p>` : ""}
                <div class="lab-prompt-question"><strong>Yêu cầu:</strong> ${escHtml(asg.question)}</div>
                ${submission ? `<p class="lab-submitted-time">Nộp lần cuối: ${new Date(submission.submitted_at * 1000).toLocaleString("vi-VN")}</p>` : ""}
                ${submission?.file_name ? `<button type="button" class="lab-submission-download" data-lab-download="${escHtml(asg.id)}">Tải tệp đã nộp: ${escHtml(submission.file_name)}</button>` : ""}
                ${submission?.answer_url ? `<a class="lab-submission-link" href="${escHtml(submission.answer_url)}" target="_blank" rel="noopener noreferrer">Mở liên kết bài làm</a>` : ""}
                <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">
                  ${isManager
                    ? `<button type="button" class="btn-solid-brown btn-sm" data-view-asg-subs="${escHtml(asg.id)}">👁️ Xem bài nộp (${asg.submission_count || 0})</button>
                       <button type="button" class="btn-outline-brown btn-sm" data-del-asg="${escHtml(asg.id)}">🗑️ Xóa</button>`
                    : `<button type="button" class="btn-solid-brown btn-sm lab-submit-btn" data-lab-submit="${escHtml(asg.id)}">${submission ? "Sửa bài nộp" : "Nộp bài"}</button>`}
                </div>
              </article>`;
          }).join("")}
        </div>`;

      const goBtn = $("#labsGoToGroupsBtn", groupSection);
      if (goBtn) goBtn.onclick = () => switchView("chat");
      $$("[data-lab-submit]", groupSection).forEach((button) => {
        button.addEventListener("click", () => openLabSubmission(button.dataset.labSubmit));
      });
      $$("[data-lab-download]", groupSection).forEach((button) => {
        button.addEventListener("click", () => downloadLabSubmission(button.dataset.labDownload));
      });
      $$("[data-view-asg-subs]", groupSection).forEach((button) => {
        button.addEventListener("click", () => openAssignmentSubmissionsModal(button.dataset.viewAsgSubs));
      });
      $$("[data-del-asg]", groupSection).forEach((button) => {
        button.addEventListener("click", () => deleteGroupAssignment(button.dataset.delAsg));
      });
    } else {
      groupSection.classList.add("hidden");
      groupSection.innerHTML = "";
    }
  }

  const container = $("#labExercisesContainer");
  container.innerHTML = STATE.labExercises
    .map((ex) => {
      const submission = STATE.labSubmissions.find((item) => item.lab_id === ex.id);
      return `
        <article class="lab-card">
          <div class="badge-row">
            <span class="tag-pill">${escHtml(ex.chapter)}</span>
            ${submission ? '<span class="tag-pill done">✅ Đã nộp</span>' : ""}
          </div>
          <h3>${escHtml(ex.title)}</h3>
          <p class="lab-prompt-context">${escHtml(ex.description)}</p>
          <div class="lab-prompt-question"><strong>Yêu cầu:</strong> ${escHtml(ex.question)}</div>
          ${submission ? `<p class="lab-submitted-time">Nộp lần cuối: ${new Date(submission.submitted_at * 1000).toLocaleString("vi-VN")}</p>` : ""}
          ${submission?.file_name ? `<button type="button" class="lab-submission-download" data-lab-download="${escHtml(ex.id)}">Tải tệp đã nộp: ${escHtml(submission.file_name)}</button>` : ""}
          ${submission?.answer_url ? `<a class="lab-submission-link" href="${escHtml(submission.answer_url)}" target="_blank" rel="noopener noreferrer">Mở liên kết bài làm</a>` : ""}
          <button class="btn-solid-brown btn-sm lab-submit-btn" data-lab-submit="${escHtml(ex.id)}">${submission ? "Sửa bài nộp" : "Nộp bài"}</button>
        </article>`;
    })
    .join("");

  $$("[data-lab-submit]", container).forEach((button) => {
    button.addEventListener("click", () => openLabSubmission(button.dataset.labSubmit));
  });
  $$("[data-lab-download]", container).forEach((button) => {
    button.addEventListener("click", () => downloadLabSubmission(button.dataset.labDownload));
  });
}

async function openPushAssignmentModal(preselectGroupId = "") {
  if (!canManageLectures()) return showToast("Chỉ giảng viên mới có quyền đẩy bài tập vào nhóm.");
  if (!STATE.chatGroups.length) {
    const res = await api("/api/chat/groups");
    STATE.chatGroups = res.groups || [];
  }
  const sel = $("#asgGroupSelect");
  sel.innerHTML = [
    `<option value="ALL">📢 Tất cả các nhóm (${STATE.chatGroups.length} nhóm)</option>`,
    ...STATE.chatGroups.map((g) => `<option value="${escHtml(g.id)}">👥 ${escHtml(g.name)} (${escHtml(g.invite_code)})</option>`),
  ].join("");
  if (preselectGroupId && STATE.chatGroups.some((g) => g.id === preselectGroupId)) {
    sel.value = preselectGroupId;
  } else if (STATE.chatGroups.length) {
    sel.value = STATE.chatGroups[0].id;
  }
  $("#pushAssignmentModal").classList.remove("hidden");
  $("#asgTitleInput").focus();
}

async function deleteGroupAssignment(asgId) {
  if (!confirm("Xóa bài tập này?")) return;
  const res = await api("/api/assignments/delete", "POST", { id: asgId });
  if (res.ok) {
    showToast("Đã xóa bài tập nhóm.");
    await loadBootstrap();
    if (STATE.currentView === "lecturer") loadLecturerDashboard();
    if (STATE.currentView === "chat" && STATE.activeChatGroupId) loadChatMessages(STATE.activeChatGroupId, false);
  } else {
    showToast(res.error || "Không thể xóa bài tập.");
  }
}

async function openAssignmentSubmissionsModal(asgId) {
  const asg = STATE.groupAssignments.find((item) => item.id === asgId);
  $("#viewSubmissionsTitle").textContent = `📋 Bài nộp: ${asg ? asg.title : asgId}`;
  const body = $("#viewSubmissionsBody");
  body.innerHTML = "<p>Đang tải danh sách bài nộp…</p>";
  $("#viewSubmissionsModal").classList.remove("hidden");

  const res = await api(`/api/assignments/submissions?assignmentId=${encodeURIComponent(asgId)}`);
  if (!res.ok) {
    body.innerHTML = `<p style="color:#991B1B;">${escHtml(res.error || "Không thể tải danh sách bài nộp.")}</p>`;
    return;
  }
  const rows = res.submissions || [];
  if (!rows.length) {
    body.innerHTML = `<p style="color:#725544;">Chưa có sinh viên nào nộp bài cho bài tập này.</p>`;
    return;
  }
  body.innerHTML = rows.map((row) => `
    <div class="submission-review-item">
      <div class="submission-review-head">
        <strong>👤 ${escHtml(row.full_name)} <small>(${escHtml(row.username)})</small></strong>
        <span class="tag-pill">${new Date(row.submitted_at * 1000).toLocaleString("vi-VN")}</span>
      </div>
      ${row.answer_text ? `<div class="submission-review-answer">${escHtml(row.answer_text)}</div>` : ""}
      ${row.answer_url ? `<div><a class="lab-submission-link" href="${escHtml(row.answer_url)}" target="_blank" rel="noopener noreferrer">🔗 ${escHtml(row.answer_url)}</a></div>` : ""}
      ${row.file_name ? `<button type="button" class="lab-submission-download" data-lect-dl-lab="${escHtml(asgId)}" data-lect-dl-user="${escHtml(row.username)}" data-lect-dl-name="${escHtml(row.file_name)}">⬇️ Tải tệp: ${escHtml(row.file_name)}</button>` : ""}
    </div>`).join("");

  $$("[data-lect-dl-lab]", body).forEach((btn) => {
    btn.onclick = async () => {
      try {
        const resp = await fetch(
          `/api/labs/submission-file?labId=${encodeURIComponent(btn.dataset.lectDlLab)}&username=${encodeURIComponent(btn.dataset.lectDlUser)}`,
          { headers: STATE.sessionToken ? { "X-BNQ-Session": STATE.sessionToken } : {} }
        );
        if (!resp.ok) throw new Error("Không thể tải tệp.");
        const blob = await resp.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = btn.dataset.lectDlName || "bai_nop";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (err) {
        showToast(err.message);
      }
    };
  });
}

function openLabSubmission(labId) {
  const exercise =
    STATE.labExercises.find((item) => item.id === labId) ||
    STATE.groupAssignments.find((item) => item.id === labId);
  if (!exercise) return showToast("Không tìm thấy bài tập này.");
  if (!isAuthenticated()) {
    showToast("Đăng nhập bằng tài khoản sinh viên để nộp bài.");
    openAuthModal("login");
    return;
  }
  if (STATE.user?.role !== "student") {
    showToast("Chức năng nộp bài dành cho tài khoản sinh viên.");
    return;
  }
  activeLabSubmissionId = labId;
  const submission = STATE.labSubmissions.find((item) => item.lab_id === labId);
  $("#labSubmissionTitle").textContent = exercise.title;
  $("#labSubmissionPrompt").textContent = `${exercise.description}\n\nYêu cầu: ${exercise.question}`;
  $("#labSubmissionAnswer").value = submission?.answer_text || "";
  const submissionType = submission?.submission_type || (submission?.file_name ? "file" : submission?.answer_url ? "link" : "text");
  const selectedType = $(`input[name="labSubmissionType"][value="${submissionType}"]`);
  if (selectedType) selectedType.checked = true;
  $("#labSubmissionFile").value = "";
  const existingFile = $("#labSubmissionExistingFile");
  existingFile.textContent = submission?.file_name
    ? `Tệp hiện tại: ${submission.file_name}. Nếu không chọn tệp mới, tệp này sẽ được giữ lại.`
    : "";
  existingFile.classList.toggle("hidden", !submission?.file_name);
  $("#labSubmissionUrl").value = submission?.answer_url || "";
  syncLabSubmissionFields();
  $("#submitLabAnswerBtn").textContent = submission ? "Cập nhật bài nộp" : "Gửi bài làm";
  $("#labSubmissionModal").classList.remove("hidden");
  $("#labSubmissionAnswer").focus();
}

function syncLabSubmissionFields() {
  const selected = $('input[name="labSubmissionType"]:checked')?.value || "text";
  $("#labSubmissionFileFields").classList.toggle("hidden", selected !== "file");
  $("#labSubmissionLinkFields").classList.toggle("hidden", selected !== "link");
  $("#labSubmissionAnswer").required = selected === "text";
  $("#labSubmissionFile").required = selected === "file" && !$("#labSubmissionExistingFile").textContent;
  $("#labSubmissionUrl").required = selected === "link";
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Không thể đọc tệp đã chọn."));
    reader.readAsDataURL(file);
  });
}

async function downloadLabSubmission(labId) {
  const submission = STATE.labSubmissions.find((item) => item.lab_id === labId);
  if (!submission?.file_name) return showToast("Không tìm thấy tệp bài nộp.");
  try {
    let blob;
    if (standaloneMode && submission.file_data) {
      blob = await (await fetch(submission.file_data)).blob();
    } else {
      const response = await fetch(`/api/labs/submission-file?labId=${encodeURIComponent(labId)}`, {
        headers: STATE.sessionToken ? { "X-BNQ-Session": STATE.sessionToken } : {},
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Không thể tải tệp bài nộp.");
      }
      blob = await response.blob();
    }
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = submission.file_name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  } catch (error) {
    showToast(`Không thể tải tệp: ${error.message}`);
  }
}

/* ==================== SQL SANDBOX WORKBENCH ==================== */
function renderSqlWorkbench() {
  const list = $("#sqlChallengeList");
  const schemaEl = $("#sqlSchemaViewer");
  const banner = $("#activeSqlChallengeBanner");
  syncSqlTabFromEditor();
  const activeTab = getActiveSqlTab();
  if (activeTab) {
    STATE.activeSqlChallengeId = activeTab.challengeId;
    STATE.activeSqlDb = activeTab.db;
    $("#sqlDbSelect").value = activeTab.db;
    $("#sqlEditor").value = activeTab.sql || "";
  }

  const tabsEl = $("#sqlEditorTabs");
  tabsEl.innerHTML = STATE.sqlTabs.map((tab) => `
    <button class="sql-editor-tab ${tab.id === STATE.activeSqlTabId ? "active" : ""}" type="button" data-sql-tab="${escHtml(tab.id)}">${escHtml(tab.label)}</button>
  `).join("");
  $$("[data-sql-tab]", tabsEl).forEach((button) => {
    button.onclick = () => {
      syncSqlTabFromEditor();
      const tab = STATE.sqlTabs.find((item) => item.id === button.dataset.sqlTab);
      if (!tab) return;
      STATE.activeSqlTabId = tab.id;
      STATE.activeSqlChallengeId = tab.challengeId;
      STATE.activeSqlDb = tab.db;
      $("#sqlEditor").value = tab.sql || "";
      renderSqlWorkbench();
    };
  });
  $("#sqlDbSelect").value = STATE.activeSqlDb;

  list.innerHTML = STATE.sqlChallenges
    .map((ch) => {
      const solved = isDone("sql", ch.id);
      return `
        <button class="sql-ch-item ${ch.id === STATE.activeSqlChallengeId ? "active" : ""} ${solved ? "solved" : ""}" data-sqlid="${ch.id}">
          <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:700;color:#725544;">
            <span>${escHtml(ch.db)} · ${escHtml(ch.difficulty)}</span>
            <span>${solved ? "✅ Đạt" : `+${ch.xp} XP`}</span>
          </div>
          <div style="font-weight:700;font-size:13.5px;color:#4E2B15;margin-top:3px;">${escHtml(ch.title)}</div>
        </button>`;
    })
    .join("");

  $$("[data-sqlid]", list).forEach((b) =>
    b.addEventListener("click", () => {
      const ch = STATE.sqlChallenges.find((c) => c.id === b.dataset.sqlid);
      if (ch) {
        STATE.activeSqlChallengeId = ch.id;
        STATE.activeSqlDb = ch.db;
        $("#sqlDbSelect").value = ch.db;
        $("#sqlEditor").value = "";
        const tab = getActiveSqlTab();
        if (tab) {
          tab.challengeId = ch.id;
          tab.db = ch.db;
          tab.sql = "";
        }
        renderSqlWorkbench();
        $("#sqlEditor").focus();
      }
    })
  );

  const tables = STATE.schemas[STATE.activeSqlDb] || [];
  schemaEl.innerHTML = tables
    .map(
      (t) => `
      <div style="border:1px solid #E4D5C1;border-radius:10px;padding:9px;background:#fff;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="color:#4E2B15;font-size:13px;">📋 ${escHtml(t.name)}</strong>
          <button class="diag-btn preview-tbl-btn" data-tname="${escHtml(t.name)}">Xem dòng</button>
        </div>
        <div style="font-size:11.5px;color:#725544;margin-top:4px;">
          ${t.columns.map((c) => `${c.pk ? "🔑 " : ""}<code>${escHtml(c.name)}</code>`).join(" · ")}
        </div>
      </div>`
    )
    .join("");

  $$(".preview-tbl-btn", schemaEl).forEach((b) =>
    b.addEventListener("click", () => {
      $("#sqlEditor").value = `SELECT * FROM ${b.dataset.tname};`;
      runSqlQuery();
    })
  );

  const activeCh = STATE.sqlChallenges.find((c) => c.id === STATE.activeSqlChallengeId);
  if (activeCh) {
    banner.innerHTML = `
      <div class="badge-row">
        <span class="tag-pill">CSDL: ${escHtml(activeCh.db)}</span>
        <span class="tag-pill">${escHtml(activeCh.difficulty)} · +${activeCh.xp} XP</span>
        ${isDone("sql", activeCh.id) ? '<span class="tag-pill done">✅ Đã vượt qua</span>' : ""}
      </div>
      <h3 style="margin:4px 0;color:#4E2B15;font-size:16.5px;">${escHtml(activeCh.title)}</h3>
      <p style="margin:0;font-size:13.5px;color:#523828;">${mdInline(activeCh.prompt)}</p>`;
  } else {
    banner.innerHTML = `
      <div class="badge-row"><span class="tag-pill">Truy vấn riêng</span><span class="tag-pill">CSDL: ${escHtml(STATE.activeSqlDb)}</span></div>
      <h3 style="margin:4px 0;color:#4E2B15;font-size:16.5px;">Không gian truy vấn SQL</h3>
      <p style="margin:0;font-size:13.5px;color:#523828;">Viết và chạy câu lệnh trên bộ dữ liệu mẫu đang chọn.</p>`;
  }
  renderSqlLineNumbers();
}

function getActiveSqlTab() {
  return STATE.sqlTabs.find((tab) => tab.id === STATE.activeSqlTabId);
}

function syncSqlTabFromEditor() {
  const tab = getActiveSqlTab();
  const editor = $("#sqlEditor");
  if (!tab || !editor) return;
  tab.sql = editor.value;
  tab.challengeId = STATE.activeSqlChallengeId;
  tab.db = $("#sqlDbSelect")?.value || STATE.activeSqlDb;
}

function renderSqlLineNumbers() {
  const editor = $("#sqlEditor");
  const lineNumbers = $("#sqlLineNumbers");
  if (!editor || !lineNumbers) return;
  const count = editor.value.split("\n").length;
  lineNumbers.textContent = Array.from({ length: count }, (_, index) => index + 1).join("\n");
  lineNumbers.scrollTop = editor.scrollTop;
}

async function runSqlQuery() {
  syncSqlTabFromEditor();
  renderSqlLineNumbers();
  const sql = $("#sqlEditor").value;
  const db = $("#sqlDbSelect").value;
  const ch = STATE.sqlChallenges.find((c) => c.id === STATE.activeSqlChallengeId);
  const challengeId = ch && ch.db === db ? ch.id : "";

  const box = $("#sqlResultBox");
  if (!sql.trim()) {
    box.textContent = "Hãy nhập truy vấn SQL.";
    return;
  }
  box.textContent = "Đang chạy truy vấn…";
  const res = await api("/api/sql/run", "POST", { db, sql, challengeId });
  if (!res.ok) {
    const error = res.error || "Không nhận được kết quả.";
    const hint = /syntax error/i.test(error) ? "Kiểm tra từ khóa và dấu câu gần vị trí báo lỗi. " : "";
    box.textContent = "❌ Lỗi SQL: " + hint + error;
    return;
  }

  let html = `<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;font-size:12.5px;font-weight:700;color:#4E2B15;">
    <span>✅ Thành công · ${res.rowCount} dòng · ${res.elapsedMs} ms</span>
    ${res.note ? `<span class="tag-pill">${escHtml(res.note)}</span>` : ""}
  </div>`;

  if (res.gradeMsg) {
    html += `<div style="margin-top:8px;padding:10px 12px;border-radius:10px;font-weight:700;font-size:13px;background:${res.passed ? "#DCFCE7" : "#FEF3C7"};color:${res.passed ? "#14532D" : "#92400E"};">${res.passed ? "🎉 " : "🧐 "}${escHtml(res.gradeMsg)}</div>`;
  }

  if (res.columns && res.columns.length) {
    html += `<table class="data-table"><thead><tr>${res.columns.map((c) => `<th>${escHtml(c)}</th>`).join("")}</tr></thead>
      <tbody>${res.rows.map((r) => `<tr>${r.map((v) => `<td>${v === null ? "<em>NULL</em>" : escHtml(v)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  } else {
    html += `<p style="margin:8px 0 0;font-size:13px;">Lệnh thực thi thành công (${res.affected} dòng bị ảnh hưởng).</p>`;
  }
  box.innerHTML = html;

  if (res.passed) {
    loadBootstrap();
  }
}

/* ==================== PROGRESS SUMMARY ("Tổng kết") ==================== */
function renderSummary() {
  const root = $("#summaryDashboard");
  if (!root) return;
  if (!STATE.chapters.length) {
    root.textContent = "Chưa có học liệu để tổng kết.";
    return;
  }

  const chDone = STATE.progress.filter((p) => p.item_type === "chapter").length;
  const quizDone = STATE.progress.filter((p) => p.item_type === "quiz");
  const sqlDone = STATE.progress.filter((p) => p.item_type === "sql").length;
  const labDone = STATE.progress.filter((p) => p.item_type === "lab").length;
  const customDone = STATE.progress.filter((p) => p.item_type === "custom_lecture").length;

  const totalUnits = STATE.chapters.length + STATE.sqlChallenges.length + STATE.labExercises.length;
  const completedUnits = chDone + sqlDone + labDone;
  const overallPct = Math.round((completedUnits / Math.max(1, totalUnits)) * 100);

  const avgQuiz = quizDone.length ? Math.round(quizDone.reduce((a, b) => a + (b.score || 100), 0) / quizDone.length) : 0;
  // Estimate QT score on 10-point scale from BNQ syllabus
  const estQT = Math.min(10, Number(((overallPct * 0.07) + (avgQuiz * 0.03)).toFixed(1)));
  const nextCh = STATE.chapters.find((c) => !isDone("chapter", c.id)) || STATE.chapters[0];

  root.innerHTML = `
    <div class="summary-cards">
      <div class="kpi-card">
        <div class="kpi-val">${overallPct}%</div>
        <div class="kpi-label">Tiến độ tổng thể (${completedUnits}/${totalUnits} mục)</div>
        <div class="progress-track" style="margin-top:8px;"><div class="progress-fill" style="width:${overallPct}%"></div></div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${chDone}/${STATE.chapters.length}</div>
        <div class="kpi-label">Chương BNQ đã hoàn thành (+ ${customDone} bài tự tải)</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${sqlDone}/${STATE.sqlChallenges.length}</div>
        <div class="kpi-label">Thử thách SQL Sandbox đã giải</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-val">${estQT} / 10</div>
        <div class="kpi-label">Ước tính Điểm Quá trình (QT × 0.5)</div>
      </div>
    </div>

    <div class="summary-split">
      <div class="summary-panel">
        <h3 style="margin:0 0 14px;color:#4E2B15;">📈 Mức độ nắm vững từng Chương (Đề cương 45 tiết)</h3>
        <div style="display:flex;flex-direction:column;gap:12px;">
          ${STATE.chapters
            .map((ch) => {
              const cDone = isDone("chapter", ch.id) ? 60 : 0;
              const qRow = quizDone.find((q) => q.item_id === ch.id);
              const qPart = qRow ? Math.round((qRow.score || 100) * 0.4) : 0;
              const chPct = Math.min(100, cDone + qPart);
              return `
                <div>
                  <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:4px;">
                    <span>Chương ${ch.number}: ${escHtml(ch.title)}</span>
                    <span>${chPct}%</span>
                  </div>
                  <div class="progress-track"><div class="progress-fill" style="width:${chPct}%"></div></div>
                </div>`;
            })
            .join("")}
        </div>
      </div>

      <div class="summary-panel">
        <h3 style="margin:0 0 12px;color:#4E2B15;">🎯 Gợi ý Bước học tiếp theo</h3>
        <div style="background:#FFF9EE;border:1.5px solid #EAD7B7;border-radius:14px;padding:14px;margin-bottom:14px;">
          <strong style="color:#4E2B15;">Tiếp tục: Chương ${nextCh.number} — ${escHtml(nextCh.title)}</strong>
          <p style="font-size:13px;color:#725544;margin:6px 0 10px;">${escHtml(nextCh.summary)}</p>
          <button class="btn-solid-brown btn-sm" id="summaryGoNextBtn">Học ngay Chương ${nextCh.number} →</button>
        </div>
        <h4 style="margin:0 0 8px;color:#4E2B15;font-size:14.5px;">🧮 Công thức đánh giá môn CSDL (Slide 8 Ch.1):</h4>
        <div style="background:#F3E9D8;padding:10px 12px;border-radius:10px;font-size:13px;">
          <strong>Điểm môn học = QT × 0.5 + Thi Vấn đáp × 0.5</strong><br/>
          Điểm QT hiện tại ước tính: <strong>${estQT}</strong> · Tổng XP: <strong>${STATE.user ? STATE.user.xp : 0}</strong>
        </div>
      </div>
    </div>
  `;

  $("#summaryGoNextBtn").onclick = () => {
    STATE.activeChapterId = nextCh.id;
    switchView("lectures");
    $("#tabBnqLectures").click();
  };
}

/* ==================== GROUP CHAT ==================== */
async function loadChatGroups(alsoMessages = true) {
  const res = await api("/api/chat/groups");
  STATE.chatGroups = res.groups || [];
  if (!STATE.chatGroups.some((g) => g.id === STATE.activeChatGroupId) && STATE.chatGroups.length) {
    STATE.activeChatGroupId = STATE.chatGroups[0].id;
  }
  renderChatGroups();
  if (alsoMessages && STATE.activeChatGroupId) {
    loadChatMessages(STATE.activeChatGroupId, true);
  }
}

function renderChatGroups() {
  const list = $("#chatGroupsList");
  list.innerHTML = STATE.chatGroups
    .map(
      (g) => `
      <button class="chat-group-item ${g.id === STATE.activeChatGroupId ? "active" : ""}" data-gid="${g.id}">
        <div style="display:flex;justify-content:space-between;font-size:11px;opacity:0.85;font-weight:700;">
          <span>${escHtml(g.topic)}</span>
          <span>👥 ${g.member_count}</span>
        </div>
        <div style="font-weight:700;font-size:14px;margin:3px 0;">${escHtml(g.name)}</div>
        <div style="font-size:11px;opacity:0.8;">Mã mời: <strong>${escHtml(g.invite_code)}</strong></div>
      </button>`
    )
    .join("");

  $$("[data-gid]", list).forEach((b) =>
    b.addEventListener("click", () => {
      STATE.activeChatGroupId = b.dataset.gid;
      renderChatGroups();
      loadChatMessages(STATE.activeChatGroupId, true);
    })
  );
}

async function loadChatMessages(groupId, scrollBottom = true) {
  const grp = STATE.chatGroups.find((g) => g.id === groupId);
  const isManager = canManageLectures();
  if (grp) {
    $("#chatRoomHeader").innerHTML = `
      <div>
        <strong style="font-size:16px;color:#4E2B15;">${escHtml(grp.name)}</strong>
        <div style="font-size:12px;color:#725544;">${escHtml(grp.description)} · 👥 ${grp.member_count} thành viên</div>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
        ${isManager ? `<button class="btn-solid-brown btn-sm" id="chatPushAsgBtn" type="button">📤 Đẩy bài tập</button>` : ""}
        <span class="tag-pill">Mã mời: <strong>${escHtml(grp.invite_code)}</strong></span>
        <button class="btn-outline-brown btn-sm" id="copyInviteBtn">📋 Copy mã</button>
      </div>`;
    $("#copyInviteBtn").onclick = () => {
      navigator.clipboard?.writeText(grp.invite_code);
      showToast(`Đã sao chép mã mời nhóm: ${grp.invite_code}`);
    };
    const pushBtn = $("#chatPushAsgBtn");
    if (pushBtn) pushBtn.onclick = () => openPushAssignmentModal(groupId);
  }

  // Load assignments for this group
  const asgStrip = $("#chatRoomAssignments");
  if (asgStrip) {
    const asgRes = await api(`/api/assignments/list?groupId=${encodeURIComponent(groupId)}`);
    const asgItems = asgRes.assignments || [];
    if (!asgRes.joined && !isManager) {
      asgStrip.classList.remove("hidden");
      asgStrip.innerHTML = `
        <div class="chat-join-prompt">
          <span>🔒 Bạn chưa tham gia nhóm này. Tham gia ngay để xem và nộp toàn bộ bài tập giảng viên đã đẩy!</span>
          <button type="button" class="btn-solid-brown btn-sm" id="joinActiveGroupBtn">➕ Tham gia nhóm ngay</button>
        </div>`;
      $("#joinActiveGroupBtn").onclick = async () => {
        const jRes = await api("/api/chat/join", "POST", { groupId });
        if (jRes.ok) {
          const extra = jRes.assignmentsCount > 0 ? ` Đã mở khóa ${jRes.assignmentsCount} bài tập của nhóm!` : "";
          showToast(`🎉 Đã tham gia nhóm "${jRes.name}"!${extra}`);
          await loadBootstrap();
          await loadChatGroups(true);
        }
      };
    } else if (asgItems.length) {
      asgStrip.classList.remove("hidden");
      asgStrip.innerHTML = `
        <div class="chat-asg-strip-head">
          <span>📋 Bài tập của nhóm này (${asgItems.length})</span>
          <button type="button" class="btn-outline-brown btn-sm" id="chatOpenAllLabsBtn">Xem tất cả trong mục Bài tập →</button>
        </div>
        <div class="chat-asg-list">
          ${asgItems.map((asg) => {
            const sub = STATE.labSubmissions.find((s) => s.lab_id === asg.id);
            return `
              <div class="chat-asg-item">
                <div class="chat-asg-item-info">
                  <strong>${escHtml(asg.title)} ${sub ? "✅" : ""}</strong>
                  <span>GV ${escHtml(asg.creator_name || asg.created_by)}${asg.due_date ? ` · Hạn: ${escHtml(asg.due_date)}` : ""} · +${asg.xp || 40} XP</span>
                </div>
                ${isManager
                  ? `<button type="button" class="btn-outline-brown btn-sm" data-chat-asg-subs="${escHtml(asg.id)}">👁️ Bài nộp (${asg.submission_count || 0})</button>`
                  : `<button type="button" class="btn-solid-brown btn-sm" data-chat-asg-open="${escHtml(asg.id)}">${sub ? "Sửa bài nộp" : "📝 Nộp bài"}</button>`}
              </div>`;
          }).join("")}
        </div>`;
      $("#chatOpenAllLabsBtn").onclick = () => switchView("lab");
      $$("[data-chat-asg-open]", asgStrip).forEach((b) => {
        b.onclick = () => openLabSubmission(b.dataset.chatAsgOpen);
      });
      $$("[data-chat-asg-subs]", asgStrip).forEach((b) => {
        b.onclick = () => openAssignmentSubmissionsModal(b.dataset.chatAsgSubs);
      });
    } else {
      asgStrip.classList.add("hidden");
      asgStrip.innerHTML = "";
    }
  }

  const res = await api(`/api/chat/messages?groupId=${encodeURIComponent(groupId)}`);
  const feed = $("#chatMessagesFeed");
  feed.innerHTML = (res.messages || [])
    .map((m) => {
      const mine = m.username === STATE.username;
      const isBot = m.msgType === "bot";
      let attHtml = "";
      if (m.msgType === "sql" && m.attachment?.sql) {
        attHtml = `<div class="msg-attachment">
          <div>${escHtml(m.attachment.sql)}</div>
          <button class="diag-btn open-chat-sql" data-db="${escHtml(m.attachment.db || "QLHangHoa")}" data-sql="${escHtml(m.attachment.sql)}" style="margin-top:6px;">⚡ Chạy thử SQL này</button>
        </div>`;
      } else if (m.msgType === "lecture" && m.attachment?.chapterId) {
        attHtml = `<div style="margin-top:6px;"><button class="diag-btn open-chat-lec" data-ch="${escHtml(m.attachment.chapterId)}">📘 Mở ${escHtml(m.attachment.label)}</button></div>`;
      } else if (m.msgType === "assignment" && m.attachment?.assignmentId) {
        attHtml = `<div class="msg-assignment-card">
          <div style="font-weight:700;font-size:13px;">📝 ${escHtml(m.attachment.title || "Bài tập nhóm")}</div>
          <div style="font-size:11.5px;color:#725544;margin:2px 0 6px;">${escHtml(m.attachment.chapter || "Bài tập nhóm")}${m.attachment.dueDate ? ` · Hạn nộp: ${escHtml(m.attachment.dueDate)}` : ""}</div>
          <button class="diag-btn open-chat-asg" data-asgid="${escHtml(m.attachment.assignmentId)}">${isManager ? "👁️ Xem bài nộp" : "📝 Mở & Nộp bài tập"}</button>
        </div>`;
      }
      return `
        <div class="msg-bubble ${mine ? "mine" : ""} ${isBot ? "bot" : ""}">
          <div class="msg-meta"><span>${escHtml(m.senderName)}</span></div>
          <div class="msg-text">${mdInline(m.content)}</div>
          ${attHtml}
        </div>`;
    })
    .join("");

  $$(".open-chat-asg", feed).forEach((b) =>
    b.addEventListener("click", () => {
      if (isManager) openAssignmentSubmissionsModal(b.dataset.asgid);
      else openLabSubmission(b.dataset.asgid);
    })
  );

  $$(".open-chat-sql", feed).forEach((b) =>
    b.addEventListener("click", () => {
      STATE.activeSqlDb = b.dataset.db;
      $("#sqlDbSelect").value = b.dataset.db;
      $("#sqlEditor").value = b.dataset.sql;
      switchView("sql");
      runSqlQuery();
    })
  );
  $$(".open-chat-lec", feed).forEach((b) =>
    b.addEventListener("click", () => {
      STATE.activeChapterId = b.dataset.ch;
      switchView("lectures");
      $("#tabBnqLectures").click();
    })
  );

  if (scrollBottom) feed.scrollTop = feed.scrollHeight;
}

/* ==================== LEADERBOARD ==================== */
async function loadLeaderboard() {
  const res = await api("/api/leaderboard");
  const rows = res.leaderboard || [];
  $("#leaderboardContainer").innerHTML = `
    <table class="data-table">
      <thead><tr><th>Hạng</th><th>Học viên</th><th>Số chương xong</th><th>Bài SQL xong</th><th>Chuỗi ngày</th><th>Tổng XP</th></tr></thead>
      <tbody>
        ${rows
          .map(
            (r, i) => `
          <tr style="${r.username === STATE.username ? "background:#FEF3C7;font-weight:700;" : ""}">
            <td>${i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`}</td>
            <td>${escHtml(r.full_name)} ${r.username === STATE.username ? "(Bạn)" : ""}</td>
            <td>${r.chapters_done}/${STATE.chapters.length}</td>
            <td>${r.sql_done}/${STATE.sqlChallenges.length}</td>
            <td>🔥 ${r.streak}</td>
            <td><strong>${r.xp} XP</strong></td>
          </tr>`
          )
          .join("")}
      </tbody>
    </table>`;
}

/* ==================== EVENT WIRING ==================== */
function bindGlobalEvents() {
  document.addEventListener("visibilitychange", syncActiveLessonStudy);
  window.addEventListener("pagehide", pauseActiveLessonStudyTimer);

  $("#toggleGlobalMenu").onclick = () => {
    const menu = $("#mainFeatureMenu");
    const isExpanded = $("#toggleGlobalMenu").getAttribute("aria-expanded") === "true";
    menu.classList.toggle("menu-collapsed", isExpanded);
    $("#toggleGlobalMenu").setAttribute("aria-expanded", String(!isExpanded));
    $("#toggleGlobalMenu").setAttribute("aria-label", isExpanded ? "Mở thanh chức năng" : "Đóng thanh chức năng");
  };

  $$("[data-nav]").forEach((el) =>
    el.addEventListener("click", (e) => {
      e.preventDefault();
      switchView(el.dataset.nav);
      if (el.closest("#studentSidebarNav")) {
        $("#studentSidebarNav").classList.add("hidden");
        $("#toggleStudentMenu").setAttribute("aria-expanded", "false");
        $("#toggleStudentMenu").setAttribute("aria-label", "Mở thanh chức năng");
      }
      $("#mainFeatureMenu").classList.add("menu-collapsed");
      $("#toggleGlobalMenu").setAttribute("aria-expanded", "false");
      $("#toggleGlobalMenu").setAttribute("aria-label", "Mở thanh chức năng");
    })
  );

  $("#toggleStudentMenu").onclick = () => {
    const menu = $("#studentSidebarNav");
    const isExpanded = $("#toggleStudentMenu").getAttribute("aria-expanded") === "true";
    menu.classList.toggle("hidden", isExpanded);
    $("#toggleStudentMenu").setAttribute("aria-expanded", String(!isExpanded));
    $("#toggleStudentMenu").setAttribute("aria-label", isExpanded ? "Mở thanh chức năng" : "Đóng thanh chức năng");
  };

  $("#profileForm").onsubmit = async (e) => {
    e.preventDefault();
    const fullName = $("#profileFullName").value.trim();
    const email = $("#profileEmail").value.trim();
    if (!fullName) return showToast("Hãy nhập họ và tên.");
    if (!$("#profileEmail").checkValidity()) return showToast("Hãy nhập địa chỉ email hợp lệ.");

    const button = $("#saveProfileBtn");
    button.disabled = true;
    try {
      const result = await api("/api/profile/update", "POST", { fullName, email });
      if (!result.ok || !result.user) {
        showToast(result.error || "Không thể cập nhật thông tin cá nhân.");
        return;
      }
      STATE.user = { ...STATE.user, ...result.user };
      renderProfile();
      renderNavAuth();
      renderStudentDashboard();
      showToast("Đã cập nhật thông tin cá nhân.");
    } catch (error) {
      showToast(`Không thể cập nhật thông tin: ${error.message}`);
    } finally {
      button.disabled = false;
    }
  };

  // Global search
  const searchInput = $("#globalSearchInput");
  const dropdown = $("#searchDropdown");
  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      dropdown.classList.add("hidden");
      return;
    }
    const hits = [];
    STATE.chapters.forEach((ch) => {
      if (ch.title.toLowerCase().includes(q) || ch.summary.toLowerCase().includes(q)) {
        hits.push({ title: `Chương ${ch.number}: ${ch.title}`, sub: "Bài giảng BNQ", act: () => { STATE.activeChapterId = ch.id; switchView("lectures"); $("#tabBnqLectures").click(); } });
      }
      ch.sections.forEach((s) => {
        if (s.title.toLowerCase().includes(q) || s.explanation.join(" ").toLowerCase().includes(q)) {
          hits.push({ title: s.title, sub: `Chương ${ch.number}`, act: () => { STATE.activeChapterId = ch.id; switchView("lectures"); $("#tabBnqLectures").click(); } });
        }
      });
    });
    STATE.customLectures.forEach((l) => {
      if (l.title.toLowerCase().includes(q) || l.rawText.toLowerCase().includes(q)) {
        hits.push({
          title: l.title,
          sub: canManageLectures() ? "Bài giảng của tôi" : "Bài giảng giảng viên",
          act: () => { STATE.activeCustomLectureId = l.id; switchView("lectures"); $("#tabMyLectures").click(); },
        });
      }
    });
    STATE.sqlChallenges.forEach((s) => {
      if (s.title.toLowerCase().includes(q) || s.prompt.toLowerCase().includes(q)) {
        hits.push({ title: s.title, sub: `SQL Sandbox (${s.db})`, act: () => { STATE.activeSqlChallengeId = s.id; switchView("sql"); } });
      }
    });

    if (!hits.length) {
      dropdown.innerHTML = `<div class="search-item"><span>Không tìm thấy kết quả phù hợp.</span></div>`;
    } else {
      dropdown.innerHTML = hits
        .slice(0, 8)
        .map((h, i) => `<div class="search-item" data-hi="${i}"><strong>${escHtml(h.title)}</strong><span>${escHtml(h.sub)}</span></div>`)
        .join("");
      $$(".search-item", dropdown).forEach((el) =>
        el.addEventListener("click", () => {
          hits[Number(el.dataset.hi)].act();
          dropdown.classList.add("hidden");
        })
      );
    }
    dropdown.classList.remove("hidden");
  });
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".nav-search-wrap")) dropdown.classList.add("hidden");
  });

  // Lecture sub-tabs
  $("#tabBnqLectures").onclick = () => {
    pauseActiveLessonStudyTimer();
    $("#tabBnqLectures").classList.add("active");
    $("#tabMyLectures").classList.remove("active");
    $("#panelBnqLectures").classList.remove("hidden");
    $("#panelMyLectures").classList.add("hidden");
    renderLectures();
  };
  $("#tabMyLectures").onclick = () => {
    pauseActiveLessonStudyTimer();
    $("#tabMyLectures").classList.add("active");
    $("#tabBnqLectures").classList.remove("active");
    $("#panelMyLectures").classList.remove("hidden");
    $("#panelBnqLectures").classList.add("hidden");
    renderMyLectures();
  };
  const openUploadLectures = () => {
    if (!canManageLectures()) return showToast("Chỉ giảng viên mới có quyền tải bài giảng lên.");
    switchView("lectures");
    $("#tabMyLectures").click();
    $("#mainFeatureMenu").classList.add("menu-collapsed");
    $("#toggleGlobalMenu").setAttribute("aria-expanded", "false");
    $("#toggleGlobalMenu").setAttribute("aria-label", "Mở thanh chức năng");
  };
  $("#quickUploadTrigger").onclick = openUploadLectures;
  const menuUploadBtn = $("#menuUploadLectureBtn");
  if (menuUploadBtn) menuUploadBtn.onclick = openUploadLectures;

  // Upload Lecture events
  $("#pickLectureFileBtn").onclick = () => {
    if (!canManageLectures()) return showToast("Chỉ giảng viên mới có quyền tải bài giảng lên.");
    $("#lectureFileInput").click();
  };
  $("#lectureFileInput").onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleLectureUpload(file.name, reader.result);
    reader.readAsDataURL(file);
  };
  const dropzone = $("#lectureDropzone");
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("dragover"); });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => handleLectureUpload(file.name, reader.result);
    reader.readAsDataURL(file);
  });

  $("#openPasteLectureBtn").onclick = () => {
    if (!canManageLectures()) return showToast("Chỉ giảng viên mới có quyền tải bài giảng lên.");
    $("#pasteLectureModal").classList.remove("hidden");
  };
  $("#closePasteModal").onclick = $("#cancelPasteModal").onclick = () => $("#pasteLectureModal").classList.add("hidden");
  $("#pasteLectureForm").onsubmit = async (e) => {
    e.preventDefault();
    const saved = await handleLectureUpload("ghi_chu_ca_nhan.md", "", $("#pasteLecBody").value, $("#pasteLecTitle").value);
    if (!saved) return;
    $("#pasteLectureModal").classList.add("hidden");
    $("#pasteLectureForm").reset();
  };

  $("#closeLabSubmissionModal").onclick = $("#cancelLabSubmission").onclick = () => {
    $("#labSubmissionModal").classList.add("hidden");
  };
  $("#labSubmissionModal").addEventListener("click", (e) => {
    if (e.target === $("#labSubmissionModal")) $("#labSubmissionModal").classList.add("hidden");
  });
  $$('input[name="labSubmissionType"]').forEach((input) => {
    input.addEventListener("change", syncLabSubmissionFields);
  });
  $("#labSubmissionForm").onsubmit = async (e) => {
    e.preventDefault();
    const answerText = $("#labSubmissionAnswer").value.trim();
    const submissionType = $('input[name="labSubmissionType"]:checked')?.value || "text";
    const file = $("#labSubmissionFile").files[0];
    const answerUrl = $("#labSubmissionUrl").value.trim();
    const currentSubmission = STATE.labSubmissions.find((item) => item.lab_id === activeLabSubmissionId);
    if (submissionType === "text" && !answerText) {
      return showToast("Hãy nhập nội dung bài làm trước khi nộp.");
    }
    if (submissionType === "file" && !file && !currentSubmission?.file_name) {
      return showToast("Hãy chọn tệp bài làm trước khi nộp.");
    }
    if (file && file.size > 2 * 1024 * 1024) {
      return showToast("Tệp bài làm không được vượt quá 2 MB.");
    }
    if (submissionType === "link") {
      if (!$("#labSubmissionUrl").checkValidity() || !answerUrl) {
        return showToast("Hãy nhập liên kết hợp lệ bắt đầu bằng http:// hoặc https://.");
      }
      const protocol = new URL(answerUrl).protocol;
      if (protocol !== "http:" && protocol !== "https:") {
        return showToast("Liên kết bài làm chỉ được dùng http:// hoặc https://.");
      }
    }
    const submitButton = $("#submitLabAnswerBtn");
    submitButton.disabled = true;
    try {
      const fileDataBase64 = file ? await readFileAsDataUrl(file) : "";
      const res = await api("/api/labs/submit", "POST", {
        labId: activeLabSubmissionId,
        submissionType,
        answerText,
        answerUrl: submissionType === "link" ? answerUrl : "",
        fileName: file?.name || "",
        fileDataBase64,
        keepExistingFile: submissionType === "file" && !file && Boolean(currentSubmission?.file_name),
      });
      if (!res.ok) {
        showToast(res.error || "Không thể nộp bài. Vui lòng thử lại.");
        return;
      }
      STATE.labSubmissions = [
        ...STATE.labSubmissions.filter((item) => item.lab_id !== res.submission.lab_id),
        res.submission,
      ];
      $("#labSubmissionModal").classList.add("hidden");
      renderLabs();
      showToast("Đã ghi nhận bài nộp của bạn.");
    } catch (error) {
      showToast(`Không thể nộp bài: ${error.message}`);
    } finally {
      submitButton.disabled = false;
    }
  };

  $("#loadSampleLectureBtn").onclick = () => {
    const sampleMd = `# 1. Ôn tập Trigger & Stored Procedure trong SQL Server\n- Stored Procedure: Thủ tục lưu trữ giúp đóng gói nhiều câu lệnh SQL để tái sử dụng.\n- Trigger: Khối lệnh tự động kích hoạt khi xảy ra sự kiện INSERT, UPDATE hoặc DELETE trên bảng.\n- Lưu ý: Bảng ảo INSERTED và DELETED dùng để kiểm tra ràng buộc toàn vẹn phức tạp.\n\n# 2. Chỉ mục (Index) tăng tốc truy vấn\n- Clustered Index: Sắp xếp vật lý dữ liệu của bảng theo khóa chính.\n- Non-Clustered Index: Tạo cây B-Tree trỏ tới vị trí bản ghi để tăng tốc SELECT WHERE.\n\`\`\`sql\nCREATE INDEX idx_khach_diachi ON KHACH(diachi);\n\`\`\``;
    handleLectureUpload("on_tap_trigger_index.md", "", sampleMd, "Ghi chú mẫu: Trigger & Index nâng cao");
  };

  // Auth Modal
  $("#closeAuthModal").onclick = () => $("#authModal").classList.add("hidden");
  $("#continueAsGuestBtn").onclick = continueAsGuest;
  $("#modalTabLogin").onclick = () => { authModalMode = "login"; syncAuthModalUI(); };
  $("#modalTabRegister").onclick = () => { authModalMode = "register"; syncAuthModalUI(); };
  $("#modalRememberAccount").onchange = () => {
    if (!$("#modalRememberAccount").checked) updateRememberedAccount("", false);
    else localStorage.setItem("bnq_remember_account", "true");
  };
  $$("#authModal .oauth-btn").forEach((b) =>
    b.addEventListener("click", () => loginOAuth(b.dataset.oauth, $("#modalRememberAccount").checked))
  );
  $("#modalAuthForm").onsubmit = async (e) => {
    e.preventDefault();
    const mode = authModalMode;
    const url = mode === "register" ? "/api/auth/register" : "/api/auth/login";
    const res = await api(url, "POST", {
      username: $("#modalAuthUsername").value,
      email: $("#modalAuthEmail").value,
      password: $("#modalAuthPassword").value,
      fullName: $("#modalAuthUsername").value,
      role: mode === "register" ? $("#modalAuthRole").value : undefined,
    });
    if (res.ok) {
      pauseActiveLessonStudyTimer();
      STATE.username = res.user.username;
      STATE.sessionToken = res.sessionToken || "";
      localStorage.setItem("bnq_user", STATE.username);
      if (STATE.sessionToken) localStorage.setItem("bnq_session", STATE.sessionToken);
      updateRememberedAccount(STATE.username, $("#modalRememberAccount").checked);
      $("#authModal").classList.add("hidden");
      showToast(mode === "register" ? "🎉 Đăng ký tài khoản thành công!" : "🎉 Đăng nhập thành công!");
      loadBootstrap();
    } else {
      const err = $("#modalAuthError");
      err.textContent = res.error || "Có lỗi xảy ra.";
      err.classList.remove("hidden");
    }
  };

  // Custom Roadmap Modal (Day/Week/Month/Year)
  $("#openCustomRoadmapBtn").onclick = openCustomRoadmapModal;
  $("#closeRoadmapModal").onclick = $("#cancelRoadmapModal").onclick = () => $("#customRoadmapModal").classList.add("hidden");
  $$(".rm-preset-chip", $("#rmDurationPresets")).forEach((chip) => {
    chip.onclick = () => {
      $("#rmUnitSelect").value = chip.dataset.unit;
      $("#rmDurationInput").value = chip.dataset.dur;
      updateRoadmapSchedulePreview();
    };
  });
  $("#rmDurationInput").addEventListener("input", updateRoadmapSchedulePreview);
  $("#rmUnitSelect").addEventListener("change", () => {
    const meta = ROADMAP_UNITS[$("#rmUnitSelect").value] || ROADMAP_UNITS.week;
    $("#rmDurationInput").max = String(meta.max);
    if (Number($("#rmDurationInput").value) > meta.max) $("#rmDurationInput").value = String(meta.max);
    updateRoadmapSchedulePreview();
  });
  $("#customRoadmapForm").onsubmit = async (e) => {
    e.preventDefault();
    const picker = $("#rmStepPicker");
    const chosenIndices = $$("input:checked", picker).map((c) => Number(c.value));
    if (!chosenIndices.length) return showToast("Hãy chọn ít nhất 1 chặng học!");
    const targetUnit = ROADMAP_UNITS[$("#rmUnitSelect").value] ? $("#rmUnitSelect").value : "week";
    const meta = ROADMAP_UNITS[targetUnit];
    const targetDuration = Math.min(meta.max, Math.max(1, Number($("#rmDurationInput").value) || 1));
    const slots = allocateStepSchedules(chosenIndices.length, targetDuration, targetUnit);
    const steps = chosenIndices.map((idx, order) => {
      const o = picker._options[idx];
      return { id: `cs-${order + 1}`, title: o.title, type: o.type, ref: o.ref, est: o.est, schedule: slots[order] || "" };
    });
    const res = await api("/api/roadmaps/custom", "POST", {
      name: $("#rmNameInput").value,
      description: $("#rmDescInput").value || "Lộ trình tự thiết kế theo mục tiêu cá nhân",
      targetDuration,
      targetUnit,
      targetWeeks: Math.ceil((targetDuration * meta.daysPerUnit) / 7),
      steps,
    });
    if (res.ok) {
      $("#customRoadmapModal").classList.add("hidden");
      showToast(`🧭 Đã tạo lộ trình ${targetDuration} ${meta.label} với ${steps.length} chặng học!`);
      loadBootstrap();
    }
  };

  // Lecturer Push Assignment Modal & Submissions Modal
  const openPushFromLab = $("#openPushAssignmentFromLabBtn");
  if (openPushFromLab) openPushFromLab.onclick = () => openPushAssignmentModal();
  $("#closePushAsgModal").onclick = $("#cancelPushAsgModal").onclick = () => $("#pushAssignmentModal").classList.add("hidden");
  $("#closeViewSubsModal").onclick = () => $("#viewSubmissionsModal").classList.add("hidden");
  $("#pushAssignmentForm").onsubmit = async (e) => {
    e.preventDefault();
    const res = await api("/api/assignments/create", "POST", {
      groupId: $("#asgGroupSelect").value,
      title: $("#asgTitleInput").value.trim(),
      chapter: $("#asgChapterInput").value.trim(),
      dueDate: $("#asgDueDateInput").value,
      description: $("#asgDescInput").value.trim(),
      question: $("#asgQuestionInput").value.trim(),
      xp: Number($("#asgXpInput").value) || 40,
    });
    if (res.ok) {
      $("#pushAssignmentModal").classList.add("hidden");
      $("#pushAssignmentForm").reset();
      $("#asgChapterInput").value = "Bài tập nhóm";
      $("#asgXpInput").value = "50";
      showToast(`📤 Đã đẩy bài tập thành công tới ${res.count || 1} nhóm lớp! Sinh viên vào nhóm sẽ thấy ngay.`);
      await loadBootstrap();
      if (STATE.currentView === "lecturer") loadLecturerDashboard();
      if (STATE.currentView === "chat" && STATE.activeChatGroupId) loadChatMessages(STATE.activeChatGroupId, true);
    } else {
      showToast(res.error || "Không thể đẩy bài tập.");
    }
  };

  $$(".er-form").forEach(form => {
    const submit = form.querySelector("[type=submit]");
    const label = submit.textContent;
    submit.insertAdjacentHTML("afterend", '<button type="reset" hidden class="btn-outline-brown">Hủy sửa</button>');
    form.onreset = () => {
      delete form.dataset.editId;
      submit.textContent = label;
      form.querySelector("[type=reset]").hidden = true;
    };
  });
  $("#erEntityForm").onsubmit = (e) => {
    e.preventDefault();
    const name = $("#erEntityName").value.trim().toUpperCase();
    const attributes = $("#erEntityAttributes").value.split(",").map((value) => {
      const raw = value.trim();
      return { name: raw.replace(/\*$/, "").trim(), isKey: raw.endsWith("*") };
    }).filter((attribute) => attribute.name);
    if (!/^[A-Z][A-Z0-9_]*$/.test(name) || attributes.some((attribute) => !/^[A-Za-z][A-Za-z0-9_]*$/.test(attribute.name))) {
      showToast("Chỉ dùng tên thực thể/thuộc tính bắt đầu bằng chữ và gồm chữ, số hoặc dấu gạch dưới.");
      return;
    }
    const current = STATE.erModel.entities.find(item => item.id === e.target.dataset.editId);
    if (STATE.erModel.entities.some((entity) => entity !== current && entity.name.toLowerCase() === name.toLowerCase())) {
      showToast("Tên thực thể này đã tồn tại.");
      return;
    }
    const attributeNames = attributes.map((attribute) => attribute.name.toLowerCase());
    if (!attributes.length || !attributes.some((attribute) => attribute.isKey)) {
      showToast("Hãy thêm ít nhất một thuộc tính và đánh dấu khóa chính bằng dấu *.");
      return;
    }
    if (new Set(attributeNames).size !== attributeNames.length) {
      showToast("Tên thuộc tính không được trùng nhau.");
      return;
    }
    if (current) Object.assign(current, { name, attributes });
    else STATE.erModel.entities.push({ id: `entity-${Date.now()}`, name, attributes });
    saveErModel();
    renderErModel();
    $("#erEntityForm").reset();
  };
  $("#erRelationForm").onsubmit = (e) => {
    e.preventDefault();
    const entityA = $("#erEntityA").value;
    const entityB = $("#erEntityB").value;
    if (!entityA || !entityB || entityA === entityB) {
      showToast("Chọn hai thực thể khác nhau để tạo liên kết.");
      return;
    }
    if (!$("#erRelationName").value.trim()) return showToast("Hãy nhập tên liên kết.");
    const current = STATE.erModel.relations.find(item => item.id === e.target.dataset.editId);
    const relation = current || { id: `relation-${Date.now()}` };
    Object.assign(relation, {
      name: $("#erRelationName").value.trim(),
      entityA,
      entityB,
      cardinality: $("#erCardinality").value,
    });
    if (!current) STATE.erModel.relations.push(relation);
    saveErModel();
    renderErModel();
    $("#erRelationName").value = "";
  };
  $("#clearErModelBtn").onclick = () => {
    if (!confirm("Xóa sơ đồ hiện tại để tạo mô hình mới?")) return;
    STATE.erModel = { entities: [], relations: [] };
    saveErModel();
    $("#erSqlExport").classList.add("hidden");
    renderErModel();
  };
  $("#exportErSqlBtn").onclick = () => {
    const sql = makeErSql();
    if (!sql) return showToast("Thêm ít nhất một thực thể trước khi xuất SQL.");
    $("#erSqlOutput").textContent = sql;
    $("#erSqlExport").classList.remove("hidden");
  };
  $("#sendErSqlBtn").onclick = () => {
    $("#sqlEditor").value = $("#erSqlOutput").textContent;
    STATE.activeSqlChallengeId = "";
    switchView("sql");
    showToast("Đã đưa lược đồ vào trình soạn thảo SQL. Đây là mã thiết kế; sandbox hiện chạy truy vấn trên CSDL mẫu.");
  };
  $("#downloadErSqlBtn").onclick = () => {
    const sql = $("#erSqlOutput").textContent || makeErSql();
    if (!sql) return showToast("Hãy xuất SQL trước.");
    const url = URL.createObjectURL(new Blob([sql], { type: "text/sql;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mo-hinh-er.sql";
    link.click();
    URL.revokeObjectURL(url);
  };

  // SQL Workbench events
  $("#sqlDbSelect").onchange = () => {
    STATE.activeSqlDb = $("#sqlDbSelect").value;
    const tab = getActiveSqlTab();
    if (tab) tab.db = STATE.activeSqlDb;
    renderSqlWorkbench();
  };
  $("#sqlTabChallenges").onclick = () => {
    $("#sqlTabChallenges").classList.add("active");
    $("#sqlTabSchema").classList.remove("active");
    $("#sqlChallengeList").classList.remove("hidden");
    $("#sqlSchemaViewer").classList.add("hidden");
  };
  $("#sqlTabSchema").onclick = () => {
    $("#sqlTabSchema").classList.add("active");
    $("#sqlTabChallenges").classList.remove("active");
    $("#sqlSchemaViewer").classList.remove("hidden");
    $("#sqlChallengeList").classList.add("hidden");
  };
  $("#sqlNewQueryBtn").onclick = () => {
    syncSqlTabFromEditor();
    STATE.sqlTabCounter += 1;
    const tab = {
      id: `sql-tab-${STATE.sqlTabCounter}`,
      label: `SQL${STATE.sqlTabCounter}`,
      sql: "",
      challengeId: "",
      db: $("#sqlDbSelect").value,
    };
    STATE.sqlTabs.push(tab);
    STATE.activeSqlTabId = tab.id;
    STATE.activeSqlChallengeId = "";
    $("#sqlEditor").value = "";
    $("#sqlResultBox").innerHTML = '<div class="result-placeholder">Bấm <strong>Chạy</strong> để xem kết quả.</div>';
    renderSqlWorkbench();
    $("#sqlEditor").focus();
  };
  $("#sqlRunBtn").onclick = runSqlQuery;
  $("#sqlExportBtn").onclick = () => {
    const sql = $("#sqlEditor").value;
    if (!sql.trim()) return showToast("Trình soạn thảo đang trống.");
    const url = URL.createObjectURL(new Blob([sql], { type: "text/sql;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `bnq-${$("#sqlDbSelect").value.toLowerCase()}.sql`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  $("#sqlImportBtn").onclick = () => $("#sqlImportFile").click();
  $("#sqlImportFile").onchange = () => {
    const file = $("#sqlImportFile").files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const sql = String(reader.result || "");
      if (!sql.trim()) {
        showToast("Tệp SQL không có nội dung.");
        return;
      }
      $("#sqlEditor").value = sql;
      renderSqlLineNumbers();
      syncSqlTabFromEditor();
      showToast(`Đã nhập ${file.name} vào trình soạn thảo.`);
    };
    reader.onerror = () => showToast(`Không thể đọc tệp ${file.name}.`);
    reader.readAsText(file);
    $("#sqlImportFile").value = "";
  };
  $("#sqlEditor").addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.key === "Enter") {
      e.preventDefault();
      runSqlQuery();
    }
  });
  $("#sqlEditor").addEventListener("input", renderSqlLineNumbers);
  $("#sqlEditor").addEventListener("input", syncSqlTabFromEditor);
  $("#sqlEditor").addEventListener("scroll", renderSqlLineNumbers);
  $("#sqlHintBtn").onclick = () => {
    const ch = STATE.sqlChallenges.find((c) => c.id === STATE.activeSqlChallengeId);
    if (ch) showToast("💡 Gợi ý: " + ch.hint);
  };
  $("#sqlShareToChatBtn").onclick = async () => {
    const sql = $("#sqlEditor").value.trim();
    if (!sql) return;
    await api("/api/chat/send", "POST", {
      groupId: STATE.activeChatGroupId || "grp-sql",
      msgType: "sql",
      content: "Mình vừa viết câu lệnh SQL này, mọi người xem giúp nhé:",
      attachment: { db: $("#sqlDbSelect").value, sql },
    });
    showToast("Đã gửi câu SQL vào Chat nhóm!");
    switchView("chat");
  };
  $$("[data-focus-er]").forEach((button) => {
    button.onclick = () => {
      const target = $(`#${button.dataset.focusEr}`);
      target?.scrollIntoView({ behavior: "smooth", block: "center" });
      target?.focus();
    };
  });
  window.addEventListener("resize", drawErConnections);

  // Chat events
  $("#openCreateGroupBtn").onclick = () => $("#createGroupModal").classList.remove("hidden");
  $("#closeGroupModal").onclick = $("#cancelGroupModal").onclick = () => $("#createGroupModal").classList.add("hidden");
  $("#createGroupForm").onsubmit = async (e) => {
    e.preventDefault();
    const res = await api("/api/chat/create", "POST", {
      name: $("#grpNameInput").value,
      topic: $("#grpTopicInput").value,
      description: $("#grpDescInput").value,
    });
    if (res.ok) {
      STATE.activeChatGroupId = res.groupId;
      $("#createGroupModal").classList.add("hidden");
      $("#createGroupForm").reset();
      showToast(`Đã tạo nhóm! Mã mời: ${res.inviteCode}`);
      loadChatGroups(true);
    }
  };
  $("#joinByCodeBtn").onclick = async () => {
    const code = $("#joinInviteInput").value.trim();
    if (!code) return;
    const res = await api("/api/chat/join", "POST", { inviteCode: code });
    if (res.ok) {
      STATE.activeChatGroupId = res.groupId;
      $("#joinInviteInput").value = "";
      const extra = res.assignmentsCount > 0 ? ` — Đã mở khóa ${res.assignmentsCount} bài tập của nhóm!` : "";
      showToast(`🎉 Đã tham gia nhóm "${res.name}"!${extra}`);
      await loadBootstrap();
      loadChatGroups(true);
    } else {
      showToast(res.error || "Không tìm thấy mã mời.");
    }
  };
  $("#chatComposerForm").onsubmit = async (e) => {
    e.preventDefault();
    const msg = $("#chatMessageInput").value.trim();
    if (!msg) return;
    $("#chatMessageInput").value = "";
    await api("/api/chat/send", "POST", {
      groupId: STATE.activeChatGroupId,
      msgType: "text",
      content: msg,
    });
    loadChatMessages(STATE.activeChatGroupId, true);
  };
  $("#attachLectureChatBtn").onclick = async () => {
    const ch = STATE.chapters.find((c) => c.id === STATE.activeChapterId) || STATE.chapters[0];
    if (!ch) return showToast("Chưa có bài giảng để chia sẻ.");
    await api("/api/chat/send", "POST", {
      groupId: STATE.activeChatGroupId,
      msgType: "lecture",
      content: `Mình chia sẻ tài liệu ôn tập Chương ${ch.number} cho cả nhóm cùng xem nhé:`,
      attachment: { chapterId: ch.id, label: `Chương ${ch.number}: ${ch.title}` },
    });
    loadChatMessages(STATE.activeChatGroupId, true);
  };

  // PDF Modal close
  $("#closePdfModal").onclick = () => {
    $("#pdfViewerModal").classList.add("hidden");
    $("#pdfModalFrame").src = "";
    if (activePdfObjectUrl) {
      URL.revokeObjectURL(activePdfObjectUrl);
      activePdfObjectUrl = "";
    }
  };
}
