/**
 * BNQ Main Entry Module (Mốc 3 — BTL-22 CSE122)
 * Điều phối ứng dụng, định tuyến 4 vai trò, quản lý trạng thái UI và nạp module tương tác.
 */
import { apiRequest, loadDatabase, MockAPI } from "./api.js";

export const ROUTES = {
  home: "index.html",
  visitor: "pages/visitor/visitor-lesson-preview.html",
  visitorFeedback: "pages/visitor/visitor-topic-feedback.html",
  student: "pages/student/student-dashboard.html",
  erEditor: "pages/student/student-er-diagram-editor.html",
  sqlPlayground: "pages/student/student-sql-playground.html",
  normalization: "pages/student/student-normalization-exercise.html",
  lessonLibrary: "pages/student/student-lesson-library.html",
  teacher: "pages/teacher/teacher-dashboard.html",
  schemaBuilder: "pages/teacher/teacher-schema-builder.html",
  exerciseBuilder: "pages/teacher/teacher-exercise-build.html",
  grading: "pages/teacher/teacher-grading.html",
  classAnalysis: "pages/teacher/teacher-class-analysis.html",
  admin: "pages/admin/admin-dashboard.html",
  userManagement: "pages/admin/admin-user-management.html",
  courseConfig: "pages/admin/admin-course-config.html",
  arcade: "index.html#arcade",
};

export async function checkSession() {
  try {
    return await apiRequest("/api/bootstrap", "GET");
  } catch (_) {
    const db = await loadDatabase();
    const activeRole = localStorage.getItem("bnq_active_role") || "student";
    const user = (db.users || []).find((u) => u.role === activeRole) || (db.users || [])[0] || null;
    return { ok: true, mode: "mock", user };
  }
}

/**
 * Hiển thị thông báo trạng thái nhanh (Success / Error / Info / Warning)
 */
export function showToast(message, type = "info") {
  const colors = {
    ok: { bg: "#DCFCE7", border: "#15803D", text: "#14532D" },
    err: { bg: "#FEE2E2", border: "#B91C1C", text: "#7F1D1D" },
    warn: { bg: "#FEF3C7", border: "#D97706", text: "#78350F" },
    info: { bg: "#FFFBF5", border: "#8C4F2B", text: "#4A2511" },
  };
  const palette = colors[type] || colors.info;
  let toast = document.getElementById("bnqGlobalToast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "bnqGlobalToast";
    toast.style.cssText =
      "position:fixed;right:20px;bottom:20px;z-index:9999;max-width:380px;padding:12px 16px;border-radius:12px;font-family:'Be Vietnam Pro',sans-serif;font-size:0.88rem;font-weight:600;box-shadow:0 10px 28px rgba(74,37,17,0.18);transition:opacity 0.25s ease;";
    document.body.appendChild(toast);
  }
  toast.style.background = palette.bg;
  toast.style.border = `1.5px solid ${palette.border}`;
  toast.style.color = palette.text;
  toast.style.opacity = "1";
  toast.textContent = message;
  clearTimeout(window.__bnqToastTimer);
  window.__bnqToastTimer = setTimeout(() => {
    toast.style.opacity = "0";
  }, 3400);
}

/**
 * Hàm tìm kiếm & lọc dùng chung cho các bảng dữ liệu theo vai trò
 */
export function filterCollection(items, { keyword = "", field = "", value = "all" } = {}) {
  let out = Array.isArray(items) ? [...items] : [];
  if (field && value && value !== "all") {
    out = out.filter((it) => String(it[field] || "").toLowerCase() === String(value).toLowerCase());
  }
  if (keyword && keyword.trim()) {
    const kw = keyword.trim().toLowerCase();
    out = out.filter((it) => JSON.stringify(it).toLowerCase().includes(kw));
  }
  return out;
}

/**
 * Khởi tạo thống kê nhanh của hệ thống từ MockAPI
 */
export async function getSystemSummary() {
  const [users, chapters, lessons, exercises, submissions] = await Promise.all([
    MockAPI.getAll("users"),
    MockAPI.getAll("chapters"),
    MockAPI.getAll("lessons"),
    MockAPI.getAll("exercises"),
    MockAPI.getAll("submissions"),
  ]);
  return {
    totalUsers: users.length,
    totalChapters: chapters.length,
    totalLessons: lessons.length,
    totalExercises: exercises.length,
    totalSubmissions: submissions.length,
  };
}

if (typeof window !== "undefined") {
  window.BNQMain = { ROUTES, checkSession, showToast, filterCollection, getSystemSummary };
}
