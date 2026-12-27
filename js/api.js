/**
 * BNQ Mock API & Data Access Layer (Mốc 3 — BTL-22 CSE122)
 * Hỗ trợ 3 chế độ liền mạch:
 *  1. JSON Server (khi chạy `npx json-server --watch db.json --port 3000`)
 *  2. Backend C++20 (/api/* khi chạy `run_bnq.bat`)
 *  3. Static db.json + LocalStorage fallback (chạy trực tiếp trên GitHub Pages / Live Server)
 */

export const API_BASE = window.BNQ_API_BASE || "";
export const JSON_SERVER_BASE = window.BNQ_JSON_SERVER || "http://localhost:3000";
export const STORE_KEY = "datalesson_btl22_store_v1";

/**
 * Gửi request tới Backend C++ hoặc REST endpoint bất kỳ
 */
export async function apiRequest(endpoint, method = "GET", body = null) {
  const token = localStorage.getItem("bnq_session") || "";
  const user = localStorage.getItem("bnq_user") || "guest";
  const opts = {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-BNQ-User": user,
      ...(token ? { "X-BNQ-Session": token } : {}),
    },
  };
  if (body && method !== "GET") {
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(`${API_BASE}${endpoint}`, opts);
  return res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
}

function getDbJsonRelativePath() {
  const path = window.location.pathname.replace(/\\/g, "/");
  if (path.includes("/pages/")) return "../../db.json";
  return "./db.json";
}

/**
 * Tải toàn bộ cơ sở dữ liệu giả lập từ LocalStorage hoặc db.json
 */
export async function loadDatabase(forceRefresh = false) {
  if (!forceRefresh) {
    try {
      const cached = localStorage.getItem(STORE_KEY);
      if (cached) return JSON.parse(cached);
    } catch (_) {}
  }

  try {
    const res = await fetch(getDbJsonRelativePath());
    if (res.ok) {
      const data = await res.json();
      saveDatabase(data);
      return data;
    }
  } catch (_) {}

  if (window.DataLessonMock && typeof window.DataLessonMock.load === "function") {
    return window.DataLessonMock.load();
  }
  return {};
}

export function saveDatabase(db) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(db));
    return true;
  } catch (_) {
    return false;
  }
}

export async function resetDatabase() {
  localStorage.removeItem(STORE_KEY);
  return loadDatabase(true);
}

/**
 * Thử gọi JSON Server nếu bật `window.BNQ_USE_JSON_SERVER = true`
 */
async function tryJsonServer(collection, method = "GET", id = null, payload = null) {
  if (!window.BNQ_USE_JSON_SERVER) return null;
  try {
    const url = id ? `${JSON_SERVER_BASE}/${collection}/${encodeURIComponent(id)}` : `${JSON_SERVER_BASE}/${collection}`;
    const opts = { method, headers: { "Content-Type": "application/json" } };
    if (payload && method !== "GET" && method !== "DELETE") {
      opts.body = JSON.stringify(payload);
    }
    const res = await fetch(url, opts);
    if (!res.ok) return null;
    return res.json();
  } catch (_) {
    return null;
  }
}

/**
 * CRUD chuẩn cho mọi entity trong db.json:
 * users, courses, chapters, lessons, schemaBlueprints, sqlQueries, exercises, submissions, aiTutorLogs, topicFeedbacks
 */
export const MockAPI = {
  async getAll(collection, filters = {}) {
    const remote = await tryJsonServer(collection, "GET");
    let list = Array.isArray(remote) ? remote : [];
    if (!remote) {
      const db = await loadDatabase();
      list = Array.isArray(db[collection]) ? [...db[collection]] : [];
    }

    // Lọc theo từ khóa (q) và các trường chính xác
    const { q, ...exact } = filters || {};
    for (const [key, val] of Object.entries(exact)) {
      if (val !== undefined && val !== null && val !== "" && val !== "all") {
        list = list.filter((item) => String(item[key]).toLowerCase() === String(val).toLowerCase());
      }
    }
    if (q && String(q).trim()) {
      const kw = String(q).trim().toLowerCase();
      list = list.filter((item) => JSON.stringify(item).toLowerCase().includes(kw));
    }
    return list;
  },

  async getById(collection, id) {
    const list = await this.getAll(collection);
    return list.find((item) => String(item.id) === String(id)) || null;
  },

  async create(collection, record) {
    const item = {
      id: record.id || `${collection.slice(0, 3)}-${Date.now()}`,
      createdAt: record.createdAt || new Date().toISOString(),
      ...record,
    };
    const remote = await tryJsonServer(collection, "POST", null, item);
    const db = await loadDatabase();
    db[collection] = Array.isArray(db[collection]) ? db[collection] : [];
    db[collection].unshift(remote || item);
    saveDatabase(db);
    return remote || item;
  },

  async update(collection, id, patch) {
    const remote = await tryJsonServer(collection, "PATCH", id, patch);
    const db = await loadDatabase();
    const list = Array.isArray(db[collection]) ? db[collection] : [];
    const idx = list.findIndex((x) => String(x.id) === String(id));
    if (idx === -1) return null;
    list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
    saveDatabase(db);
    return remote || list[idx];
  },

  async remove(collection, id) {
    await tryJsonServer(collection, "DELETE", id);
    const db = await loadDatabase();
    const list = Array.isArray(db[collection]) ? db[collection] : [];
    const before = list.length;
    db[collection] = list.filter((x) => String(x.id) !== String(id));
    saveDatabase(db);
    return db[collection].length < before;
  },
};

if (typeof window !== "undefined") {
  window.BNQApi = { API_BASE, JSON_SERVER_BASE, apiRequest, loadDatabase, saveDatabase, resetDatabase, MockAPI };
}
