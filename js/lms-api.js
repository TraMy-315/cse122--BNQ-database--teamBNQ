function localApi(url, method, body) {
  const backend = window.BNQLocalBackend;
  if (!backend) {
    throw new Error("Không tải được dữ liệu ngoại tuyến. Hãy kiểm tra các tệp JavaScript trong thư mục BNQ-Database-Web.");
  }

  const payload = { ...(body || {}), username: body?.username || STATE.username };
  const [path, query = ""] = url.split("?", 2);

  if (method === "GET") {
    if (path === "/api/bootstrap") return backend.bootstrap(STATE.username);
    if (path === "/api/leaderboard") return backend.getLeaderboard();
    if (path === "/api/chat/groups") return backend.getChatGroups();
    if (path === "/api/chat/messages") {
      const groupId = new URLSearchParams(query).get("groupId") || "grp-onthi";
      return backend.getChatMessages(groupId);
    }
    if (path === "/api/lecturer/overview") return backend.getLecturerOverview();
  }

  if (method === "POST") {
    if (path === "/api/auth/login") return backend.login(payload);
    if (path === "/api/auth/register") return backend.register(payload);
    if (path === "/api/auth/logout") return { ok: true };
    if (path === "/api/profile/update") return backend.updateProfile(payload);
    if (path === "/api/admin/users") return backend.getAdminUsers();
    if (path === "/api/admin/users/role") return backend.updateUserRole(payload);
    if (path === "/api/progress/toggle") return backend.toggleProgress(payload);
    if (path === "/api/roadmaps/custom") return backend.saveCustomRoadmap(payload);
    if (path === "/api/roadmaps/toggle-step") return backend.toggleRoadmapStep(payload);
    if (path === "/api/roadmaps/activate") return backend.activateRoadmap(payload);
    if (path === "/api/roadmaps/delete") return backend.deleteRoadmap(payload);
    if (path === "/api/lectures/upload") return backend.uploadLecture(payload);
    if (path === "/api/lectures/update") return backend.updateLecture(payload);
    if (path === "/api/lectures/delete") return backend.deleteLecture(payload);
    if (path === "/api/sql/run") return backend.runSql(payload);
    if (path === "/api/labs/submit") return backend.submitLab(payload);
    if (path === "/api/chat/create") return backend.createGroup(payload);
    if (path === "/api/chat/join") return backend.joinGroup(payload);
    if (path === "/api/chat/send") return backend.sendChat(payload);
  }

  return { ok: false, error: "Chức năng này chưa được hỗ trợ ở chế độ ngoại tuyến." };
}

async function requestJson(url, options) {
  try {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(url === "/api/chatbot/ask" ? 60000 : 20000) });
    // Static preview servers have no bootstrap route. Never redirect writes to local storage.
    if (url.startsWith("/api/bootstrap?") && !STATE.user && response.status === 404) {
      activateStandaloneMode();
      return localApi("/api/bootstrap", "GET");
    }
    const data = await response.json().catch(() => null);
    if (!data || typeof data !== "object" || Array.isArray(data) || !response.ok) {
      return { ok: false, error: data?.error || "Phản hồi không hợp lệ (HTTP " + response.status + ")." };
    }
    return data;
  } catch {
    return { ok: false, error: "Không thể kết nối máy chủ. Hãy kiểm tra kết nối và thử lại." };
  }
}

async function api(url, method = "GET", body = null) {
  if (standaloneMode) {
    try {
      activateStandaloneMode();
      return localApi(url, method, body);
    } catch {
      return { ok: false, error: "Không đọc hoặc ghi được dữ liệu trên trình duyệt." };
    }
  }
  const opts = {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-BNQ-User": STATE.username,
      ...(STATE.sessionToken ? { "X-BNQ-Session": STATE.sessionToken } : {}),
    },
  };
  if (body) {
    opts.body = JSON.stringify({ ...body, username: body.username || STATE.username });
  }
  const sep = url.includes("?") ? "&" : "?";
  const finalUrl = method === "GET" ? `${url}${sep}username=${encodeURIComponent(STATE.username)}` : url;
  return requestJson(finalUrl, opts);
}

function validBootstrap(data) {
  if (!data?.user?.username || !Array.isArray(data.chapters)) return false;
  const lists = ["customLectures", "progress", "sqlChallenges", "labExercises", "groupAssignments",
    "labSubmissions", "customRoadmaps", "presetRoadmaps"];
  if (lists.some(name => data[name] != null && !Array.isArray(data[name]))) return false;
  return data.chapters.every(ch => ch?.title && Array.isArray(ch.sections) &&
    Array.isArray(ch.quiz) && ch.quiz.every(question => Array.isArray(question?.options))) &&
    (data.customLectures || []).every(lecture => lecture?.title && typeof lecture.fileType === "string" &&
      Array.isArray(lecture.sections) && Array.isArray(lecture.flashcards));
}
