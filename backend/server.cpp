// BNQ Database Learning Platform - Backend Server (C++20 + Winsock2 + WinHTTP + SQLite3 + zlib)

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <winsock2.h>
#include <ws2tcpip.h>
#include <windows.h>

#include <sqlite3.h>
#include <zlib.h>

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <ctime>
#include <filesystem>
#include <fstream>
#include <iostream>
#include <map>
#include <mutex>
#include <optional>
#include <random>
#include <regex>
#include <set>
#include <sstream>
#include <stdexcept>
#include <string>
#include <thread>
#include <unordered_map>
#include <unordered_set>
#include <vector>

#include "bnq_data.hpp"
#include "crypto_utils.hpp"
#include "http_client.hpp"
#include "json.hpp"

namespace fs = std::filesystem;
using namespace bnq;

// ---------------------------------------------------------------------------
// Global Configuration & Constants
// ---------------------------------------------------------------------------
static fs::path BASE_DIR;
static fs::path STATIC_DIR;
static fs::path UPLOAD_DIR;
static fs::path DB_PATH;

constexpr size_t MAX_LAB_FILE_BYTES = 2 * 1024 * 1024;
constexpr size_t MAX_LAB_REQUEST_BYTES = 3 * 1024 * 1024;
constexpr size_t MAX_GENERAL_REQUEST_BYTES = 32 * 1024 * 1024;

static const std::unordered_set<std::string> ALLOWED_PDFS = {
    "CSDL Chương 1.pdf",
    "CSDL Chương 2.pdf",
    "CSDL Chương 3.pdf",
    "CSDL Chương 4.pdf",
    "CSDL Chương 5.pdf",
    "CSDL Chương 6.pdf",
    "Idea web CSDL.pdf",
};

struct OAuthProviderConfig {
    std::string client_id_env;
    std::string client_secret_env;
    std::string authorize_url;
    std::string token_url;
    std::string profile_url;
    std::string scope;
};

static const std::unordered_map<std::string, OAuthProviderConfig> OAUTH_PROVIDERS = {
    {"google", {
        "BNQ_GOOGLE_CLIENT_ID",
        "BNQ_GOOGLE_CLIENT_SECRET",
        "https://accounts.google.com/o/oauth2/v2/auth",
        "https://oauth2.googleapis.com/token",
        "https://openidconnect.googleapis.com/v1/userinfo",
        "openid email profile"
    }},
    {"github", {
        "BNQ_GITHUB_CLIENT_ID",
        "BNQ_GITHUB_CLIENT_SECRET",
        "https://github.com/login/oauth/authorize",
        "https://github.com/login/oauth/access_token",
        "https://api.github.com/user",
        "read:user user:email"
    }},
    {"microsoft", {
        "BNQ_MICROSOFT_CLIENT_ID",
        "BNQ_MICROSOFT_CLIENT_SECRET",
        "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
        "https://login.microsoftonline.com/common/oauth2/v2.0/token",
        "https://graph.microsoft.com/oidc/userinfo",
        "openid profile email"
    }},
};

static void init_paths() {
    wchar_t exe_buf[MAX_PATH * 4]{};
    DWORD len = GetModuleFileNameW(nullptr, exe_buf, static_cast<DWORD>(std::size(exe_buf)));
    fs::path exe_path = (len > 0) ? fs::path(std::wstring(exe_buf, len)) : fs::current_path() / L"server.exe";
    BASE_DIR = fs::weakly_canonical(exe_path.parent_path());
    if (fs::is_regular_file(BASE_DIR / L"index.html")) {
        STATIC_DIR = BASE_DIR;
    } else {
        STATIC_DIR = BASE_DIR / L"static";
    }
    UPLOAD_DIR = BASE_DIR / L"uploads";
    DB_PATH = BASE_DIR / L"bnq_app.db";

    std::error_code ec;
    fs::create_directories(UPLOAD_DIR, ec);
    if (STATIC_DIR != BASE_DIR) {
        fs::create_directories(STATIC_DIR, ec);
    }
}

static std::optional<fs::path> resolve_pdf_path(const std::string& fname) {
    if (ALLOWED_PDFS.find(fname) == ALLOWED_PDFS.end()) return std::nullopt;
    const std::vector<fs::path> search_dirs = {
        BASE_DIR,
        BASE_DIR / L"CSDL",
        BASE_DIR / L"slides",
        BASE_DIR / L"BNQ-Database-Web" / L"slides",
        STATIC_DIR / L"CSDL",
        STATIC_DIR / L"BNQ-Database-Web" / L"slides",
    };
    fs::path wname = utf8_path(fname);
    for (const auto& folder : search_dirs) {
        fs::path candidate = folder / wname;
        std::error_code ec;
        if (fs::is_regular_file(candidate, ec)) {
            return candidate;
        }
    }
    return std::nullopt;
}

static int64_t now_epoch_sec() {
    return static_cast<int64_t>(std::time(nullptr));
}

static int64_t now_epoch_ms() {
    using namespace std::chrono;
    return duration_cast<milliseconds>(system_clock::now().time_since_epoch()).count();
}

static std::string hash_pw(const std::string& pw) {
    return sha256_hex("bnq_salt_2026::" + pw);
}

static std::string basename_utf8(const std::string& p) {
    std::string norm = p;
    std::replace(norm.begin(), norm.end(), '\\', '/');
    size_t slash = norm.rfind('/');
    return (slash == std::string::npos) ? norm : norm.substr(slash + 1);
}

static bool read_file_bytes(const fs::path& p, std::vector<uint8_t>& out) {
    std::ifstream ifs(p, std::ios::binary | std::ios::ate);
    if (!ifs) return false;
    std::streamsize sz = ifs.tellg();
    if (sz < 0) return false;
    ifs.seekg(0, std::ios::beg);
    out.resize(static_cast<size_t>(sz));
    if (sz > 0 && !ifs.read(reinterpret_cast<char*>(out.data()), sz)) return false;
    return true;
}

static bool write_file_bytes(const fs::path& p, const std::vector<uint8_t>& data) {
    std::ofstream ofs(p, std::ios::binary | std::ios::trunc);
    if (!ofs) return false;
    if (!data.empty()) {
        ofs.write(reinterpret_cast<const char*>(data.data()), static_cast<std::streamsize>(data.size()));
    }
    return ofs.good();
}

static std::string guess_mime_type(const fs::path& p) {
    std::string ext = ascii_lower(path_to_utf8(p.extension()));
    if (ext == ".html" || ext == ".htm") return "text/html";
    if (ext == ".css") return "text/css";
    if (ext == ".js" || ext == ".mjs") return "text/javascript";
    if (ext == ".json") return "application/json";
    if (ext == ".pdf") return "application/pdf";
    if (ext == ".png") return "image/png";
    if (ext == ".jpg" || ext == ".jpeg") return "image/jpeg";
    if (ext == ".gif") return "image/gif";
    if (ext == ".svg") return "image/svg+xml";
    if (ext == ".webp") return "image/webp";
    if (ext == ".ico") return "image/x-icon";
    if (ext == ".txt") return "text/plain";
    if (ext == ".md") return "text/markdown";
    if (ext == ".xml") return "application/xml";
    if (ext == ".woff") return "font/woff";
    if (ext == ".woff2") return "font/woff2";
    if (ext == ".ttf") return "font/ttf";
    if (ext == ".csv") return "text/csv";
    if (ext == ".sql") return "text/plain";
    return "application/octet-stream";
}

// ---------------------------------------------------------------------------
// SQLite RAII Helpers
// ---------------------------------------------------------------------------
struct SqliteError : public std::runtime_error {
    int code;
    SqliteError(int c, const std::string& msg) : std::runtime_error(msg), code(c) {}
};

class SqliteDb {
    sqlite3* db_ = nullptr;
public:
    SqliteDb() = default;
    explicit SqliteDb(const std::string& path_utf8) {
        int rc = sqlite3_open(path_utf8.c_str(), &db_);
        if (rc != SQLITE_OK) {
            std::string err = db_ ? sqlite3_errmsg(db_) : "Cannot open SQLite DB";
            if (db_) { sqlite3_close(db_); db_ = nullptr; }
            throw SqliteError(rc, err);
        }
        sqlite3_busy_timeout(db_, 5000);
    }
    ~SqliteDb() {
        if (db_) sqlite3_close(db_);
    }
    SqliteDb(const SqliteDb&) = delete;
    SqliteDb& operator=(const SqliteDb&) = delete;
    SqliteDb(SqliteDb&& o) noexcept : db_(o.db_) { o.db_ = nullptr; }
    SqliteDb& operator=(SqliteDb&& o) noexcept {
        if (this != &o) {
            if (db_) sqlite3_close(db_);
            db_ = o.db_;
            o.db_ = nullptr;
        }
        return *this;
    }

    sqlite3* raw() const { return db_; }

    void exec(const std::string& sql) {
        char* err_msg = nullptr;
        int rc = sqlite3_exec(db_, sql.c_str(), nullptr, nullptr, &err_msg);
        if (rc != SQLITE_OK) {
            std::string msg = err_msg ? err_msg : sqlite3_errmsg(db_);
            if (err_msg) sqlite3_free(err_msg);
            throw SqliteError(rc, msg);
        }
    }
};

class SqliteStmt {
    sqlite3* db_ = nullptr;
    sqlite3_stmt* stmt_ = nullptr;
public:
    SqliteStmt(sqlite3* db, const std::string& sql) : db_(db) {
        int rc = sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt_, nullptr);
        if (rc != SQLITE_OK) {
            throw SqliteError(rc, sqlite3_errmsg(db));
        }
    }
    ~SqliteStmt() {
        if (stmt_) sqlite3_finalize(stmt_);
    }
    SqliteStmt(const SqliteStmt&) = delete;
    SqliteStmt& operator=(const SqliteStmt&) = delete;

    sqlite3_stmt* raw() const { return stmt_; }

    void bind_text(int idx, const std::string& v) {
        sqlite3_bind_text(stmt_, idx, v.data(), static_cast<int>(v.size()), SQLITE_TRANSIENT);
    }
    void bind_opt_text(int idx, const std::optional<std::string>& v) {
        if (v.has_value()) bind_text(idx, *v);
        else sqlite3_bind_null(stmt_, idx);
    }
    void bind_int64(int idx, int64_t v) {
        sqlite3_bind_int64(stmt_, idx, v);
    }
    void bind_blob(int idx, const std::vector<uint8_t>& v) {
        sqlite3_bind_blob(stmt_, idx, v.empty() ? "" : reinterpret_cast<const void*>(v.data()),
                          static_cast<int>(v.size()), SQLITE_TRANSIENT);
    }
    void bind_null(int idx) {
        sqlite3_bind_null(stmt_, idx);
    }

    bool step_row() {
        int rc = sqlite3_step(stmt_);
        if (rc == SQLITE_ROW) return true;
        if (rc == SQLITE_DONE) return false;
        throw SqliteError(rc, sqlite3_errmsg(db_));
    }

    void step_done() {
        int rc = sqlite3_step(stmt_);
        if (rc != SQLITE_DONE && rc != SQLITE_ROW) {
            throw SqliteError(rc, sqlite3_errmsg(db_));
        }
    }

    std::string col_text(int col) const {
        const unsigned char* p = sqlite3_column_text(stmt_, col);
        int n = sqlite3_column_bytes(stmt_, col);
        return p ? std::string(reinterpret_cast<const char*>(p), static_cast<size_t>(n)) : "";
    }

    bool col_is_null(int col) const {
        return sqlite3_column_type(stmt_, col) == SQLITE_NULL;
    }

    int64_t col_int64(int col) const {
        return sqlite3_column_int64(stmt_, col);
    }

    std::vector<uint8_t> col_blob(int col) const {
        const void* p = sqlite3_column_blob(stmt_, col);
        int n = sqlite3_column_bytes(stmt_, col);
        if (!p || n <= 0) return {};
        const uint8_t* bp = static_cast<const uint8_t*>(p);
        return std::vector<uint8_t>(bp, bp + n);
    }

    JsonValue col_json(int col) const {
        switch (sqlite3_column_type(stmt_, col)) {
            case SQLITE_INTEGER: return JsonValue(sqlite3_column_int64(stmt_, col));
            case SQLITE_FLOAT: return JsonValue(sqlite3_column_double(stmt_, col));
            case SQLITE_TEXT: return JsonValue(col_text(col));
            case SQLITE_NULL: return JsonValue(nullptr);
            case SQLITE_BLOB: {
                auto b = col_blob(col);
                return JsonValue(std::string(b.begin(), b.end()));
            }
            default: return JsonValue(nullptr);
        }
    }

    JsonValue row_to_object() const {
        JsonValue obj = JsonValue::object();
        int count = sqlite3_column_count(stmt_);
        for (int i = 0; i < count; ++i) {
            const char* name = sqlite3_column_name(stmt_, i);
            obj.set(name ? name : "", col_json(i));
        }
        return obj;
    }
};

static SqliteDb get_db() {
    return SqliteDb(path_to_utf8(DB_PATH));
}

static std::string issue_session(SqliteDb& db, const std::string& username) {
    std::string token = token_urlsafe(32);
    std::string token_hash = sha256_hex(token);
    int64_t now = now_epoch_sec();
    {
        SqliteStmt st(db.raw(), "DELETE FROM auth_sessions WHERE expires_at <= ?");
        st.bind_int64(1, now);
        st.step_done();
    }
    {
        SqliteStmt st(db.raw(), "INSERT INTO auth_sessions (token_hash, username, expires_at) VALUES (?, ?, ?)");
        st.bind_text(1, token_hash);
        st.bind_text(2, username);
        st.bind_int64(3, now + 7 * 24 * 60 * 60);
        st.step_done();
    }
    return token;
}

// ---------------------------------------------------------------------------
// App Database Initialization & Seed Data
// ---------------------------------------------------------------------------
static void init_app_db() {
    SqliteDb db = get_db();
    db.exec(R"SQL(
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            full_name TEXT NOT NULL,
            xp INTEGER DEFAULT 120,
            streak INTEGER DEFAULT 3,
            role TEXT NOT NULL DEFAULT 'student',
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS auth_sessions (
            token_hash TEXT PRIMARY KEY,
            username TEXT NOT NULL,
            expires_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS oauth_states (
            state TEXT PRIMARY KEY,
            provider TEXT NOT NULL,
            code_verifier TEXT NOT NULL,
            expires_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS oauth_identities (
            provider TEXT NOT NULL,
            provider_subject TEXT NOT NULL,
            username TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            PRIMARY KEY (provider, provider_subject)
        );

        CREATE TABLE IF NOT EXISTS user_progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            item_type TEXT NOT NULL,
            item_id TEXT NOT NULL,
            score INTEGER DEFAULT 100,
            updated_at INTEGER NOT NULL,
            UNIQUE(username, item_type, item_id)
        );

        CREATE TABLE IF NOT EXISTS lab_submissions (
            username TEXT NOT NULL,
            lab_id TEXT NOT NULL,
            answer_text TEXT NOT NULL,
            submitted_at INTEGER NOT NULL,
            submission_type TEXT NOT NULL DEFAULT 'text',
            file_name TEXT,
            file_data BLOB,
            answer_url TEXT,
            PRIMARY KEY (username, lab_id)
        );

        CREATE TABLE IF NOT EXISTS custom_roadmaps (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            target_weeks INTEGER DEFAULT 4,
            target_duration INTEGER DEFAULT 4,
            target_unit TEXT DEFAULT 'week',
            steps_json TEXT NOT NULL,
            completed_steps_json TEXT DEFAULT '[]',
            is_active INTEGER DEFAULT 1,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS preset_roadmap_state (
            username TEXT NOT NULL,
            roadmap_id TEXT NOT NULL,
            completed_steps_json TEXT DEFAULT '[]',
            is_active INTEGER DEFAULT 0,
            PRIMARY KEY (username, roadmap_id)
        );

        CREATE TABLE IF NOT EXISTS custom_lectures (
            id TEXT PRIMARY KEY,
            username TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            file_name TEXT NOT NULL,
            file_type TEXT NOT NULL,
            raw_text TEXT DEFAULT '',
            sections_json TEXT NOT NULL,
            flashcards_json TEXT NOT NULL,
            stored_path TEXT DEFAULT '',
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS chat_groups (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            topic TEXT NOT NULL,
            description TEXT DEFAULT '',
            invite_code TEXT UNIQUE NOT NULL,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS chat_members (
            group_id TEXT NOT NULL,
            username TEXT NOT NULL,
            joined_at INTEGER NOT NULL,
            PRIMARY KEY (group_id, username)
        );

        CREATE TABLE IF NOT EXISTS chat_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            group_id TEXT NOT NULL,
            username TEXT NOT NULL,
            sender_name TEXT NOT NULL,
            msg_type TEXT DEFAULT 'text',
            content TEXT NOT NULL,
            attachment_json TEXT DEFAULT '{}',
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS group_assignments (
            id TEXT PRIMARY KEY,
            group_id TEXT NOT NULL,
            created_by TEXT NOT NULL,
            creator_name TEXT NOT NULL,
            title TEXT NOT NULL,
            chapter TEXT DEFAULT 'Bài tập nhóm',
            description TEXT DEFAULT '',
            question TEXT NOT NULL,
            due_date TEXT DEFAULT '',
            xp INTEGER DEFAULT 40,
            created_at INTEGER NOT NULL
        );
    )SQL");

    {
        std::unordered_set<std::string> rm_cols;
        SqliteStmt st(db.raw(), "PRAGMA table_info(custom_roadmaps)");
        while (st.step_row()) rm_cols.insert(st.col_text(1));
        if (rm_cols.find("target_duration") == rm_cols.end()) {
            db.exec("ALTER TABLE custom_roadmaps ADD COLUMN target_duration INTEGER DEFAULT 4");
            db.exec("UPDATE custom_roadmaps SET target_duration = COALESCE(target_weeks, 4)");
        }
        if (rm_cols.find("target_unit") == rm_cols.end()) {
            db.exec("ALTER TABLE custom_roadmaps ADD COLUMN target_unit TEXT DEFAULT 'week'");
        }
    }

    {
        std::unordered_set<std::string> user_cols;
        SqliteStmt st(db.raw(), "PRAGMA table_info(users)");
        while (st.step_row()) user_cols.insert(st.col_text(1));
        if (user_cols.find("role") == user_cols.end()) {
            db.exec("ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'student'");
        }
    }
    {
        std::unordered_set<std::string> sub_cols;
        SqliteStmt st(db.raw(), "PRAGMA table_info(lab_submissions)");
        while (st.step_row()) sub_cols.insert(st.col_text(1));
        const std::vector<std::pair<std::string, std::string>> expected = {
            {"submission_type", "TEXT NOT NULL DEFAULT 'text'"},
            {"file_name", "TEXT"},
            {"file_data", "BLOB"},
            {"answer_url", "TEXT"},
        };
        for (const auto& kv : expected) {
            if (sub_cols.find(kv.first) == sub_cols.end()) {
                db.exec("ALTER TABLE lab_submissions ADD COLUMN " + kv.first + " " + kv.second);
            }
        }
    }

    int64_t now = now_epoch_sec();
    db.exec("BEGIN TRANSACTION");
    try {
        struct SeedUser { const char* uname; const char* email; const char* pw; const char* fname; int xp; int streak; const char* role; };
        const std::vector<SeedUser> seed_users = {
            {"guest", "guest@bnq.edu.vn", "123456", "Bạn (Khách học thử)", 180, 4, "guest"},
            {"gialinh", "linh.dg@bnq.edu.vn", "123456", "Đinh Gia Linh", 620, 12, "student"},
            {"vananh", "anh.nv@bnq.edu.vn", "123456", "Nguyễn Văn Anh", 540, 9, "student"},
            {"hoacuc", "cuc.nh@bnq.edu.vn", "123456", "Nguyễn Hoa Cúc", 470, 7, "student"},
            {"ngocbinh", "binh.pn@bnq.edu.vn", "123456", "Phạm Ngọc Bình", 390, 5, "student"},
        };
        for (const auto& u : seed_users) {
            SqliteStmt st(db.raw(),
                "INSERT OR IGNORE INTO users (username, email, password_hash, full_name, xp, streak, role, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, u.uname);
            st.bind_text(2, u.email);
            st.bind_text(3, hash_pw(u.pw));
            st.bind_text(4, u.fname);
            st.bind_int64(5, u.xp);
            st.bind_int64(6, u.streak);
            st.bind_text(7, u.role);
            st.bind_int64(8, now);
            st.step_done();
        }

        db.exec("UPDATE users SET role='guest' WHERE username='guest'");
        std::string admin_username = ascii_lower(trim(get_env_utf8("BNQ_ADMIN_USERNAME")));
        static const std::unordered_set<std::string> reserved_seed = {"guest", "gialinh", "vananh", "hoacuc", "ngocbinh"};
        if (!admin_username.empty() && reserved_seed.find(admin_username) == reserved_seed.end()) {
            SqliteStmt st(db.raw(), "UPDATE users SET role='admin' WHERE username=?");
            st.bind_text(1, admin_username);
            st.step_done();
        }

        int64_t guest_prog_count = 0;
        {
            SqliteStmt st(db.raw(), "SELECT COUNT(*) FROM user_progress WHERE username='guest'");
            if (st.step_row()) guest_prog_count = st.col_int64(0);
        }
        if (guest_prog_count == 0) {
            auto ins_prog = [&](const char* itype, const char* iid, int64_t ts) {
                SqliteStmt st(db.raw(),
                    "INSERT INTO user_progress (username, item_type, item_id, score, updated_at) VALUES ('guest', ?, ?, 100, ?)");
                st.bind_text(1, itype);
                st.bind_text(2, iid);
                st.bind_int64(3, ts);
                st.step_done();
            };
            ins_prog("chapter", "ch1", now - 7200);
            ins_prog("quiz", "ch1", now - 7000);
            ins_prog("sql", "sql-1", now - 3600);
            db.exec("INSERT OR IGNORE INTO preset_roadmap_state (username, roadmap_id, completed_steps_json, is_active) "
                    "VALUES ('guest', 'rm-standard', '[\"s1\"]', 1)");
        }

        struct SeedGroup { const char* id; const char* name; const char* topic; const char* desc; const char* code; const char* owner; };
        const std::vector<SeedGroup> seed_groups = {
            {"grp-onthi", "Nhóm Ôn Thi CSDL K64", "Tổng hợp Ch.1–6", "Thảo luận đề cương, vẽ ER và ôn thi vấn đáp cuối kỳ.", "BNQ101", "gialinh"},
            {"grp-sql", "Team Thực Hành SQL", "SQL & Subquery", "Chia sẻ query hay trên QLHangHoa, QLSV và sửa lỗi cú pháp.", "SQL202", "vananh"},
            {"grp-er", "Giải Đáp ER & Chuẩn Hóa", "ER · PTH · 3NF", "Cùng tìm khóa, phủ tối thiểu và chuẩn hóa bài tập lớn.", "ER303", "hoacuc"},
        };
        for (const auto& g : seed_groups) {
            {
                SqliteStmt st(db.raw(),
                    "INSERT OR IGNORE INTO chat_groups (id, name, topic, description, invite_code, created_by, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)");
                st.bind_text(1, g.id);
                st.bind_text(2, g.name);
                st.bind_text(3, g.topic);
                st.bind_text(4, g.desc);
                st.bind_text(5, g.code);
                st.bind_text(6, g.owner);
                st.bind_int64(7, now - 86400);
                st.step_done();
            }
            for (const char* member : {"guest", "gialinh", "vananh", "hoacuc"}) {
                SqliteStmt st(db.raw(),
                    "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
                st.bind_text(1, g.id);
                st.bind_text(2, member);
                st.bind_int64(3, now - 80000);
                st.step_done();
            }
        }

        int64_t msg_count = 0;
        {
            SqliteStmt st(db.raw(), "SELECT COUNT(*) FROM chat_messages");
            if (st.step_row()) msg_count = st.col_int64(0);
        }
        if (msg_count == 0) {
            struct SeedMsg { const char* gid; const char* uname; const char* sname; const char* mtype; const char* content; std::string att; int64_t ts; };
            const std::vector<SeedMsg> seed_msgs = {
                {"grp-onthi", "gialinh", "Đinh Gia Linh", "text",
                 "Chào cả nhà! Tối nay nhóm mình ôn lại Quy tắc chuyển ER sang Quan hệ (Chương 3) nhé. Nhớ gõ `@bot <câu hỏi>` nếu cần giải thích nhanh nha!",
                 "{}", now - 5400},
                {"grp-onthi", "vananh", "Nguyễn Văn Anh", "lecture",
                 "Mình vừa xem lại phần tóm tắt trực quan Chương 3 rất dễ hiểu, đặc biệt là mô phỏng Phép Chia (÷).",
                 JsonValue::object({{"chapterId", "ch3"}, {"label", "Chương 3: Mô hình Quan hệ & Đại số"}}).dump(),
                 now - 4800},
                {"grp-sql", "vananh", "Nguyễn Văn Anh", "sql",
                 "Mọi người thử câu query tìm mặt hàng chưa từng được bán trên QLHangHoa này xem:",
                 JsonValue::object({{"db", "QLHangHoa"}, {"sql", "SELECT mah, tenh FROM HANG WHERE mah NOT IN (SELECT mah FROM CHITIETHD);"}}).dump(),
                 now - 3600},
                {"grp-er", "hoacuc", "Nguyễn Hoa Cúc", "text",
                 "Mẹo tìm khóa cực nhanh: tìm tập giao X = U - ⋃(R - L) trước, nếu X⁺ = U thì đó là khóa duy nhất luôn!",
                 "{}", now - 2400},
            };
            for (const auto& m : seed_msgs) {
                SqliteStmt st(db.raw(),
                    "INSERT INTO chat_messages (group_id, username, sender_name, msg_type, content, attachment_json, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)");
                st.bind_text(1, m.gid);
                st.bind_text(2, m.uname);
                st.bind_text(3, m.sname);
                st.bind_text(4, m.mtype);
                st.bind_text(5, m.content);
                st.bind_text(6, m.att);
                st.bind_int64(7, m.ts);
                st.step_done();
            }
        }
        db.exec("COMMIT");
    } catch (...) {
        try { db.exec("ROLLBACK"); } catch (...) {}
        throw;
    }
}

// ---------------------------------------------------------------------------
// Live SQL Sandbox Databases (QLHangHoa, QLSV, COMPANY)
// ---------------------------------------------------------------------------
static SqliteDb build_sandbox_db(const std::string& db_name) {
    SqliteDb db(":memory:");
    if (db_name == "QLHangHoa") {
        db.exec(R"SQL(
            CREATE TABLE KHACH (
                Mak TEXT PRIMARY KEY,
                tenk TEXT NOT NULL,
                diachi TEXT,
                dienthoai TEXT DEFAULT '0'
            );
            CREATE TABLE LOAIHANG (
                Maloai TEXT PRIMARY KEY,
                tenloai TEXT NOT NULL
            );
            CREATE TABLE HANG (
                mah TEXT PRIMARY KEY,
                tenh TEXT NOT NULL,
                slton INTEGER CHECK (slton >= 0),
                maloai TEXT REFERENCES LOAIHANG(Maloai)
            );
            CREATE TABLE HOADON (
                SoHD TEXT PRIMARY KEY,
                ngayHD TEXT,
                Mak TEXT REFERENCES KHACH(Mak)
            );
            CREATE TABLE CHITIETHD (
                SoHD TEXT REFERENCES HOADON(SoHD),
                mah TEXT REFERENCES HANG(mah),
                slb INTEGER CHECK (slb >= 0),
                dgia REAL,
                PRIMARY KEY (SoHD, mah)
            );

            INSERT INTO KHACH VALUES
                ('K01', 'Nguyễn Văn Anh', 'Hà Nội', '0912345001'),
                ('K02', 'Phạm Ngọc Bình', 'Hải Phòng', '0912345002'),
                ('K03', 'Nguyễn Hoa Cúc', 'Quảng Ninh', '0912345003'),
                ('K2000', 'Đinh Gia Linh', 'Hà Nội', '048570581'),
                ('K05', 'Trần Minh Đức', 'Đà Nẵng', '0912345005');

            INSERT INTO LOAIHANG VALUES
                ('L01', 'Văn phòng phẩm'),
                ('L02', 'Thiết bị tin học'),
                ('L03', 'Giấy & Sổ tay');

            INSERT INTO HANG VALUES
                ('H01', 'Bút bi Thiên Long', 250, 'L01'),
                ('H02', 'Chuột không dây Logitech', 45, 'L02'),
                ('H03', 'Giấy A4 Double A', 180, 'L03'),
                ('H04', 'Bàn phím cơ Keychron', 18, 'L02'),
                ('H05', 'Sổ bìa da A5', 120, 'L03'),
                ('H06', 'Máy chiếu Epson X500', 5, 'L02');

            INSERT INTO HOADON VALUES
                ('HD01', '2026-01-15', 'K01'),
                ('HD02', '2026-02-02', 'K02'),
                ('HD03', '2026-02-14', 'K01'),
                ('HD04', '2026-03-01', 'K2000'),
                ('HD05', '2026-03-10', 'K2000'),
                ('HD06', '2026-03-18', 'K2000');

            INSERT INTO CHITIETHD VALUES
                ('HD01', 'H01', 20, 5000),
                ('HD01', 'H03', 5, 85000),
                ('HD02', 'H02', 2, 350000),
                ('HD03', 'H04', 1, 1650000),
                ('HD04', 'H01', 10, 5000),
                ('HD05', 'H03', 3, 85000),
                ('HD06', 'H02', 1, 350000);
        )SQL");
    } else if (db_name == "QLSV") {
        db.exec(R"SQL(
            CREATE TABLE KHOA (Makh TEXT PRIMARY KEY, Vpkh TEXT);
            CREATE TABLE LOP (Malop TEXT PRIMARY KEY, Makh TEXT REFERENCES KHOA(Makh));
            CREATE TABLE SINHVIEN (
                Masv TEXT PRIMARY KEY,
                Hosv TEXT,
                Tensv TEXT,
                Nssv INTEGER,
                Dcsv TEXT,
                Loptr INTEGER,
                Malop TEXT REFERENCES LOP(Malop)
            );
            CREATE TABLE MONHOC (Mamh TEXT PRIMARY KEY, Tenmh TEXT, LT INTEGER, TH INTEGER);
            CREATE TABLE CTHOC (Malop TEXT, HK INTEGER, Mamh TEXT, PRIMARY KEY (Malop, HK, Mamh));
            CREATE TABLE DIEMSV (Masv TEXT, Mamh TEXT, Lan INTEGER, Diem REAL, PRIMARY KEY (Masv, Mamh, Lan));

            INSERT INTO KHOA VALUES ('CNTT', 'Nhà C1 - Tầng 2'), ('KT', 'Nhà B2 - Tầng 1');
            INSERT INTO LOP VALUES ('TH1', 'CNTT'), ('TH2', 'CNTT'), ('KT1', 'KT');

            INSERT INTO SINHVIEN VALUES
                ('SV01', 'Nguyễn Văn', 'Anh', 2005, 'Hà Nội', 1, 'TH1'),
                ('SV02', 'Đinh Gia', 'Linh', 2005, 'Hà Nội', 0, 'TH1'),
                ('SV03', 'Phạm Ngọc', 'Bình', 2005, 'Hải Phòng', 0, 'TH1'),
                ('SV04', 'Nguyễn Hoa', 'Cúc', 2005, 'Quảng Ninh', 1, 'TH2'),
                ('SV05', 'Lê Hoàng', 'Nam', 2005, 'Nam Định', 0, 'TH2');

            INSERT INTO MONHOC VALUES
                ('CSDL', 'Cơ sở dữ liệu', 30, 15),
                ('CTDL', 'Cấu trúc dữ liệu', 30, 15),
                ('MMT', 'Mạng máy tính', 30, 15);

            INSERT INTO CTHOC VALUES
                ('TH1', 1, 'CTDL'), ('TH1', 2, 'CSDL'), ('TH1', 2, 'MMT'),
                ('TH2', 2, 'CSDL');

            INSERT INTO DIEMSV VALUES
                ('SV01', 'CSDL', 1, 8.5),
                ('SV02', 'CSDL', 1, 9.5),
                ('SV03', 'CSDL', 1, 4.0),
                ('SV03', 'CSDL', 2, 7.5),
                ('SV04', 'CSDL', 1, 8.0),
                ('SV05', 'CSDL', 1, 6.5),
                ('SV01', 'CTDL', 1, 8.0),
                ('SV02', 'CTDL', 1, 9.0);
        )SQL");
    } else {
        db.exec(R"SQL(
            CREATE TABLE DEPARTMENT (
                Dnumber INTEGER PRIMARY KEY,
                Dname TEXT,
                Mgr_ssn TEXT,
                Mgr_start_date TEXT
            );
            CREATE TABLE EMPLOYEE (
                Ssn TEXT PRIMARY KEY,
                Fname TEXT,
                Minit TEXT,
                Lname TEXT,
                Bdate TEXT,
                Address TEXT,
                Sex TEXT,
                Salary REAL,
                Super_ssn TEXT,
                Dno INTEGER REFERENCES DEPARTMENT(Dnumber)
            );
            CREATE TABLE DEPT_LOCATIONS (Dnumber INTEGER, Dlocation TEXT, PRIMARY KEY (Dnumber, Dlocation));
            CREATE TABLE PROJECT (Pnumber INTEGER PRIMARY KEY, Pname TEXT, Plocation TEXT, Dnum INTEGER);
            CREATE TABLE WORKS_ON (Essn TEXT, Pno INTEGER, Hours REAL, PRIMARY KEY (Essn, Pno));
            CREATE TABLE DEPENDENT (Essn TEXT, Dependent_name TEXT, Sex TEXT, Bdate TEXT, Relationship TEXT, PRIMARY KEY (Essn, Dependent_name));

            INSERT INTO DEPARTMENT VALUES
                (5, 'Research', '333445555', '1988-05-22'),
                (4, 'Administration', '987654321', '1995-01-01'),
                (1, 'Headquarters', '888665555', '1981-06-19');

            INSERT INTO EMPLOYEE VALUES
                ('123456789', 'John', 'B', 'Smith', '1965-01-09', '731 Fondren, Houston, TX', 'M', 30000, '333445555', 5),
                ('333445555', 'Franklin', 'T', 'Wong', '1955-12-08', '638 Voss, Houston, TX', 'M', 40000, '888665555', 5),
                ('999887777', 'Alicia', 'J', 'Zelaya', '1968-01-19', '3321 Castle, Spring, TX', 'F', 25000, '987654321', 4),
                ('987654321', 'Jennifer', 'S', 'Wallace', '1941-06-20', '291 Berry, Bellaire, TX', 'F', 43000, '888665555', 4),
                ('888665555', 'James', 'E', 'Borg', '1937-11-10', '450 Stone, Houston, TX', 'M', 55000, NULL, 1);

            INSERT INTO DEPT_LOCATIONS VALUES (1, 'Houston'), (4, 'Stafford'), (5, 'Bellaire'), (5, 'Sugarland');
            INSERT INTO PROJECT VALUES
                (1, 'ProductX', 'Bellaire', 5),
                (2, 'ProductY', 'Sugarland', 5),
                (10, 'Computerization', 'Stafford', 4),
                (20, 'Reorganization', 'Houston', 1);

            INSERT INTO WORKS_ON VALUES
                ('123456789', 1, 32.5), ('123456789', 2, 7.5),
                ('333445555', 2, 10.0), ('333445555', 10, 10.0),
                ('999887777', 10, 30.0), ('987654321', 20, 15.0);

            INSERT INTO DEPENDENT VALUES
                ('333445555', 'Alice', 'F', '1986-04-05', 'Daughter'),
                ('123456789', 'Michael', 'M', '1988-01-04', 'Son');
        )SQL");
    }
    return db;
}

static JsonValue get_schema_info(const std::string& db_name) {
    SqliteDb db = build_sandbox_db(db_name);
    JsonValue tables = JsonValue::array();
    std::vector<std::string> table_names;
    {
        SqliteStmt st(db.raw(), "SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid");
        while (st.step_row()) table_names.push_back(st.col_text(0));
    }
    for (const auto& tname : table_names) {
        JsonValue cols = JsonValue::array();
        {
            SqliteStmt st(db.raw(), "PRAGMA table_info(" + tname + ")");
            while (st.step_row()) {
                cols.push_back(JsonValue::object({
                    {"name", st.col_text(1)},
                    {"type", st.col_text(2)},
                    {"pk", st.col_int64(5) != 0},
                }));
            }
        }
        JsonValue sample = JsonValue::array();
        {
            SqliteStmt st(db.raw(), "SELECT * FROM " + tname + " LIMIT 4");
            while (st.step_row()) sample.push_back(st.row_to_object());
        }
        tables.push_back(JsonValue::object({
            {"name", tname},
            {"columns", cols},
            {"sample", sample},
        }));
    }
    return tables;
}

static const JsonValue* find_sql_challenge(const std::string& challenge_id) {
    if (challenge_id.empty()) return nullptr;
    for (const auto& ch : get_sql_challenges().as_array()) {
        if (ch.get_string("id") == challenge_id) return &ch;
    }
    return nullptr;
}

static JsonValue run_sql_sandbox(const std::string& db_name, const std::string& sql_text, const std::string& challenge_id = "") {
    std::string cleaned = trim(sql_text);
    if (cleaned.empty()) {
        return JsonValue::object({{"ok", false}, {"error", "Bạn chưa nhập câu lệnh SQL nào."}});
    }

    std::string upper = ascii_upper(cleaned);
    for (const char* tok : {"ATTACH ", "DETACH ", "PRAGMA ", "VACUUM"}) {
        if (upper.find(tok) != std::string::npos) {
            return JsonValue::object({{"ok", false}, {"error", "Lệnh hệ thống này bị giới hạn trong môi trường Sandbox."}});
        }
    }

    std::string note;
    std::string exec_sql = cleaned;
    if (upper.find("LIMIT") == std::string::npos) {
        static const std::regex top_re(R"(^\s*SELECT\s+(DISTINCT\s+)?TOP\s+(\d+)\s+([\s\S]+)$)", std::regex::icase);
        std::smatch m;
        if (std::regex_match(cleaned, m, top_re)) {
            std::string distinct_kw = m[1].matched ? m[1].str() : "";
            std::string n_val = m[2].str();
            std::string rest = rtrim(m[3].str());
            while (!rest.empty() && rest.back() == ';') rest.pop_back();
            exec_sql = "SELECT " + distinct_kw + rest + " LIMIT " + n_val + ";";
            note = "Đã tự động chuyển `TOP " + n_val + "` (SQL Server) sang `LIMIT " + n_val + "` (SQLite) cho bạn!";
        }
    }

    SqliteDb db = build_sandbox_db(db_name);
    auto t0 = std::chrono::steady_clock::now();
    try {
        // Split statements on ';' (respecting single-quoted SQL literals)
        std::vector<std::string> statements;
        std::string cur_stmt;
        bool in_sq = false;
        for (size_t i = 0; i < exec_sql.size(); ++i) {
            char c = exec_sql[i];
            if (c == '\'') {
                cur_stmt.push_back(c);
                if (in_sq && i + 1 < exec_sql.size() && exec_sql[i + 1] == '\'') {
                    cur_stmt.push_back(exec_sql[++i]);
                } else {
                    in_sq = !in_sq;
                }
            } else if (c == ';' && !in_sq) {
                std::string s = trim(cur_stmt);
                if (!s.empty()) statements.push_back(s);
                cur_stmt.clear();
            } else {
                cur_stmt.push_back(c);
            }
        }
        std::string tail = trim(cur_stmt);
        if (!tail.empty()) statements.push_back(tail);

        JsonValue columns = JsonValue::array();
        JsonValue rows = JsonValue::array();
        int64_t affected = 0;

        for (const auto& stmt_sql : statements) {
            SqliteStmt st(db.raw(), stmt_sql);
            int col_count = sqlite3_column_count(st.raw());
            if (col_count > 0) {
                columns = JsonValue::array();
                for (int i = 0; i < col_count; ++i) {
                    const char* cname = sqlite3_column_name(st.raw(), i);
                    columns.push_back(JsonValue(cname ? cname : ""));
                }
                rows = JsonValue::array();
                while (st.step_row()) {
                    JsonValue row = JsonValue::array();
                    for (int i = 0; i < col_count; ++i) {
                        row.push_back(st.col_json(i));
                    }
                    rows.push_back(std::move(row));
                }
            } else {
                st.step_done();
                int chg = sqlite3_changes(db.raw());
                if (chg > 0) affected += chg;
            }
        }

        double elapsed_raw = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
        double elapsed_ms = std::round(elapsed_raw * 100.0) / 100.0;

        JsonValue passed(nullptr);
        std::string grade_msg;
        if (!challenge_id.empty()) {
            const JsonValue* ch = find_sql_challenge(challenge_id);
            if (ch) {
                SqliteDb sol_db = build_sandbox_db(ch->get_string("db"));
                SqliteStmt sol_st(sol_db.raw(), ch->get_string("solution"));
                int sol_cols = sqlite3_column_count(sol_st.raw());
                JsonValue sol_rows = JsonValue::array();
                while (sol_st.step_row()) {
                    JsonValue row = JsonValue::array();
                    for (int i = 0; i < sol_cols; ++i) row.push_back(sol_st.col_json(i));
                    sol_rows.push_back(std::move(row));
                }
                bool is_pass = false;
                if (ascii_upper(ch->get_string("solution")).find("ORDER BY") != std::string::npos) {
                    is_pass = (rows == sol_rows);
                } else {
                    std::vector<std::string> a, b;
                    for (const auto& r : rows.as_array()) a.push_back(r.dump());
                    for (const auto& r : sol_rows.as_array()) b.push_back(r.dump());
                    std::sort(a.begin(), a.end());
                    std::sort(b.begin(), b.end());
                    is_pass = (a == b);
                }
                passed = JsonValue(is_pass);
                if (is_pass) {
                    grade_msg = "Chính xác! Bạn nhận +" + std::to_string(ch->get_int("xp")) + " XP.";
                } else {
                    grade_msg = "Kết quả chưa khớp hoàn toàn (cần " + std::to_string(sol_rows.size()) +
                                " dòng, hiện trả về " + std::to_string(rows.size()) + " dòng). Thử xem gợi ý nhé!";
                }
            }
        }

        return JsonValue::object({
            {"ok", true},
            {"columns", columns},
            {"rows", rows},
            {"rowCount", rows.size()},
            {"affected", affected},
            {"elapsedMs", elapsed_ms},
            {"note", note},
            {"passed", passed},
            {"gradeMsg", grade_msg},
        });
    } catch (const std::exception& exc) {
        return JsonValue::object({{"ok", false}, {"error", exc.what()}});
    }
}

// ---------------------------------------------------------------------------
// PDF Text Extraction (zlib) & Lecture Study Kit Parser
// ---------------------------------------------------------------------------
static bool zlib_decompress_bytes(const uint8_t* src, size_t src_len, std::string& out) {
    out.clear();
    z_stream zs{};
    if (inflateInit(&zs) != Z_OK) return false;
    zs.next_in = const_cast<Bytef*>(reinterpret_cast<const Bytef*>(src));
    zs.avail_in = static_cast<uInt>(src_len);

    char buf[16384];
    int ret = Z_OK;
    constexpr size_t MAX_DECOMPRESSED = 8 * 1024 * 1024;
    do {
        zs.next_out = reinterpret_cast<Bytef*>(buf);
        zs.avail_out = sizeof(buf);
        ret = inflate(&zs, 0);
        size_t produced = sizeof(buf) - zs.avail_out;
        if (produced > 0) {
            if (out.size() + produced > MAX_DECOMPRESSED) {
                inflateEnd(&zs);
                return false;
            }
            out.append(buf, produced);
        }
    } while (ret == Z_OK);

    inflateEnd(&zs);
    return ret == Z_STREAM_END;
}

static std::string extract_text_from_pdf_bytes(const std::vector<uint8_t>& raw_bytes) {
    std::string raw_str(reinterpret_cast<const char*>(raw_bytes.data()), raw_bytes.size());
    std::vector<std::string> streams;
    streams.push_back(raw_str);

    // Find stream\r?\n ... \r?\nendstream blocks
    size_t pos = 0;
    while (pos < raw_str.size()) {
        size_t s_pos = raw_str.find("stream", pos);
        if (s_pos == std::string::npos) break;
        size_t data_start = s_pos + 6;
        if (data_start < raw_str.size() && raw_str[data_start] == '\r') ++data_start;
        if (data_start >= raw_str.size() || raw_str[data_start] != '\n') {
            pos = s_pos + 6;
            continue;
        }
        ++data_start;
        size_t e_pos = raw_str.find("endstream", data_start);
        if (e_pos == std::string::npos) break;
        size_t data_end = e_pos;
        if (data_end > data_start && raw_str[data_end - 1] == '\n') --data_end;
        if (data_end > data_start && raw_str[data_end - 1] == '\r') --data_end;
        if (data_end > data_start) {
            std::string decomp;
            if (zlib_decompress_bytes(reinterpret_cast<const uint8_t*>(raw_str.data() + data_start),
                                      data_end - data_start, decomp)) {
                streams.push_back(std::move(decomp));
            }
        }
        pos = e_pos + 9;
    }

    std::vector<std::string> chunks;
    for (const auto& st : streams) {
        size_t i = 0;
        while (i < st.size()) {
            size_t lp = st.find('(', i);
            if (lp == std::string::npos) break;
            size_t j = lp + 1;
            bool ok = true;
            while (j < st.size() && st[j] != ')') {
                if (st[j] == '(' || st[j] == '\\' || (j - lp - 1) >= 200) {
                    ok = false;
                    break;
                }
                ++j;
            }
            size_t slen = j - (lp + 1);
            if (ok && j < st.size() && st[j] == ')' && slen >= 2 && slen <= 200) {
                size_t k = j + 1;
                while (k < st.size() && (st[k] == ' ' || st[k] == '\t' || st[k] == '\r' || st[k] == '\n')) ++k;
                if (k + 1 < st.size() && st[k] == 'T' && st[k + 1] == 'j') {
                    std::string candidate = st.substr(lp + 1, slen);
                    std::wstring w = utf8_to_wide(candidate);
                    size_t printable = 0;
                    for (wchar_t wc : w) {
                        if (wc >= 32 && wc != 127) ++printable;
                    }
                    if (!w.empty() && static_cast<double>(printable) > static_cast<double>(w.size()) * 0.7) {
                        chunks.push_back(wide_to_utf8(w));
                    }
                    i = k + 2;
                    continue;
                }
            }
            i = lp + 1;
        }
    }

    std::string joined;
    for (size_t idx = 0; idx < chunks.size(); ++idx) {
        if (idx > 0) joined.push_back('\n');
        joined += chunks[idx];
    }
    static const std::regex multi_nl(R"(\n{3,})");
    joined = std::regex_replace(joined, multi_nl, "\n\n");
    return trim(joined);
}

static bool is_heading_line(const std::string& s) {
    if (s.empty()) return false;
    if (s[0] == '#') return true;

    // ^(Chương|Phần|Bài|Mục|CHƯƠNG|PHẦN)\s+\d+
    for (const char* prefix : {"Chương ", "Phần ", "Bài ", "Mục ", "CHƯƠNG ", "PHẦN "}) {
        size_t plen = std::strlen(prefix);
        if (s.size() > plen && s.compare(0, plen, prefix) == 0) {
            size_t j = plen;
            while (j < s.size() && (s[j] == ' ' || s[j] == '\t')) ++j;
            if (j < s.size() && s[j] >= '0' && s[j] <= '9') return true;
        }
    }

    // ^\d+(\.\d+)?[\.\)]\s+[A-ZÀ-Ỹ]
    size_t i = 0;
    while (i < s.size() && s[i] >= '0' && s[i] <= '9') ++i;
    if (i > 0 && i < s.size()) {
        if (s[i] == '.' && i + 1 < s.size() && s[i + 1] >= '0' && s[i + 1] <= '9') {
            ++i;
            while (i < s.size() && s[i] >= '0' && s[i] <= '9') ++i;
        }
        if (i < s.size() && (s[i] == '.' || s[i] == ')')) {
            ++i;
            size_t ws = i;
            while (i < s.size() && (s[i] == ' ' || s[i] == '\t')) ++i;
            if (i > ws && i < s.size()) {
                std::wstring rest_w = utf8_to_wide(s.substr(i));
                if (!rest_w.empty() && IsCharUpperW(rest_w[0])) return true;
            }
        }
    }

    // len(s) < 70 and s.isupper() and len(s) > 4
    std::wstring w = utf8_to_wide(s);
    if (w.size() > 4 && w.size() < 70) {
        bool has_alpha = false;
        bool all_upper = true;
        for (wchar_t ch : w) {
            if (IsCharAlphaW(ch)) {
                has_alpha = true;
                if (!IsCharUpperW(ch)) {
                    all_upper = false;
                    break;
                }
            }
        }
        if (has_alpha && all_upper) return true;
    }
    return false;
}

static std::string strip_bullet_prefix(const std::string& s) {
    // ^[-*•+]\s+
    size_t pos = 0;
    if (!s.empty() && (s[0] == '-' || s[0] == '*' || s[0] == '+')) {
        pos = 1;
    } else if (s.size() >= 3 && s.compare(0, 3, "•") == 0) {
        pos = 3;
    }
    if (pos > 0 && pos < s.size() && (s[pos] == ' ' || s[pos] == '\t')) {
        while (pos < s.size() && (s[pos] == ' ' || s[pos] == '\t')) ++pos;
        return s.substr(pos);
    }
    return s;
}

static std::pair<JsonValue, JsonValue> parse_lecture_to_study_kit(const std::string& title, const std::string& raw_text) {
    std::vector<std::string> lines;
    {
        std::istringstream iss(raw_text);
        std::string ln;
        while (std::getline(iss, ln)) {
            lines.push_back(rtrim(ln));
        }
    }

    struct Section {
        std::string id;
        std::string title;
        std::vector<std::string> bullets;
        std::vector<std::string> code;
        std::string highlight;
    };

    std::vector<Section> sections;
    Section current{"sec-1", title.empty() ? "Nội dung tổng quan" : title, {}, {}, ""};
    auto push_current = [&]() {
        if (!current.bullets.empty() || !current.code.empty() || !current.highlight.empty()) {
            sections.push_back(current);
        }
    };

    int sec_idx = 1;
    bool in_code = false;
    std::vector<std::string> code_buf;

    for (const auto& ln : lines) {
        std::string s = trim(ln);
        if (s.rfind("```", 0) == 0) {
            if (in_code) {
                std::string block;
                for (size_t i = 0; i < code_buf.size(); ++i) {
                    if (i > 0) block.push_back('\n');
                    block += code_buf[i];
                }
                current.code.push_back(block);
                code_buf.clear();
                in_code = false;
            } else {
                in_code = true;
            }
            continue;
        }
        if (in_code) {
            code_buf.push_back(ln);
            continue;
        }
        if (s.empty()) continue;

        if (is_heading_line(s)) {
            push_current();
            ++sec_idx;
            size_t h = 0;
            while (h < s.size() && s[h] == '#') ++h;
            while (h < s.size() && (s[h] == ' ' || s[h] == '\t')) ++h;
            std::string clean_title = s.substr(h);
            current = Section{"sec-" + std::to_string(sec_idx), clean_title, {}, {}, ""};
        } else {
            std::string clean_bullet = strip_bullet_prefix(s);
            std::string lower_b = utf8_lower(clean_bullet);
            bool is_hl = (lower_b.find("lưu ý") != std::string::npos ||
                          lower_b.find("chú ý") != std::string::npos ||
                          lower_b.find("quan trọng") != std::string::npos ||
                          lower_b.find("ghi nhớ") != std::string::npos ||
                          lower_b.find("định nghĩa:") != std::string::npos);
            if (is_hl) {
                current.highlight = clean_bullet;
            } else {
                current.bullets.push_back(clean_bullet);
            }
        }
    }
    push_current();

    if (sections.empty()) {
        sections.push_back(Section{
            "sec-1",
            title,
            {"File đã được tải lên thành công. Bạn có thể xem file gốc trực tiếp bên cạnh hoặc thêm ghi chú tóm tắt cho từng phần để hệ thống tạo thẻ ghi nhớ (Flashcard)!"},
            {},
            "Mẹo: Tải file .md hoặc .txt có tiêu đề (# Mục 1, 1. Khái niệm...) để BNQ tự động chia chương và tạo Flashcards thông minh."
        });
    }

    JsonValue sec_arr = JsonValue::array();
    JsonValue fc_arr = JsonValue::array();

    for (const auto& sec : sections) {
        JsonValue b_arr = JsonValue::array();
        for (const auto& b : sec.bullets) b_arr.push_back(b);
        JsonValue c_arr = JsonValue::array();
        for (const auto& c : sec.code) c_arr.push_back(c);
        sec_arr.push_back(JsonValue::object({
            {"id", sec.id},
            {"title", sec.title},
            {"bullets", b_arr},
            {"code", c_arr},
            {"highlight", sec.highlight},
        }));
    }

    for (const auto& sec : sections) {
        if (!sec.bullets.empty()) {
            std::string back;
            size_t lim = std::min<size_t>(3, sec.bullets.size());
            for (size_t i = 0; i < lim; ++i) {
                if (i > 0) back += " • ";
                back += sec.bullets[i];
            }
            fc_arr.push_back(JsonValue::object({
                {"front", "Ý chính của phần '" + sec.title + "' là gì?"},
                {"back", back},
            }));
        }
        for (const auto& b : sec.bullets) {
            size_t colon = b.find(':');
            size_t blen = utf8_codepoint_len(b);
            if (colon != std::string::npos && blen > 10 && blen < 260) {
                std::string left = trim(b.substr(0, colon));
                std::string right = trim(b.substr(colon + 1));
                size_t llen = utf8_codepoint_len(left);
                size_t rlen = utf8_codepoint_len(right);
                if (llen > 2 && llen < 60 && rlen > 5) {
                    fc_arr.push_back(JsonValue::object({
                        {"front", "Khái niệm: " + left + "?"},
                        {"back", right},
                    }));
                    if (fc_arr.size() >= 12) break;
                }
            }
        }
        if (fc_arr.size() >= 12) break;
    }

    if (fc_arr.size() == 0) {
        fc_arr.push_back(JsonValue::object({
            {"front", "Mục tiêu chính của '" + title + "'"},
            {"back", "Ôn tập kiến thức trọng tâm trong tài liệu bạn đã tải lên."},
        }));
    }

    return {sec_arr, fc_arr};
}

// ---------------------------------------------------------------------------
// Smart Group Chat Bot Helper (@bot)
// ---------------------------------------------------------------------------
static std::string generate_bot_reply(const std::string& query_text) {
    std::string q = utf8_lower(query_text);
    if (q.find("3nf") != std::string::npos || q.find("chuẩn") != std::string::npos || q.find("bcnf") != std::string::npos) {
        return "🤖 **Trợ lý BNQ**: Nhớ nhanh 4 dạng chuẩn:\n"
               "• **1NF**: Giá trị đơn, không đa trị.\n"
               "• **2NF**: Không phụ thuộc vào 1 phần khóa ghép.\n"
               "• **3NF**: Không phụ thuộc bắc cầu qua thuộc tính không khóa.\n"
               "• **BCNF**: Mọi vế trái của PTH không hiển nhiên đều phải là siêu khóa!";
    }
    if (q.find("join") != std::string::npos || q.find("kết nối") != std::string::npos) {
        return "🤖 **Trợ lý BNQ**: Phân biệt nhanh JOIN:\n"
               "• `INNER JOIN`: Chỉ lấy dòng khớp ở cả 2 bảng.\n"
               "• `LEFT JOIN`: Lấy hết bảng trái, bên phải thiếu thì điền `NULL`.\n"
               "• `Natural Join (*)` trong Đại số quan hệ tự bỏ 1 cột trùng tên!";
    }
    if (q.find("khóa") != std::string::npos || q.find("bao đóng") != std::string::npos || q.find("pth") != std::string::npos) {
        return "🤖 **Trợ lý BNQ**: Mẹo tìm khóa $R(U, F)$:\n"
               "1) Tìm $X = U - \\bigcup(R - L)$ (chữ chỉ ở vế trái hoặc vắng mặt -> luôn thuộc mọi khóa).\n"
               "2) Tính $X^+$: nếu $X^+ = U$ thì $X$ là khóa duy nhất!\n"
               "3) Nếu chưa đủ $U$, bạn vào **Chương 5 -> Máy giải Bao đóng & Tìm khóa** để chạy từng bước nhé.";
    }
    if (q.find("er") != std::string::npos || q.find("thực thể") != std::string::npos) {
        return "🤖 **Trợ lý BNQ**: Khi chuyển ER -> Quan hệ:\n"
               "• **1-N**: Đem khóa chính bên 1 sang làm khóa ngoại bên N.\n"
               "• **M-N / Đa trị / Bậc > 2**: Tách thành 1 bảng mới!\n"
               "• **Thực thể yếu**: Khóa chính = Khóa chủ + Khóa cục bộ.";
    }
    return "🤖 **Trợ lý BNQ**: Mình đã nhận câu hỏi của nhóm! Bạn có thể hỏi mình về `@bot 3NF`, `@bot JOIN`, `@bot tìm khóa`, `@bot chuyển ER`, hoặc chia sẻ trực tiếp câu SQL bằng nút **📎 Chia sẻ SQL** nhé!";
}

// ---------------------------------------------------------------------------
// HTTP Request / Response Structures & Socket I/O
// ---------------------------------------------------------------------------
struct HttpRequest {
    std::string method;
    std::string raw_target;
    std::string path;
    std::string query;
    std::unordered_map<std::string, std::string> headers; // lower-cased keys
    std::string body;
    size_t content_length = 0;
    std::string remote_ip;

    std::string header(const std::string& key, const std::string& def = "") const {
        auto it = headers.find(ascii_lower(key));
        return (it != headers.end()) ? it->second : def;
    }
};

struct HttpResponse {
    int status = 200;
    std::vector<std::pair<std::string, std::string>> headers;
    std::vector<uint8_t> body;

    void set_header(const std::string& k, const std::string& v) {
        headers.emplace_back(k, v);
    }
};

static const char* status_text(int code) {
    switch (code) {
        case 200: return "OK";
        case 204: return "No Content";
        case 302: return "Found";
        case 400: return "Bad Request";
        case 401: return "Unauthorized";
        case 403: return "Forbidden";
        case 404: return "Not Found";
        case 405: return "Method Not Allowed";
        case 409: return "Conflict";
        case 413: return "Payload Too Large";
        case 500: return "Internal Server Error";
        case 503: return "Service Unavailable";
        default: return "OK";
    }
}

static bool send_all(SOCKET sock, const char* data, size_t len) {
    size_t sent = 0;
    while (sent < len) {
        int n = send(sock, data + sent, static_cast<int>(std::min<size_t>(len - sent, 65536)), 0);
        if (n <= 0) return false;
        sent += static_cast<size_t>(n);
    }
    return true;
}

static void send_http_response(SOCKET sock, const HttpResponse& res) {
    std::ostringstream oss;
    oss << "HTTP/1.1 " << res.status << " " << status_text(res.status) << "\r\n";
    bool has_cl = false;
    for (const auto& kv : res.headers) {
        if (ascii_lower(kv.first) == "content-length") has_cl = true;
        oss << kv.first << ": " << kv.second << "\r\n";
    }
    if (!has_cl) {
        oss << "Content-Length: " << res.body.size() << "\r\n";
    }
    oss << "Connection: close\r\n\r\n";
    std::string head = oss.str();
    if (!send_all(sock, head.data(), head.size())) return;
    if (!res.body.empty()) {
        send_all(sock, reinterpret_cast<const char*>(res.body.data()), res.body.size());
    }
}

static HttpResponse make_json_response(const JsonValue& data, int status = 200) {
    std::string body = data.dump(false);
    HttpResponse res;
    res.status = status;
    res.set_header("Content-Type", "application/json; charset=utf-8");
    res.set_header("Cache-Control", "no-store");
    res.body.assign(body.begin(), body.end());
    return res;
}

static HttpResponse make_oauth_popup_result(const JsonValue& result, int status = 200, const std::string& clear_cookie = "") {
    std::string nonce = token_urlsafe(18);
    std::string payload = result.dump(true);
    // Replace "</" with "<\/"
    size_t pos = 0;
    while ((pos = payload.find("</", pos)) != std::string::npos) {
        payload.replace(pos, 2, "<\\/");
        pos += 3;
    }

    std::string page =
        "<!doctype html>\n"
        "<html lang=\"vi\"><head><meta charset=\"utf-8\"><title>Đăng nhập BNQ</title></head>\n"
        "<body><p id=\"result\">Đang hoàn tất đăng nhập…</p>\n"
        "<script nonce=\"" + nonce + "\">\n"
        "const result = " + payload + ";\n"
        "if (window.opener && !window.opener.closed) {\n"
        "  window.history.replaceState(null, \"\", window.location.pathname);\n"
        "  window.opener.postMessage({ type: \"bnq-oauth-result\", ...result }, window.location.origin);\n"
        "  window.close();\n"
        "} else {\n"
        "  document.getElementById(\"result\").textContent = result.error || \"Đăng nhập xong. Bạn có thể đóng cửa sổ này.\";\n"
        "}\n"
        "</script></body></html>";

    HttpResponse res;
    res.status = status;
    res.set_header("Content-Type", "text/html; charset=utf-8");
    res.set_header("Cache-Control", "no-store");
    res.set_header("Referrer-Policy", "no-referrer");
    res.set_header("X-Content-Type-Options", "nosniff");
    if (!clear_cookie.empty()) {
        res.set_header("Set-Cookie", clear_cookie);
    }
    res.set_header("Content-Security-Policy",
        "default-src 'none'; script-src 'nonce-" + nonce + "'; base-uri 'none'; frame-ancestors 'none'");
    res.body.assign(page.begin(), page.end());
    return res;
}

static HttpResponse make_file_response(const fs::path& fpath, const std::string& content_type,
                                       const std::string& download_name, bool as_attachment = false) {
    std::vector<uint8_t> data;
    if (!read_file_bytes(fpath, data)) {
        return make_json_response(JsonValue::object({{"error", "File not found"}}), 404);
    }
    HttpResponse res;
    res.status = 200;
    res.set_header("Content-Type", content_type);
    std::string disp = as_attachment ? "attachment" : "inline";
    res.set_header("Content-Disposition", disp + "; filename*=UTF-8''" + url_encode(download_name));
    res.body = std::move(data);
    return res;
}

// ---------------------------------------------------------------------------
// Auth & OAuth Helpers
// ---------------------------------------------------------------------------
static std::optional<JsonValue> get_session_user(const HttpRequest& req) {
    std::string token = trim(req.header("X-BNQ-Session"));
    if (token.empty()) return std::nullopt;
    std::string token_hash = sha256_hex(token);
    SqliteDb db = get_db();
    SqliteStmt st(db.raw(),
        "SELECT u.username, u.email, u.full_name, u.xp, u.streak, u.role, COALESCE(u.status, 'active') AS status "
        "FROM auth_sessions s JOIN users u ON u.username=s.username "
        "WHERE s.token_hash=? AND s.expires_at>?");
    st.bind_text(1, token_hash);
    st.bind_int64(2, now_epoch_sec());
    if (st.step_row()) {
        JsonValue u = st.row_to_object();
        if (u.get_string("status", "active") == "locked") {
            return std::nullopt;
        }
        return u;
    }
    return std::nullopt;
}

static std::string get_username_from_req(const HttpRequest& req) {
    const auto user = get_session_user(req);
    return user ? user->get_string("username") : "guest";
}

static bool require_roles(const HttpRequest& req, const std::unordered_set<std::string>& roles,
                          JsonValue& out_user, HttpResponse& err_res) {
    auto u = get_session_user(req);
    if (!u.has_value()) {
        err_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng đăng nhập để tiếp tục."}}), 401);
        return false;
    }
    if (roles.find(u->get_string("role")) == roles.end()) {
        err_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tài khoản không có quyền truy cập chức năng này."}}), 403);
        return false;
    }
    out_user = std::move(*u);
    return true;
}

struct OAuthResolvedConfig {
    const OAuthProviderConfig* settings = nullptr;
    std::string client_id;
    std::string client_secret;
    std::string base_url;
    bool configured = false;
};

static OAuthResolvedConfig get_oauth_configuration(const std::string& provider) {
    OAuthResolvedConfig res;
    auto it = OAUTH_PROVIDERS.find(provider);
    if (it == OAUTH_PROVIDERS.end()) return res;
    res.settings = &it->second;

    std::string cid = trim(get_env_utf8(res.settings->client_id_env));
    std::string csec = trim(get_env_utf8(res.settings->client_secret_env));
    std::string base_url = trim(get_env_utf8("BNQ_PUBLIC_BASE_URL"));
    while (!base_url.empty() && base_url.back() == '/') base_url.pop_back();

    ParsedUrl parsed = parse_url(base_url);
    bool is_local = (parsed.hostname == "localhost" || parsed.hostname == "127.0.0.1" || parsed.hostname == "::1");
    if (cid.empty() || csec.empty() || !parsed.valid ||
        (parsed.scheme != "http" && parsed.scheme != "https") ||
        parsed.hostname.empty() ||
        (parsed.path != "" && parsed.path != "/") ||
        !parsed.query.empty() || !parsed.fragment.empty() ||
        !parsed.username.empty() || !parsed.password.empty() ||
        (parsed.scheme != "https" && !is_local)) {
        return res;
    }

    res.client_id = cid;
    res.client_secret = csec;
    res.base_url = base_url;
    res.configured = true;
    return res;
}

static std::string title_case_ascii(std::string s) {
    if (!s.empty() && s[0] >= 'a' && s[0] <= 'z') s[0] = static_cast<char>(s[0] - 'a' + 'A');
    return s;
}

static HttpResponse handle_oauth_start(const std::string& provider) {
    auto cfg = get_oauth_configuration(provider);
    if (!cfg.settings) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Nhà cung cấp đăng nhập không hợp lệ."}}), 404);
    }
    if (!cfg.configured) {
        return make_oauth_popup_result(
            JsonValue::object({{"error", "OAuth " + title_case_ascii(provider) + " chưa được cấu hình trên máy chủ."}}),
            503
        );
    }

    std::string state = token_urlsafe(32);
    std::string verifier = token_urlsafe(64);
    auto vhash = sha256_bytes(reinterpret_cast<const uint8_t*>(verifier.data()), verifier.size());
    std::string challenge = base64url_encode(vhash.data(), vhash.size(), true);

    int64_t now = now_epoch_sec();
    {
        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(), "DELETE FROM oauth_states WHERE expires_at <= ?");
            st.bind_int64(1, now);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "INSERT INTO oauth_states (state, provider, code_verifier, expires_at) VALUES (?, ?, ?, ?)");
            st.bind_text(1, state);
            st.bind_text(2, provider);
            st.bind_text(3, verifier);
            st.bind_int64(4, now + 600);
            st.step_done();
        }
    }

    std::string redirect_uri = cfg.base_url + "/auth/" + provider + "/callback";
    std::vector<std::pair<std::string, std::string>> params = {
        {"client_id", cfg.client_id},
        {"redirect_uri", redirect_uri},
        {"response_type", "code"},
        {"scope", cfg.settings->scope},
        {"state", state},
        {"code_challenge", challenge},
        {"code_challenge_method", "S256"},
    };
    if (provider == "google") {
        params.emplace_back("prompt", "select_account");
    }

    HttpResponse res;
    res.status = 302;
    res.set_header("Location", cfg.settings->authorize_url + "?" + url_encode_form(params));
    res.set_header("Cache-Control", "no-store");
    res.set_header("Referrer-Policy", "no-referrer");
    std::string cookie_attrs = "HttpOnly; SameSite=Lax; Path=/auth/" + provider + "/callback; Max-Age=600";
    if (cfg.base_url.rfind("https://", 0) == 0) {
        cookie_attrs += "; Secure";
    }
    res.set_header("Set-Cookie", "bnq_oauth_" + state + "=" + state + "; " + cookie_attrs);
    return res;
}

static std::pair<JsonValue, std::string> fetch_oauth_profile(const std::string& provider, const std::string& access_token) {
    const auto& settings = OAUTH_PROVIDERS.at(provider);
    JsonValue profile = oauth_json_request(
        settings.profile_url,
        nullptr,
        {{"Authorization", "Bearer " + access_token}}
    );
    if (!profile.is_object()) {
        throw std::runtime_error("Không thể đọc hồ sơ từ nhà cung cấp OAuth.");
    }

    if (provider == "github" && profile.get_string("email").empty()) {
        JsonValue emails = oauth_json_request(
            "https://api.github.com/user/emails",
            nullptr,
            {{"Authorization", "Bearer " + access_token}, {"Accept", "application/vnd.github+json"}}
        );
        if (emails.is_array()) {
            const JsonValue* first_verified = nullptr;
            const JsonValue* primary_verified = nullptr;
            for (const auto& item : emails.as_array()) {
                if (item.is_object() && item.get_bool("verified")) {
                    if (!first_verified) first_verified = &item;
                    if (item.get_bool("primary")) {
                        primary_verified = &item;
                        break;
                    }
                }
            }
            const JsonValue* chosen = primary_verified ? primary_verified : first_verified;
            if (chosen && !chosen->get_string("email").empty()) {
                profile.set("email", chosen->get_string("email"));
            }
        }
    }

    std::string subject = trim(profile.get("sub").to_plain_string());
    if (subject.empty()) subject = trim(profile.get("id").to_plain_string());
    if (subject.empty()) {
        throw std::runtime_error("Nhà cung cấp không trả về mã định danh tài khoản.");
    }
    return {profile, subject};
}

static JsonValue create_oauth_session(const std::string& provider, const JsonValue& profile, const std::string& subject) {
    std::string digest = sha256_hex(provider + ":" + subject);
    std::string email = trim(profile.get("email").to_plain_string());
    if (email.empty()) {
        email = "oauth_" + provider + "_" + digest.substr(0, 20) + "@accounts.bnq.invalid";
    }
    std::string full_name = trim(profile.get("name").to_plain_string());
    if (full_name.empty()) full_name = trim(profile.get("login").to_plain_string());
    if (full_name.empty()) {
        size_t at = email.find('@');
        full_name = (at == std::string::npos) ? email : email.substr(0, at);
    }
    std::string username = "oauth_" + provider + "_" + digest.substr(0, 20);
    int64_t now = now_epoch_sec();

    SqliteDb db = get_db();
    db.exec("BEGIN IMMEDIATE");
    try {
        bool found_identity = false;
        {
            SqliteStmt st(db.raw(), "SELECT username FROM oauth_identities WHERE provider=? AND provider_subject=?");
            st.bind_text(1, provider);
            st.bind_text(2, subject);
            if (st.step_row()) {
                username = st.col_text(0);
                found_identity = true;
            }
        }
        if (!found_identity) {
            int suffix = 0;
            std::string candidate = username;
            while (true) {
                SqliteStmt chk(db.raw(), "SELECT 1 FROM users WHERE username=?");
                chk.bind_text(1, candidate);
                if (!chk.step_row()) break;
                ++suffix;
                candidate = username + "_" + std::to_string(suffix);
            }
            username = candidate;
            {
                SqliteStmt st(db.raw(),
                    "INSERT INTO users (username, email, password_hash, full_name, xp, streak, role, created_at) "
                    "VALUES (?, ?, ?, ?, 100, 1, 'student', ?)");
                st.bind_text(1, username);
                st.bind_text(2, email);
                st.bind_text(3, hash_pw(token_urlsafe(32)));
                st.bind_text(4, full_name.empty() ? username : full_name);
                st.bind_int64(5, now);
                st.step_done();
            }
            {
                SqliteStmt st(db.raw(),
                    "INSERT INTO oauth_identities (provider, provider_subject, username, created_at) VALUES (?, ?, ?, ?)");
                st.bind_text(1, provider);
                st.bind_text(2, subject);
                st.bind_text(3, username);
                st.bind_int64(4, now);
                st.step_done();
            }
            for (const char* gid : {"grp-onthi", "grp-sql", "grp-er"}) {
                SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
                st.bind_text(1, gid);
                st.bind_text(2, username);
                st.bind_int64(3, now);
                st.step_done();
            }
        }

        std::string session_token = issue_session(db, username);
        JsonValue user_obj;
        {
            SqliteStmt st(db.raw(), "SELECT username, email, full_name, xp, streak, role FROM users WHERE username=?");
            st.bind_text(1, username);
            if (st.step_row()) user_obj = st.row_to_object();
        }
        db.exec("COMMIT");
        return JsonValue::object({{"ok", true}, {"user", user_obj}, {"sessionToken", session_token}});
    } catch (...) {
        try { db.exec("ROLLBACK"); } catch (...) {}
        throw;
    }
}

static HttpResponse handle_oauth_callback(const HttpRequest& req, const std::string& provider,
                                          const std::unordered_map<std::string, std::string>& qs) {
    if (OAUTH_PROVIDERS.find(provider) == OAUTH_PROVIDERS.end()) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Nhà cung cấp đăng nhập không hợp lệ."}}), 404);
    }

    std::string state = qs.count("state") ? qs.at("state") : "";
    std::string code = qs.count("code") ? qs.at("code") : "";
    static const std::regex state_re("^[A-Za-z0-9_-]{30,100}$");
    if (!std::regex_match(state, state_re)) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Phiên đăng nhập không hợp lệ."}}), 400);
    }

    auto cookies = parse_cookies(req.header("Cookie"));
    auto cit = cookies.find("bnq_oauth_" + state);
    if (cit == cookies.end() || !constant_time_equals(cit->second, state)) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Không xác minh được phiên đăng nhập. Hãy thử lại."}}), 400);
    }

    std::string clear_cookie = "bnq_oauth_" + state + "=; HttpOnly; SameSite=Lax; Path=/auth/" + provider + "/callback; Max-Age=0";
    if (trim(get_env_utf8("BNQ_PUBLIC_BASE_URL")).rfind("https://", 0) == 0) {
        clear_cookie += "; Secure";
    }

    std::optional<std::string> code_verifier;
    {
        int64_t now = now_epoch_sec();
        SqliteDb db = get_db();
        db.exec("BEGIN IMMEDIATE");
        try {
            SqliteStmt st(db.raw(), "SELECT code_verifier FROM oauth_states WHERE state=? AND provider=? AND expires_at>?");
            st.bind_text(1, state);
            st.bind_text(2, provider);
            st.bind_int64(3, now);
            if (st.step_row()) {
                code_verifier = st.col_text(0);
            }
            if (code_verifier.has_value()) {
                SqliteStmt del(db.raw(), "DELETE FROM oauth_states WHERE state=?");
                del.bind_text(1, state);
                del.step_done();
            }
            db.exec("COMMIT");
        } catch (...) {
            try { db.exec("ROLLBACK"); } catch (...) {}
            throw;
        }
    }

    if (!code_verifier.has_value()) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Phiên đăng nhập đã hết hạn hoặc không hợp lệ."}}), 400, clear_cookie);
    }
    if (qs.count("error") && !qs.at("error").empty()) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Bạn đã hủy hoặc nhà cung cấp từ chối đăng nhập."}}), 400, clear_cookie);
    }
    if (code.empty()) {
        return make_oauth_popup_result(JsonValue::object({{"error", "Phản hồi đăng nhập thiếu mã xác thực."}}), 400, clear_cookie);
    }

    auto cfg = get_oauth_configuration(provider);
    if (!cfg.settings || !cfg.configured) {
        return make_oauth_popup_result(
            JsonValue::object({{"error", "OAuth " + title_case_ascii(provider) + " chưa được cấu hình trên máy chủ."}}),
            503,
            clear_cookie
        );
    }

    std::string redirect_uri = cfg.base_url + "/auth/" + provider + "/callback";
    try {
        std::vector<std::pair<std::string, std::string>> form = {
            {"client_id", cfg.client_id},
            {"client_secret", cfg.client_secret},
            {"code", code},
            {"code_verifier", *code_verifier},
            {"grant_type", "authorization_code"},
            {"redirect_uri", redirect_uri},
        };
        JsonValue token = oauth_json_request(cfg.settings->token_url, &form, {{"Accept", "application/json"}});
        std::string access_token = token.is_object() ? token.get_string("access_token") : "";
        if (access_token.empty()) {
            throw std::runtime_error("Nhà cung cấp không trả về access token.");
        }
        auto [profile, subject] = fetch_oauth_profile(provider, access_token);
        JsonValue result = create_oauth_session(provider, profile, subject);
        return make_oauth_popup_result(result, 200, clear_cookie);
    } catch (const std::exception& err) {
        return make_oauth_popup_result(JsonValue::object({{"error", err.what()}}), 400, clear_cookie);
    }
}

#include "lms_schema.hpp"
#include "lms_security.hpp"
#include "lms_grades.hpp"
#include "lms_api_admin_classes.hpp"
#include "lms_api_assess_chat.hpp"
#include "lms_api_requests.hpp"

// ---------------------------------------------------------------------------
// GET Route Handler
// ---------------------------------------------------------------------------
static HttpResponse handle_get(const HttpRequest& req) {
    const std::string& path = req.path;
    auto qs = parse_query_string(req.query);
    std::string dl = qs.count("download") ? qs.at("download") : "0";
    bool as_attachment = (dl == "1" || dl == "true" || dl == "yes");

    {
        HttpResponse lms_res;
        if (bnq_lms::handle_lms_get_part1(req, path, qs, lms_res)) return lms_res;
        if (bnq_lms::handle_lms_get_part2(req, path, qs, lms_res)) return lms_res;
        if (bnq_lms::handle_lms_get_part3(req, path, qs, lms_res)) return lms_res;
    }

    // OAuth routes
    {
        static const std::regex oauth_re("^/auth/(google|github|microsoft)/(start|callback)$");
        std::smatch m;
        if (std::regex_match(path, m, oauth_re)) {
            if (m[2].str() == "start") return handle_oauth_start(m[1].str());
            return handle_oauth_callback(req, m[1].str(), qs);
        }
    }

    // Serve original PDFs safely
    if (path.rfind("/pdfs/", 0) == 0) {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string fname = basename_utf8(url_decode(path.substr(6)));
        auto fpath = resolve_pdf_path(fname);
        if (fpath.has_value()) {
            return make_file_response(*fpath, "application/pdf", fname, as_attachment);
        }
        return make_json_response(JsonValue::object({{"error", "PDF not found"}}), 404);
    }

    // Serve uploaded files safely
    if (path.rfind("/uploads/", 0) == 0) {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string fname = basename_utf8(url_decode(path.substr(9)));
        fs::path fpath = UPLOAD_DIR / utf8_path(fname);
        std::error_code ec;
        if (fs::is_regular_file(fpath, ec)) {
            if (user.get_string("role") != "admin") {
                SqliteDb db = get_db();
                SqliteStmt st(db.raw(), "SELECT username, stored_path FROM custom_lectures WHERE stored_path!=''");
                std::optional<std::string> owner_uname;
                while (st.step_row()) {
                    std::string stored_name = basename_utf8(st.col_text(1));
                    if (stored_name == fname) {
                        owner_uname = st.col_text(0);
                        break;
                    }
                }
                if (!owner_uname.has_value()) {
                    return make_json_response(JsonValue::object({{"error", "File not found"}}), 404);
                }
                if (*owner_uname != user.get_string("username")) {
                    return make_json_response(JsonValue::object({{"error", "Tài khoản không có quyền truy cập tệp này."}}), 403);
                }
            }
            return make_file_response(fpath, guess_mime_type(fpath), fname, as_attachment);
        }
        return make_json_response(JsonValue::object({{"error", "File not found"}}), 404);
    }

    // Download student's own lab submission file (or lecturer/admin viewing a student's file)
    if (path == "/api/labs/submission-file") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, err_res)) return err_res;
        std::string lab_id = qs.count("labId") ? qs.at("labId") : "";
        std::string target_user = user.get_string("username");
        if (user.get_string("role") != "student" && qs.count("username") && !trim(qs.at("username")).empty()) {
            target_user = trim(qs.at("username"));
        }
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "SELECT file_name, file_data FROM lab_submissions WHERE username=? AND lab_id=?");
        st.bind_text(1, target_user);
        st.bind_text(2, lab_id);
        if (!st.step_row() || st.col_is_null(1)) {
            return make_json_response(JsonValue::object({{"error", "Không tìm thấy tệp bài nộp."}}), 404);
        }
        std::vector<uint8_t> data = st.col_blob(1);
        if (data.empty()) {
            return make_json_response(JsonValue::object({{"error", "Không tìm thấy tệp bài nộp."}}), 404);
        }
        std::string fname = basename_utf8(st.col_is_null(0) ? "bai_nop" : st.col_text(0));
        if (fname.empty()) fname = "bai_nop";
        HttpResponse res;
        res.status = 200;
        res.set_header("Content-Type", "application/octet-stream");
        res.set_header("Content-Disposition", "attachment; filename*=UTF-8''" + url_encode(fname));
        res.body = std::move(data);
        return res;
    }

    if (path == "/api/assignments/list") {
        auto session_user = get_session_user(req);
        std::string username = session_user.has_value() ? session_user->get_string("username") : "guest";
        std::string role = session_user.has_value() ? session_user->get_string("role") : "guest";
        std::string group_id = qs.count("groupId") ? trim(qs.at("groupId")) : "";

        SqliteDb db = get_db();
        JsonValue items = JsonValue::array();
        bool joined = true;

        if (!group_id.empty()) {
            bool is_manager = (role == "lecturer" || role == "admin");
            if (!is_manager) {
                SqliteStmt chk(db.raw(), "SELECT 1 FROM chat_members WHERE group_id=? AND username=?");
                chk.bind_text(1, group_id);
                chk.bind_text(2, username);
                joined = chk.step_row();
            }
            if (joined) {
                SqliteStmt st(db.raw(),
                    "SELECT a.id, a.group_id, COALESCE(g.name, a.group_id) AS group_name, a.created_by, a.creator_name, "
                    "a.title, a.chapter, a.description, a.question, a.due_date, a.xp, a.created_at, "
                    "(SELECT COUNT(*) FROM lab_submissions s WHERE s.lab_id=a.id) AS submission_count "
                    "FROM group_assignments a "
                    "LEFT JOIN chat_groups g ON g.id=a.group_id "
                    "WHERE a.group_id=? ORDER BY a.created_at DESC");
                st.bind_text(1, group_id);
                while (st.step_row()) items.push_back(st.row_to_object());
            }
        } else if (role == "lecturer" || role == "admin") {
            SqliteStmt st(db.raw(),
                "SELECT a.id, a.group_id, COALESCE(g.name, a.group_id) AS group_name, a.created_by, a.creator_name, "
                "a.title, a.chapter, a.description, a.question, a.due_date, a.xp, a.created_at, "
                "(SELECT COUNT(*) FROM lab_submissions s WHERE s.lab_id=a.id) AS submission_count "
                "FROM group_assignments a "
                "LEFT JOIN chat_groups g ON g.id=a.group_id "
                "ORDER BY a.created_at DESC");
            while (st.step_row()) items.push_back(st.row_to_object());
        } else {
            SqliteStmt st(db.raw(),
                "SELECT a.id, a.group_id, COALESCE(g.name, a.group_id) AS group_name, a.created_by, a.creator_name, "
                "a.title, a.chapter, a.description, a.question, a.due_date, a.xp, a.created_at, "
                "(SELECT COUNT(*) FROM lab_submissions s WHERE s.lab_id=a.id) AS submission_count "
                "FROM group_assignments a "
                "JOIN chat_members m ON m.group_id=a.group_id AND m.username=? "
                "LEFT JOIN chat_groups g ON g.id=a.group_id "
                "ORDER BY a.created_at DESC");
            st.bind_text(1, username);
            while (st.step_row()) items.push_back(st.row_to_object());
        }

        return make_json_response(JsonValue::object({
            {"ok", true},
            {"joined", joined},
            {"assignments", items},
        }));
    }

    if (path == "/api/assignments/submissions") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string asg_id = qs.count("assignmentId") ? trim(qs.at("assignmentId")) : "";
        SqliteDb db = get_db();
        JsonValue rows = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT s.username, COALESCE(u.full_name, s.username) AS full_name, s.lab_id, s.answer_text, "
            "s.submitted_at, s.submission_type, s.file_name, s.answer_url "
            "FROM lab_submissions s "
            "LEFT JOIN users u ON u.username=s.username "
            "WHERE s.lab_id=? ORDER BY s.submitted_at DESC");
        st.bind_text(1, asg_id);
        while (st.step_row()) rows.push_back(st.row_to_object());
        return make_json_response(JsonValue::object({{"ok", true}, {"submissions", rows}}));
    }

    // Bootstrap payload
    if (path == "/api/bootstrap") {
        auto session_user = get_session_user(req);
        std::string username = session_user.has_value() ? session_user->get_string("username") : "guest";
        std::string session_role = session_user.has_value() ? session_user->get_string("role") : "guest";

        SqliteDb db = get_db();
        JsonValue user_obj;
        {
            SqliteStmt st(db.raw(), "SELECT username, email, full_name, xp, streak, role FROM users WHERE username=?");
            st.bind_text(1, username);
            if (st.step_row()) {
                user_obj = st.row_to_object();
            } else {
                SqliteStmt gst(db.raw(), "SELECT username, email, full_name, xp, streak, role FROM users WHERE username='guest'");
                if (gst.step_row()) user_obj = gst.row_to_object();
                username = "guest";
            }
        }

        JsonValue progress = JsonValue::array();
        {
            SqliteStmt st(db.raw(), "SELECT item_type, item_id, score, updated_at FROM user_progress WHERE username=?");
            st.bind_text(1, username);
            while (st.step_row()) progress.push_back(st.row_to_object());
        }

        JsonValue lab_submissions = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT lab_id, answer_text, submitted_at, submission_type, file_name, answer_url "
                "FROM lab_submissions WHERE username=? ORDER BY submitted_at DESC");
            st.bind_text(1, username);
            while (st.step_row()) lab_submissions.push_back(st.row_to_object());
        }

        JsonValue custom_roadmaps = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT id, name, description, target_weeks, target_duration, target_unit, steps_json, completed_steps_json, is_active "
                "FROM custom_roadmaps WHERE username=? ORDER BY created_at DESC");
            st.bind_text(1, username);
            while (st.step_row()) {
                JsonValue steps_v = JsonValue::array(), comp_v = JsonValue::array();
                JsonValue::try_parse(st.col_text(6), steps_v);
                JsonValue::try_parse(st.col_text(7), comp_v);
                int64_t t_weeks = st.col_int64(3);
                int64_t t_dur = st.col_is_null(4) || st.col_int64(4) <= 0 ? (t_weeks > 0 ? t_weeks : 4) : st.col_int64(4);
                std::string t_unit = st.col_is_null(5) || st.col_text(5).empty() ? "week" : st.col_text(5);
                custom_roadmaps.push_back(JsonValue::object({
                    {"id", st.col_text(0)},
                    {"name", st.col_text(1)},
                    {"description", st.col_text(2)},
                    {"targetWeeks", t_weeks},
                    {"targetDuration", t_dur},
                    {"targetUnit", t_unit},
                    {"steps", steps_v},
                    {"completedSteps", comp_v},
                    {"isActive", st.col_int64(8) != 0},
                }));
            }
        }

        JsonValue preset_states = JsonValue::object();
        {
            SqliteStmt st(db.raw(), "SELECT roadmap_id, completed_steps_json, is_active FROM preset_roadmap_state WHERE username=?");
            st.bind_text(1, username);
            while (st.step_row()) {
                JsonValue comp_v = JsonValue::array();
                JsonValue::try_parse(st.col_text(1), comp_v);
                preset_states.set(st.col_text(0), JsonValue::object({
                    {"completedSteps", comp_v},
                    {"isActive", st.col_int64(2) != 0},
                }));
            }
        }

        JsonValue custom_lectures = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT l.id, l.username, l.title, l.description, l.file_name, l.file_type, "
                "l.raw_text, l.sections_json, l.flashcards_json, l.stored_path, l.created_at "
                "FROM custom_lectures l "
                "LEFT JOIN users u ON u.username=l.username "
                "WHERE l.username=? OR l.username='guest' OR u.role IN ('lecturer', 'admin') OR ?='admin' "
                "ORDER BY l.created_at DESC");
            st.bind_text(1, username);
            st.bind_text(2, session_role);
            while (st.step_row()) {
                std::string row_uname = st.col_text(1);
                std::string stored_path = st.col_text(9);
                bool can_see_raw = session_user.has_value() &&
                    (session_role == "admin" || (session_role == "lecturer" && row_uname == username));
                JsonValue secs_v = JsonValue::array(), fcs_v = JsonValue::array();
                JsonValue::try_parse(st.col_text(7), secs_v);
                JsonValue::try_parse(st.col_text(8), fcs_v);
                custom_lectures.push_back(JsonValue::object({
                    {"id", st.col_text(0)},
                    {"username", row_uname},
                    {"title", st.col_text(2)},
                    {"description", st.col_text(3)},
                    {"fileName", st.col_text(4)},
                    {"fileType", st.col_text(5)},
                    {"rawText", can_see_raw ? st.col_text(6) : ""},
                    {"sections", secs_v},
                    {"flashcards", fcs_v},
                    {"fileUrl", (can_see_raw && !stored_path.empty()) ? ("/uploads/" + basename_utf8(stored_path)) : ""},
                    {"createdAt", st.col_int64(10)},
                }));
            }
        }

        JsonValue group_assignments = JsonValue::array();
        {
            if (session_role == "lecturer" || session_role == "admin") {
                SqliteStmt st(db.raw(),
                    "SELECT a.id, a.group_id, COALESCE(g.name, a.group_id) AS group_name, a.created_by, a.creator_name, "
                    "a.title, a.chapter, a.description, a.question, a.due_date, a.xp, a.created_at, "
                    "(SELECT COUNT(*) FROM lab_submissions s WHERE s.lab_id=a.id) AS submission_count "
                    "FROM group_assignments a "
                    "LEFT JOIN chat_groups g ON g.id=a.group_id "
                    "ORDER BY a.created_at DESC");
                while (st.step_row()) group_assignments.push_back(st.row_to_object());
            } else {
                SqliteStmt st(db.raw(),
                    "SELECT a.id, a.group_id, COALESCE(g.name, a.group_id) AS group_name, a.created_by, a.creator_name, "
                    "a.title, a.chapter, a.description, a.question, a.due_date, a.xp, a.created_at, "
                    "(SELECT COUNT(*) FROM lab_submissions s WHERE s.lab_id=a.id) AS submission_count "
                    "FROM group_assignments a "
                    "JOIN chat_members m ON m.group_id=a.group_id AND m.username=? "
                    "LEFT JOIN chat_groups g ON g.id=a.group_id "
                    "ORDER BY a.created_at DESC");
                st.bind_text(1, username);
                while (st.step_row()) group_assignments.push_back(st.row_to_object());
            }
        }

        return make_json_response(JsonValue::object({
            {"user", user_obj},
            {"chapters", get_chapters()},
            {"presetRoadmaps", get_preset_roadmaps()},
            {"sqlChallenges", get_sql_challenges()},
            {"labExercises", get_lab_exercises()},
            {"groupAssignments", group_assignments},
            {"labSubmissions", lab_submissions},
            {"schemas", JsonValue::object({
                {"QLHangHoa", get_schema_info("QLHangHoa")},
                {"QLSV", get_schema_info("QLSV")},
                {"COMPANY", get_schema_info("COMPANY")},
            })},
            {"progress", progress},
            {"customRoadmaps", custom_roadmaps},
            {"presetStates", preset_states},
            {"customLectures", custom_lectures},
        }));
    }

    if (path == "/api/lecturer/overview") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        SqliteDb db = get_db();
        JsonValue learners = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT u.username, u.full_name, u.role, u.xp, "
                "(SELECT COUNT(*) FROM user_progress p WHERE p.username=u.username AND p.item_type='chapter') AS chapters_done, "
                "(SELECT COUNT(*) FROM user_progress p WHERE p.username=u.username AND p.item_type='sql') AS sql_done "
                "FROM users u WHERE u.role IN ('guest', 'student') "
                "ORDER BY u.xp DESC, u.username LIMIT 100");
            while (st.step_row()) learners.push_back(st.row_to_object());
        }
        int64_t total = 0, active = 0, sql_done = 0;
        {
            SqliteStmt st(db.raw(),
                "SELECT COUNT(*) AS total, "
                "SUM(CASE WHEN EXISTS(SELECT 1 FROM user_progress p WHERE p.username=u.username) THEN 1 ELSE 0 END) AS active, "
                "SUM((SELECT COUNT(*) FROM user_progress p WHERE p.username=u.username AND p.item_type='sql')) AS sql_done "
                "FROM users u WHERE u.role IN ('guest', 'student')");
            if (st.step_row()) {
                total = st.col_is_null(0) ? 0 : st.col_int64(0);
                active = st.col_is_null(1) ? 0 : st.col_int64(1);
                sql_done = st.col_is_null(2) ? 0 : st.col_int64(2);
            }
        }
        return make_json_response(JsonValue::object({
            {"ok", true},
            {"totalLearners", total},
            {"activeLearners", active},
            {"completedSql", sql_done},
            {"learners", learners},
        }));
    }

    if (path == "/api/admin/users") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"admin"}, user, err_res)) return err_res;
        SqliteDb db = get_db();
        JsonValue users = JsonValue::array();
        SqliteStmt st(db.raw(), "SELECT username, email, full_name, role FROM users ORDER BY username");
        while (st.step_row()) users.push_back(st.row_to_object());
        return make_json_response(JsonValue::object({{"ok", true}, {"users", users}}));
    }

    if (path == "/api/leaderboard") {
        SqliteDb db = get_db();
        JsonValue lb = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT u.username, u.full_name, u.xp, u.streak, "
            "(SELECT COUNT(*) FROM user_progress p WHERE p.username=u.username AND p.item_type='chapter') AS chapters_done, "
            "(SELECT COUNT(*) FROM user_progress p WHERE p.username=u.username AND p.item_type='sql') AS sql_done "
            "FROM users u ORDER BY u.xp DESC, chapters_done DESC LIMIT 20");
        while (st.step_row()) lb.push_back(st.row_to_object());
        return make_json_response(JsonValue::object({{"leaderboard", lb}}));
    }

    if (path == "/api/chat/groups") {
        std::string username = get_username_from_req(req);
        SqliteDb db = get_db();
        JsonValue groups = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT g.*, "
            "(SELECT COUNT(*) FROM chat_members m WHERE m.group_id=g.id) AS member_count, "
            "EXISTS(SELECT 1 FROM chat_members m WHERE m.group_id=g.id AND m.username=?) AS joined "
            "FROM chat_groups g ORDER BY joined DESC, g.created_at DESC");
        st.bind_text(1, username);
        while (st.step_row()) groups.push_back(st.row_to_object());
        return make_json_response(JsonValue::object({{"groups", groups}}));
    }

    if (path == "/api/chat/messages") {
        std::string group_id = qs.count("groupId") ? qs.at("groupId") : "grp-onthi";
        SqliteDb db = get_db();
        JsonValue msgs = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT id, group_id, username, sender_name, msg_type, content, attachment_json, created_at "
            "FROM chat_messages WHERE group_id=? ORDER BY id ASC LIMIT 120");
        st.bind_text(1, group_id);
        while (st.step_row()) {
            JsonValue att = JsonValue::object();
            std::string att_raw = st.col_text(6);
            if (!att_raw.empty()) JsonValue::try_parse(att_raw, att);
            msgs.push_back(JsonValue::object({
                {"id", st.col_int64(0)},
                {"groupId", st.col_text(1)},
                {"username", st.col_text(2)},
                {"senderName", st.col_text(3)},
                {"msgType", st.col_text(4)},
                {"content", st.col_text(5)},
                {"attachment", att},
                {"createdAt", st.col_int64(7)},
            }));
        }
        return make_json_response(JsonValue::object({{"messages", msgs}}));
    }

    // Serve static SPA files
    std::string rel = (path == "/" || path.empty()) ? "index.html" : url_decode(path.substr(1));
    std::error_code ec;
    fs::path static_root = fs::weakly_canonical(STATIC_DIR, ec);
    fs::path fpath = fs::weakly_canonical(STATIC_DIR / utf8_path(rel), ec);
    std::string root_str = path_to_utf8(static_root);
    std::string file_str = path_to_utf8(fpath);
    if (!ec && file_str.rfind(root_str, 0) == 0 && fs::is_regular_file(fpath, ec)) {
        std::vector<uint8_t> data;
        if (read_file_bytes(fpath, data)) {
            std::string ctype = guess_mime_type(fpath);
            if (ctype.rfind("text/", 0) == 0) ctype += "; charset=utf-8";
            HttpResponse res;
            res.status = 200;
            res.set_header("Content-Type", ctype);
            res.body = std::move(data);
            return res;
        }
    }

    // Fallback to index.html
    fs::path idx = STATIC_DIR / L"index.html";
    if (fs::is_regular_file(idx, ec)) {
        std::vector<uint8_t> data;
        if (read_file_bytes(idx, data)) {
            HttpResponse res;
            res.status = 200;
            res.set_header("Content-Type", "text/html; charset=utf-8");
            res.body = std::move(data);
            return res;
        }
    }
    return make_json_response(JsonValue::object({{"error", "Not found"}}), 404);
}

// ---------------------------------------------------------------------------
// POST Route Handler
// ---------------------------------------------------------------------------
static HttpResponse handle_post(const HttpRequest& req) {
    const std::string& path = req.path;
    if (path == "/api/labs/submit" && req.content_length > MAX_LAB_REQUEST_BYTES) {
        return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tệp bài làm không được vượt quá 2 MB."}}), 413);
    }

    JsonValue body = JsonValue::object();
    if (!req.body.empty()) {
        if (!JsonValue::try_parse(req.body, body) || !body.is_object()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Dữ liệu JSON không hợp lệ."}}), 400);
        }
    }
    int64_t now = now_epoch_sec();

    {
        HttpResponse lms_res;
        if (bnq_lms::handle_lms_post_part1(req, path, body, lms_res)) return lms_res;
        if (bnq_lms::handle_lms_post_part2(req, path, body, lms_res)) return lms_res;
        if (bnq_lms::handle_lms_post_part3(req, path, body, lms_res)) return lms_res;
    }

    if (path == "/api/auth/register") {
        std::string raw_uname = ascii_lower(trim(body.get_string("username")));
        std::string uname;
        for (char c : raw_uname) {
            if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') || c == '_') uname.push_back(c);
        }
        std::string email = trim(body.get_string("email"));
        std::string pw = body.get_string("password");
        std::string full_name = trim(body.get_string("fullName"));
        if (full_name.empty()) full_name = uname;
        const auto& role_v = body.get("role");
        std::string role = role_v.is_null() ? "student" : (role_v.is_string() ? role_v.as_string() : "");

        if (uname.size() < 3 || utf8_codepoint_len(pw) < 3) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tài khoản và mật khẩu tối thiểu 3 ký tự."}}), 400);
        }
        if ((!role_v.is_null() && !role_v.is_string()) || (role != "student" && role != "lecturer")) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Vai trò đăng ký chỉ có thể là sinh viên hoặc giảng viên."}}), 400);
        }
        std::string configured_admin = ascii_lower(trim(get_env_utf8("BNQ_ADMIN_USERNAME")));
        if (!configured_admin.empty() && uname == configured_admin) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tài khoản này đã được dành riêng cho quản trị viên."}}), 409);
        }

        SqliteDb db = get_db();
        try {
            db.exec("BEGIN IMMEDIATE");
            {
                SqliteStmt st(db.raw(),
                    "INSERT INTO users (username, email, password_hash, full_name, xp, streak, role, created_at) "
                    "VALUES (?, ?, ?, ?, 100, 1, ?, ?)");
                st.bind_text(1, uname);
                st.bind_text(2, email.empty() ? (uname + "@bnq.edu.vn") : email);
                st.bind_text(3, hash_pw(pw));
                st.bind_text(4, full_name);
                st.bind_text(5, role);
                st.bind_int64(6, now);
                st.step_done();
            }
            for (const char* gid : {"grp-onthi", "grp-sql", "grp-er"}) {
                SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
                st.bind_text(1, gid);
                st.bind_text(2, uname);
                st.bind_int64(3, now);
                st.step_done();
            }
            std::string session_token = issue_session(db, uname);
            JsonValue user_obj;
            {
                SqliteStmt st(db.raw(), "SELECT username, email, full_name, xp, streak, role FROM users WHERE username=?");
                st.bind_text(1, uname);
                if (st.step_row()) user_obj = st.row_to_object();
            }
            db.exec("COMMIT");
            return make_json_response(JsonValue::object({{"ok", true}, {"user", user_obj}, {"sessionToken", session_token}}));
        } catch (const SqliteError& e) {
            try { db.exec("ROLLBACK"); } catch (...) {}
            if (e.code == SQLITE_CONSTRAINT || e.code == SQLITE_CONSTRAINT_UNIQUE) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tài khoản đã tồn tại, vui lòng chọn tên khác."}}), 409);
            }
            throw;
        }
    }

    if (path == "/api/auth/login") {
        std::string uname = ascii_lower(trim(body.get_string("username")));
        std::string pw = body.get_string("password");
        std::string provider = body.get_string("provider");
        if (!provider.empty()) {
            return make_json_response(JsonValue::object({
                {"ok", false},
                {"error", "Hãy bắt đầu đăng nhập OAuth từ nút nhà cung cấp tương ứng."}
            }), 400);
        }
        SqliteDb db = get_db();
        std::string client_ip = bnq_lms::extract_client_ip(req);
        std::string ua = req.header("User-Agent");
        SqliteStmt st(db.raw(), "SELECT username, email, password_hash, full_name, xp, streak, role, COALESCE(status, 'active') FROM users WHERE username=?");
        st.bind_text(1, uname);
        if (!st.step_row() || st.col_text(2) != hash_pw(pw)) {
            bnq_lms::record_login_and_check_ip(db, uname.empty() ? "unknown" : uname, client_ip, ua, "failed_login");
            return make_json_response(JsonValue::object({
                {"ok", false},
                {"error", "Sai tên đăng nhập hoặc mật khẩu (Gợi ý thử: gialinh / 123456)."}
            }), 401);
        }
        if (st.col_text(7) == "locked") {
            bnq_lms::record_login_and_check_ip(db, uname, client_ip, ua, "failed_login");
            return make_json_response(JsonValue::object({
                {"ok", false},
                {"error", "Tài khoản của bạn đã bị quản trị viên khóa. Vui lòng liên hệ quản trị hệ thống."}
            }), 403);
        }
        JsonValue user_obj = JsonValue::object({
            {"username", st.col_text(0)},
            {"email", st.col_text(1)},
            {"full_name", st.col_text(3)},
            {"xp", st.col_int64(4)},
            {"streak", st.col_int64(5)},
            {"role", st.col_text(6)},
            {"status", st.col_text(7)},
        });
        std::string session_token = issue_session(db, uname);
        bnq_lms::record_login_and_check_ip(db, uname, client_ip, ua, "login");
        return make_json_response(JsonValue::object({{"ok", true}, {"user", user_obj}, {"sessionToken", session_token}}));
    }

    if (path == "/api/auth/logout") {
        auto cur_u = get_session_user(req);
        std::string token = trim(req.header("X-BNQ-Session"));
        if (!token.empty()) {
            SqliteDb db = get_db();
            if (cur_u.has_value()) {
                bnq_lms::record_login_and_check_ip(db, cur_u->get_string("username"), bnq_lms::extract_client_ip(req), req.header("User-Agent"), "logout");
            }
            SqliteStmt st(db.raw(), "DELETE FROM auth_sessions WHERE token_hash=?");
            st.bind_text(1, sha256_hex(token));
            st.step_done();
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/profile/update") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, err_res)) return err_res;
        const auto& fn_v = body.get("fullName");
        const auto& em_v = body.get("email");
        std::string fn_t = fn_v.is_string() ? trim(fn_v.as_string()) : "";
        std::string em_t = em_v.is_string() ? trim(em_v.as_string()) : "";
        size_t fn_len = utf8_codepoint_len(fn_t);
        if (!fn_v.is_string() || fn_len < 1 || fn_len > 100) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Họ và tên phải có từ 1 đến 100 ký tự."}}), 400);
        }
        static const std::regex email_re(R"(^[^@\s]+@[^@\s]+\.[^@\s]+$)");
        if (!em_v.is_string() || utf8_codepoint_len(em_t) > 254 || !std::regex_match(em_t, email_re)) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Hãy nhập địa chỉ email hợp lệ."}}), 400);
        }
        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(), "UPDATE users SET full_name=?, email=? WHERE username=?");
            st.bind_text(1, fn_t);
            st.bind_text(2, em_t);
            st.bind_text(3, user.get_string("username"));
            st.step_done();
        }
        JsonValue updated;
        {
            SqliteStmt st(db.raw(), "SELECT username, email, full_name, xp, streak, role FROM users WHERE username=?");
            st.bind_text(1, user.get_string("username"));
            if (st.step_row()) updated = st.row_to_object();
        }
        return make_json_response(JsonValue::object({{"ok", true}, {"user", updated}}));
    }

    if (path == "/api/admin/users/role") {
        JsonValue admin;
        HttpResponse err_res;
        if (!require_roles(req, {"admin"}, admin, err_res)) return err_res;
        std::string target_username = ascii_lower(trim(body.get("targetUsername").to_plain_string()));
        const auto& role_v = body.get("role");
        std::string role = role_v.is_string() ? role_v.as_string() : "";
        if (!role_v.is_string() || (role != "guest" && role != "student" && role != "lecturer" && role != "admin")) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Vai trò không hợp lệ."}}), 400);
        }
        SqliteDb db = get_db();
        std::string current_role;
        {
            SqliteStmt st(db.raw(), "SELECT role FROM users WHERE username=?");
            st.bind_text(1, target_username);
            if (!st.step_row()) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy tài khoản."}}), 404);
            }
            current_role = st.col_text(0);
        }
        if (current_role == "admin" && role != "admin") {
            SqliteStmt cnt(db.raw(), "SELECT COUNT(*) FROM users WHERE role='admin'");
            if (cnt.step_row() && cnt.col_int64(0) <= 1) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không thể hạ quyền quản trị viên cuối cùng."}}), 409);
            }
        }
        SqliteStmt upd(db.raw(), "UPDATE users SET role=? WHERE username=?");
        upd.bind_text(1, role);
        upd.bind_text(2, target_username);
        upd.step_done();
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/progress/toggle") {
        std::string username = get_username_from_req(req);
        std::string itype = body.get_string("itemType", "chapter");
        std::string iid = body.get_string("itemId", "");
        int64_t score = body.get_int("score", 100);
        bool completed = body.has("completed") ? body.get_bool("completed", true) : true;
        if (iid.empty() || (itype != "chapter" && itype != "custom_lecture" && itype != "quiz" && itype != "arcade")
            || score < 0 || score > 100) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Thông tin tiến độ không hợp lệ."}}), 400);
        }
        const int64_t xp_gain = itype == "arcade" ? body.get_int("xp", 0) : (itype == "quiz" ? 30 : 25);

        if (completed && (itype == "chapter" || itype == "custom_lecture" || itype == "quiz")) {
            const auto& rte = body.get("readToEnd");
            const auto& ss = body.get("studySeconds");
            if (!rte.is_bool() || !rte.as_bool() || !ss.is_int() || ss.as_int() < 420) {
                return make_json_response(JsonValue::object({
                    {"ok", false},
                    {"error", "Mỗi bài cần học ít nhất 7 phút và đọc đến cuối bài trước khi nhận XP."}
                }), 400);
            }
        }

        SqliteDb db = get_db();
        db.exec("BEGIN IMMEDIATE");
        try {
            if (completed) {
                bool exists = false;
                {
                    SqliteStmt st(db.raw(), "SELECT id FROM user_progress WHERE username=? AND item_type=? AND item_id=?");
                    st.bind_text(1, username);
                    st.bind_text(2, itype);
                    st.bind_text(3, iid);
                    exists = st.step_row();
                }
                {
                    SqliteStmt st(db.raw(),
                        "INSERT OR REPLACE INTO user_progress (username, item_type, item_id, score, updated_at) "
                        "VALUES (?, ?, ?, ?, ?)");
                    st.bind_text(1, username);
                    st.bind_text(2, itype);
                    st.bind_text(3, iid);
                    st.bind_int64(4, score);
                    st.bind_int64(5, now);
                    st.step_done();
                }
                if (!exists) {
                    SqliteStmt st(db.raw(), "UPDATE users SET xp = xp + ? WHERE username=?");
                    st.bind_int64(1, xp_gain);
                    st.bind_text(2, username);
                    st.step_done();
                }
            } else {
                SqliteStmt st(db.raw(), "DELETE FROM user_progress WHERE username=? AND item_type=? AND item_id=?");
                st.bind_text(1, username);
                st.bind_text(2, itype);
                st.bind_text(3, iid);
                st.step_done();
            }
            db.exec("COMMIT");
        } catch (...) {
            db.exec("ROLLBACK");
            throw;
        }

        JsonValue user_obj(nullptr);
        {
            SqliteStmt st(db.raw(), "SELECT username, email, full_name, xp, streak, role FROM users WHERE username=?");
            st.bind_text(1, username);
            if (st.step_row()) user_obj = st.row_to_object();
        }
        JsonValue prog = JsonValue::array();
        {
            SqliteStmt st(db.raw(), "SELECT item_type, item_id, score, updated_at FROM user_progress WHERE username=?");
            st.bind_text(1, username);
            while (st.step_row()) prog.push_back(st.row_to_object());
        }
        return make_json_response(JsonValue::object({{"ok", true}, {"user", user_obj}, {"progress", prog}}));
    }

    if (path == "/api/labs/submit") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"student"}, user, err_res)) return err_res;

        const auto& lab_id_v = body.get("labId");
        std::string lab_id = lab_id_v.is_string() ? lab_id_v.as_string() : "";
        bool valid_lab = false;
        for (const auto& ex : get_lab_exercises().as_array()) {
            if (ex.get_string("id") == lab_id) { valid_lab = true; break; }
        }
        if (!valid_lab && lab_id_v.is_string() && !lab_id.empty()) {
            SqliteDb chk_db = get_db();
            SqliteStmt chk(chk_db.raw(),
                "SELECT 1 FROM group_assignments a "
                "JOIN chat_members m ON m.group_id=a.group_id AND m.username=? "
                "WHERE a.id=?");
            chk.bind_text(1, user.get_string("username"));
            chk.bind_text(2, lab_id);
            if (chk.step_row()) valid_lab = true;
        }
        if (!lab_id_v.is_string() || !valid_lab) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài tập này hoặc bạn chưa tham gia nhóm."}}), 404);
        }

        const auto& st_v = body.get("submissionType");
        std::string submission_type = st_v.is_null() ? "text" : (st_v.is_string() ? st_v.as_string() : "");
        const auto& at_v = body.get("answerText");
        std::string answer_text = at_v.is_null() ? "" : (at_v.is_string() ? at_v.as_string() : "");
        const auto& au_v = body.get("answerUrl");
        std::string answer_url = au_v.is_null() ? "" : (au_v.is_string() ? au_v.as_string() : "");

        if ((!st_v.is_null() && !st_v.is_string()) ||
            (submission_type != "text" && submission_type != "file" && submission_type != "link")) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Hình thức nộp bài không hợp lệ."}}), 400);
        }
        if ((!at_v.is_null() && !at_v.is_string()) || utf8_codepoint_len(answer_text) > 20000) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Lời giải hoặc ghi chú không được vượt quá 20.000 ký tự."}}), 400);
        }

        std::optional<std::string> file_name;
        std::optional<std::vector<uint8_t>> file_data;
        if (submission_type == "text" && trim(answer_text).empty()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Hãy nhập nội dung bài làm trước khi nộp."}}), 400);
        }
        if (submission_type == "link") {
            if ((!au_v.is_null() && !au_v.is_string()) || utf8_codepoint_len(answer_url) > 2048) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Liên kết bài làm không hợp lệ."}}), 400);
            }
            answer_url = trim(answer_url);
            ParsedUrl pu = parse_url(answer_url);
            if (!pu.valid || (pu.scheme != "http" && pu.scheme != "https") || pu.hostname.empty()) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Liên kết bài làm phải bắt đầu bằng http:// hoặc https://."}}), 400);
            }
        }

        const auto& fdu_v = body.get("fileDataBase64");
        const auto& sfn_v = body.get("fileName");
        bool keep_existing_file = body.get("keepExistingFile").is_bool() && body.get("keepExistingFile").as_bool();
        if (submission_type == "file") {
            bool has_fdu = !fdu_v.is_null() && (!fdu_v.is_string() || !fdu_v.as_string().empty());
            if (has_fdu) {
                size_t max_b64_len = 4 * ((MAX_LAB_FILE_BYTES + 2) / 3) + 128;
                if (!fdu_v.is_string() || fdu_v.as_string().size() > max_b64_len) {
                    return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tệp bài làm không được vượt quá 2 MB."}}), 413);
                }
                std::string raw_b64 = fdu_v.as_string();
                size_t comma = raw_b64.find(',');
                std::string encoded = (comma != std::string::npos) ? raw_b64.substr(comma + 1) : raw_b64;
                std::vector<uint8_t> decoded;
                if (!base64_decode(encoded, decoded, true)) {
                    return make_json_response(JsonValue::object({{"ok", false}, {"error", "Dữ liệu tệp bài làm không hợp lệ."}}), 400);
                }
                if (decoded.size() > MAX_LAB_FILE_BYTES) {
                    return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tệp bài làm không được vượt quá 2 MB."}}), 413);
                }
                if (!sfn_v.is_string()) {
                    return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tệp bài làm không hợp lệ."}}), 400);
                }
                std::string fn = utf8_prefix_chars(basename_utf8(trim(sfn_v.as_string())), 180);
                bool bad_ctrl = false;
                for (char ch : fn) {
                    if (static_cast<unsigned char>(ch) < 32) { bad_ctrl = true; break; }
                }
                if (fn.empty() || bad_ctrl) {
                    return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tệp bài làm không hợp lệ."}}), 400);
                }
                file_name = fn;
                file_data = std::move(decoded);
            } else if (!keep_existing_file) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Hãy chọn tệp bài làm trước khi nộp."}}), 400);
            }
        }

        int64_t submitted_at = now_epoch_sec();
        SqliteDb db = get_db();
        if (submission_type == "file" && !file_data.has_value()) {
            SqliteStmt st(db.raw(), "SELECT file_name, file_data FROM lab_submissions WHERE username=? AND lab_id=?");
            st.bind_text(1, user.get_string("username"));
            st.bind_text(2, lab_id);
            if (!st.step_row() || st.col_is_null(1)) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy tệp hiện tại để giữ lại."}}), 400);
            }
            auto blob = st.col_blob(1);
            if (blob.empty()) {
                return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy tệp hiện tại để giữ lại."}}), 400);
            }
            if (!st.col_is_null(0)) file_name = st.col_text(0);
            file_data = std::move(blob);
        }

        {
            SqliteStmt st(db.raw(),
                "INSERT INTO lab_submissions "
                "(username, lab_id, answer_text, submitted_at, submission_type, file_name, file_data, answer_url) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(username, lab_id) DO UPDATE SET "
                "answer_text=excluded.answer_text, submitted_at=excluded.submitted_at, "
                "submission_type=excluded.submission_type, file_name=excluded.file_name, "
                "file_data=excluded.file_data, answer_url=excluded.answer_url");
            st.bind_text(1, user.get_string("username"));
            st.bind_text(2, lab_id);
            st.bind_text(3, trim(answer_text));
            st.bind_int64(4, submitted_at);
            st.bind_text(5, submission_type);
            st.bind_opt_text(6, file_name);
            if (file_data.has_value()) st.bind_blob(7, *file_data);
            else st.bind_null(7);
            if (submission_type == "link") st.bind_text(8, trim(answer_url));
            else st.bind_null(8);
            st.step_done();
        }

        JsonValue sub_row;
        {
            SqliteStmt st(db.raw(),
                "SELECT lab_id, answer_text, submitted_at, submission_type, file_name, answer_url "
                "FROM lab_submissions WHERE username=? AND lab_id=?");
            st.bind_text(1, user.get_string("username"));
            st.bind_text(2, lab_id);
            if (st.step_row()) sub_row = st.row_to_object();
        }
        return make_json_response(JsonValue::object({{"ok", true}, {"submission", sub_row}}));
    }

    if (path == "/api/roadmaps/custom") {
        std::string username = get_username_from_req(req);
        std::string rm_id = body.get_string("id");
        if (rm_id.empty()) rm_id = "custom-" + std::to_string(now_epoch_ms());
        std::string name = trim(body.get_string("name"));
        if (name.empty()) name = "Lộ trình cá nhân của tôi";
        std::string desc = trim(body.get_string("description"));
        std::string unit = ascii_lower(trim(body.get_string("targetUnit", "week")));
        if (unit != "day" && unit != "week" && unit != "month" && unit != "year") unit = "week";
        int64_t duration = body.has("targetDuration") ? body.get_int("targetDuration", 4) : body.get_int("targetWeeks", 4);
        int64_t max_dur = (unit == "day") ? 365 : (unit == "week") ? 52 : (unit == "month") ? 24 : 5;
        if (duration < 1) duration = 1;
        if (duration > max_dur) duration = max_dur;
        int64_t weeks = (unit == "day") ? ((duration + 6) / 7)
                      : (unit == "week") ? duration
                      : (unit == "month") ? (duration * 4)
                      : (duration * 52);
        JsonValue steps = body.get("steps").is_array() ? body.get("steps") : JsonValue::array();

        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(), "UPDATE custom_roadmaps SET is_active=0 WHERE username=?");
            st.bind_text(1, username);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "UPDATE preset_roadmap_state SET is_active=0 WHERE username=?");
            st.bind_text(1, username);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(),
                "INSERT OR REPLACE INTO custom_roadmaps "
                "(id, username, name, description, target_weeks, target_duration, target_unit, steps_json, completed_steps_json, is_active, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT completed_steps_json FROM custom_roadmaps WHERE id=?), '[]'), 1, ?)");
            st.bind_text(1, rm_id);
            st.bind_text(2, username);
            st.bind_text(3, name);
            st.bind_text(4, desc);
            st.bind_int64(5, weeks);
            st.bind_int64(6, duration);
            st.bind_text(7, unit);
            st.bind_text(8, steps.dump(false));
            st.bind_text(9, rm_id);
            st.bind_int64(10, now);
            st.step_done();
        }
        return make_json_response(JsonValue::object({
            {"ok", true},
            {"id", rm_id},
            {"targetDuration", duration},
            {"targetUnit", unit},
            {"targetWeeks", weeks},
        }));
    }

    if (path == "/api/assignments/create") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string username = user.get_string("username");
        std::string creator_name = user.get_string("full_name", username);
        std::string group_id = trim(body.get_string("groupId"));
        std::string title = trim(body.get_string("title"));
        std::string chapter = trim(body.get_string("chapter"));
        if (chapter.empty()) chapter = "Bài tập giảng viên giao";
        std::string description = trim(body.get_string("description"));
        std::string question = trim(body.get_string("question"));
        std::string due_date = trim(body.get_string("dueDate"));
        int64_t xp = body.get_int("xp", 40);
        if (xp < 10) xp = 10;
        if (xp > 200) xp = 200;

        if (title.empty() || question.empty()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập đầy đủ tiêu đề và yêu cầu bài tập."}}), 400);
        }
        if (group_id.empty()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng chọn nhóm lớp để đẩy bài tập."}}), 400);
        }

        SqliteDb db = get_db();
        std::vector<std::pair<std::string, std::string>> target_groups;
        if (group_id == "ALL") {
            SqliteStmt st(db.raw(), "SELECT id, name FROM chat_groups ORDER BY created_at DESC");
            while (st.step_row()) target_groups.emplace_back(st.col_text(0), st.col_text(1));
        } else {
            SqliteStmt st(db.raw(), "SELECT id, name FROM chat_groups WHERE id=?");
            st.bind_text(1, group_id);
            if (st.step_row()) target_groups.emplace_back(st.col_text(0), st.col_text(1));
        }

        if (target_groups.empty()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy nhóm lớp đã chọn."}}), 404);
        }

        JsonValue created_list = JsonValue::array();
        int64_t base_ms = now_epoch_ms();
        for (size_t idx = 0; idx < target_groups.size(); ++idx) {
            const auto& [gid, gname] = target_groups[idx];
            std::string asg_id = "asg-" + std::to_string(base_ms + static_cast<int64_t>(idx));
            {
                SqliteStmt st(db.raw(),
                    "INSERT INTO group_assignments "
                    "(id, group_id, created_by, creator_name, title, chapter, description, question, due_date, xp, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
                st.bind_text(1, asg_id);
                st.bind_text(2, gid);
                st.bind_text(3, username);
                st.bind_text(4, creator_name);
                st.bind_text(5, title);
                st.bind_text(6, chapter);
                st.bind_text(7, description);
                st.bind_text(8, question);
                st.bind_text(9, due_date);
                st.bind_int64(10, xp);
                st.bind_int64(11, now);
                st.step_done();
            }
            {
                SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
                st.bind_text(1, gid);
                st.bind_text(2, username);
                st.bind_int64(3, now);
                st.step_done();
            }
            {
                std::string msg_text = "📌 **Bài tập mới từ GV " + creator_name + "**: **" + title + "**";
                if (!due_date.empty()) msg_text += " (Hạn nộp: `" + due_date + "`)";
                JsonValue att = JsonValue::object({
                    {"assignmentId", asg_id},
                    {"title", title},
                    {"chapter", chapter},
                    {"dueDate", due_date},
                    {"xp", xp},
                });
                SqliteStmt st(db.raw(),
                    "INSERT INTO chat_messages (group_id, username, sender_name, msg_type, content, attachment_json, created_at) "
                    "VALUES (?, ?, ?, 'assignment', ?, ?, ?)");
                st.bind_text(1, gid);
                st.bind_text(2, username);
                st.bind_text(3, creator_name);
                st.bind_text(4, msg_text);
                st.bind_text(5, att.dump(false));
                st.bind_int64(6, now);
                st.step_done();
            }
            created_list.push_back(JsonValue::object({
                {"id", asg_id},
                {"group_id", gid},
                {"group_name", gname},
                {"created_by", username},
                {"creator_name", creator_name},
                {"title", title},
                {"chapter", chapter},
                {"description", description},
                {"question", question},
                {"due_date", due_date},
                {"xp", xp},
                {"created_at", now},
                {"submission_count", 0},
            }));
        }

        return make_json_response(JsonValue::object({
            {"ok", true},
            {"assignments", created_list},
            {"count", created_list.size()},
        }));
    }

    if (path == "/api/assignments/delete") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string asg_id = trim(body.get_string("id"));
        SqliteDb db = get_db();
        bool allowed = false;
        if (user.get_string("role") == "admin") {
            SqliteStmt st(db.raw(), "SELECT 1 FROM group_assignments WHERE id=?");
            st.bind_text(1, asg_id);
            allowed = st.step_row();
        } else {
            SqliteStmt st(db.raw(), "SELECT 1 FROM group_assignments WHERE id=? AND created_by=?");
            st.bind_text(1, asg_id);
            st.bind_text(2, user.get_string("username"));
            allowed = st.step_row();
        }
        if (!allowed) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài tập hoặc bạn không có quyền xóa."}}), 404);
        }
        {
            SqliteStmt st(db.raw(), "DELETE FROM group_assignments WHERE id=?");
            st.bind_text(1, asg_id);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "DELETE FROM lab_submissions WHERE lab_id=?");
            st.bind_text(1, asg_id);
            st.step_done();
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/roadmaps/toggle-step") {
        std::string username = get_username_from_req(req);
        std::string rm_id = body.get_string("roadmapId");
        std::string step_id = body.get_string("stepId");
        bool is_preset = body.get_bool("isPreset", false);

        SqliteDb db = get_db();
        auto toggle_in_json_arr = [&](const std::string& raw_json) -> std::string {
            JsonValue arr = JsonValue::array();
            JsonValue::try_parse(raw_json, arr);
            auto& vec = arr.as_array_mut();
            auto it = std::find_if(vec.begin(), vec.end(), [&](const JsonValue& v) {
                return v.is_string() && v.as_string() == step_id;
            });
            if (it != vec.end()) vec.erase(it);
            else vec.emplace_back(step_id);
            return arr.dump(false);
        };

        if (is_preset) {
            std::string existing_json = "[]";
            {
                SqliteStmt st(db.raw(), "SELECT completed_steps_json FROM preset_roadmap_state WHERE username=? AND roadmap_id=?");
                st.bind_text(1, username);
                st.bind_text(2, rm_id);
                if (st.step_row()) existing_json = st.col_text(0);
            }
            SqliteStmt upd(db.raw(),
                "INSERT OR REPLACE INTO preset_roadmap_state (username, roadmap_id, completed_steps_json, is_active) "
                "VALUES (?, ?, ?, 1)");
            upd.bind_text(1, username);
            upd.bind_text(2, rm_id);
            upd.bind_text(3, toggle_in_json_arr(existing_json));
            upd.step_done();
        } else {
            SqliteStmt st(db.raw(), "SELECT completed_steps_json FROM custom_roadmaps WHERE id=? AND username=?");
            st.bind_text(1, rm_id);
            st.bind_text(2, username);
            if (st.step_row()) {
                std::string next_json = toggle_in_json_arr(st.col_text(0));
                SqliteStmt upd(db.raw(), "UPDATE custom_roadmaps SET completed_steps_json=? WHERE id=?");
                upd.bind_text(1, next_json);
                upd.bind_text(2, rm_id);
                upd.step_done();
            }
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/roadmaps/activate") {
        std::string username = get_username_from_req(req);
        std::string rm_id = body.get_string("roadmapId");
        bool is_preset = body.get_bool("isPreset", false);
        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(), "UPDATE custom_roadmaps SET is_active=0 WHERE username=?");
            st.bind_text(1, username);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "UPDATE preset_roadmap_state SET is_active=0 WHERE username=?");
            st.bind_text(1, username);
            st.step_done();
        }
        if (is_preset) {
            std::string done = "[]";
            {
                SqliteStmt st(db.raw(), "SELECT completed_steps_json FROM preset_roadmap_state WHERE username=? AND roadmap_id=?");
                st.bind_text(1, username);
                st.bind_text(2, rm_id);
                if (st.step_row()) done = st.col_text(0);
            }
            SqliteStmt upd(db.raw(),
                "INSERT OR REPLACE INTO preset_roadmap_state (username, roadmap_id, completed_steps_json, is_active) "
                "VALUES (?, ?, ?, 1)");
            upd.bind_text(1, username);
            upd.bind_text(2, rm_id);
            upd.bind_text(3, done);
            upd.step_done();
        } else {
            SqliteStmt upd(db.raw(), "UPDATE custom_roadmaps SET is_active=1 WHERE id=? AND username=?");
            upd.bind_text(1, rm_id);
            upd.bind_text(2, username);
            upd.step_done();
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/roadmaps/delete") {
        std::string username = get_username_from_req(req);
        std::string rm_id = body.get_string("roadmapId");
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "DELETE FROM custom_roadmaps WHERE id=? AND username=?");
        st.bind_text(1, rm_id);
        st.bind_text(2, username);
        st.step_done();
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/lectures/upload") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string username = user.get_string("username");
        std::string title = trim(body.get_string("title"));
        std::string description = trim(body.get_string("description"));
        std::string file_name = trim(body.get_string("fileName", "bai_giang.md"));
        if (file_name.empty()) file_name = "bai_giang.md";
        file_name = basename_utf8(file_name);
        std::string b64_data = body.get_string("fileDataBase64");
        std::string plain_text = body.get_string("plainText");

        fs::path fn_path = utf8_path(file_name);
        std::string ext = ascii_lower(path_to_utf8(fn_path.extension()));
        if (ext.empty()) ext = ".md";
        std::string lec_id = "lec-" + std::to_string(now_epoch_ms());

        std::string safe_fn;
        for (char c : file_name) {
            if ((c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '.' || c == '-') {
                safe_fn.push_back(c);
            } else {
                safe_fn.push_back('_');
            }
        }
        std::string safe_store_name = lec_id + "_" + safe_fn;
        std::string stored_path;
        std::string raw_text = trim(plain_text);

        if (!b64_data.empty()) {
            size_t comma = b64_data.find(',');
            if (comma != std::string::npos) b64_data = b64_data.substr(comma + 1);
            std::vector<uint8_t> raw_bytes;
            base64_decode(b64_data, raw_bytes, false);
            fs::path out_file = UPLOAD_DIR / utf8_path(safe_store_name);
            write_file_bytes(out_file, raw_bytes);
            stored_path = path_to_utf8(out_file);

            if (ext == ".pdf") {
                std::string extracted = extract_text_from_pdf_bytes(raw_bytes);
                if (raw_text.empty()) raw_text = extracted;
            } else {
                std::string decoded(reinterpret_cast<const char*>(raw_bytes.data()), raw_bytes.size());
                if (ext == ".html" || ext == ".htm") {
                    static const std::regex tag_re("<[^>]+>");
                    decoded = std::regex_replace(decoded, tag_re, "\n");
                }
                if (raw_text.empty()) raw_text = decoded;
            }
        }

        if (title.empty()) {
            std::string stem = path_to_utf8(fn_path.stem());
            std::replace(stem.begin(), stem.end(), '_', ' ');
            std::replace(stem.begin(), stem.end(), '-', ' ');
            // Title-case words
            bool cap_next = true;
            for (char& c : stem) {
                if (c == ' ') {
                    cap_next = true;
                } else if (cap_next && c >= 'a' && c <= 'z') {
                    c = static_cast<char>(c - 'a' + 'A');
                    cap_next = false;
                } else {
                    cap_next = false;
                }
            }
            title = stem;
        }

        auto [sections, flashcards] = parse_lecture_to_study_kit(title, raw_text);
        std::string raw_text_clipped = utf8_prefix_chars(raw_text, 30000);
        std::string final_desc = description.empty() ? ("Bài giảng cá nhân (" + file_name + ")") : description;
        std::string file_type = (!ext.empty() && ext[0] == '.') ? ext.substr(1) : ext;

        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO custom_lectures "
                "(id, username, title, description, file_name, file_type, raw_text, sections_json, flashcards_json, stored_path, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, lec_id);
            st.bind_text(2, username);
            st.bind_text(3, title);
            st.bind_text(4, final_desc);
            st.bind_text(5, file_name);
            st.bind_text(6, file_type);
            st.bind_text(7, raw_text_clipped);
            st.bind_text(8, sections.dump(false));
            st.bind_text(9, flashcards.dump(false));
            st.bind_text(10, stored_path);
            st.bind_int64(11, now);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "UPDATE users SET xp = xp + 30 WHERE username=?");
            st.bind_text(1, username);
            st.step_done();
        }

        return make_json_response(JsonValue::object({
            {"ok", true},
            {"lecture", JsonValue::object({
                {"id", lec_id},
                {"username", username},
                {"title", title},
                {"description", final_desc},
                {"fileName", file_name},
                {"fileType", file_type},
                {"rawText", raw_text_clipped},
                {"sections", sections},
                {"flashcards", flashcards},
                {"fileUrl", stored_path.empty() ? "" : ("/uploads/" + safe_store_name)},
                {"createdAt", now},
            })},
        }));
    }

    if (path == "/api/lectures/update") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        const auto title = trim(body.get_string("title"));
        const auto content = trim(body.get_string("rawText"));
        if (title.empty() || content.empty() || utf8_prefix_chars(content, 30000) != content) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Cần tiêu đề và nội dung tối đa 30.000 ký tự."}}), 400);
        }
        auto [sections, cards] = parse_lecture_to_study_kit(title, content);
        SqliteDb db = get_db();
        SqliteStmt edit(db.raw(),
            "UPDATE custom_lectures SET title=?, raw_text=?, sections_json=?, flashcards_json=? WHERE id=? AND username=?");
        edit.bind_text(1, title);
        edit.bind_text(2, content);
        edit.bind_text(3, sections.dump(false));
        edit.bind_text(4, cards.dump(false));
        edit.bind_text(5, body.get_string("id"));
        edit.bind_text(6, user.get_string("username"));
        edit.step_done();
        if (!sqlite3_changes(db.raw())) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài giảng của bạn."}}), 404);
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/lectures/delete") {
        JsonValue user;
        HttpResponse err_res;
        if (!require_roles(req, {"lecturer"}, user, err_res)) return err_res;
        std::string lec_id = body.get_string("id");
        SqliteDb db = get_db();
        std::optional<std::string> stored_path;
        if (user.get_string("role") == "admin") {
            SqliteStmt st(db.raw(), "SELECT stored_path FROM custom_lectures WHERE id=?");
            st.bind_text(1, lec_id);
            if (st.step_row()) stored_path = st.col_text(0);
        } else {
            SqliteStmt st(db.raw(), "SELECT stored_path FROM custom_lectures WHERE id=? AND username=?");
            st.bind_text(1, lec_id);
            st.bind_text(2, user.get_string("username"));
            if (st.step_row()) stored_path = st.col_text(0);
        }
        if (!stored_path.has_value()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài giảng hoặc bạn không có quyền xóa."}}), 404);
        }
        if (!stored_path->empty()) {
            fs::path sp = utf8_path(*stored_path);
            std::error_code ec;
            if (fs::is_regular_file(sp, ec)) {
                fs::remove(sp, ec);
                if (ec) {
                    return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không thể xóa tệp bài giảng: " + ec.message()}}), 500);
                }
            }
        }
        if (user.get_string("role") == "admin") {
            SqliteStmt st(db.raw(), "DELETE FROM custom_lectures WHERE id=?");
            st.bind_text(1, lec_id);
            st.step_done();
        } else {
            SqliteStmt st(db.raw(), "DELETE FROM custom_lectures WHERE id=? AND username=?");
            st.bind_text(1, lec_id);
            st.bind_text(2, user.get_string("username"));
            st.step_done();
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    if (path == "/api/sql/run") {
        std::string db_name = body.get_string("db", "QLHangHoa");
        std::string sql_text = body.get_string("sql");
        std::string challenge_id = body.get_string("challengeId");
        JsonValue res = run_sql_sandbox(db_name, sql_text, challenge_id);
        if (res.get_bool("ok") && res.get("passed").is_bool() && res.get("passed").as_bool() && !challenge_id.empty()) {
            std::string username = get_username_from_req(req);
            const JsonValue* ch = find_sql_challenge(challenge_id);
            SqliteDb db = get_db();
            bool exists = false;
            {
                SqliteStmt st(db.raw(), "SELECT id FROM user_progress WHERE username=? AND item_type='sql' AND item_id=?");
                st.bind_text(1, username);
                st.bind_text(2, challenge_id);
                exists = st.step_row();
            }
            {
                SqliteStmt st(db.raw(),
                    "INSERT OR REPLACE INTO user_progress (username, item_type, item_id, score, updated_at) "
                    "VALUES (?, 'sql', ?, 100, ?)");
                st.bind_text(1, username);
                st.bind_text(2, challenge_id);
                st.bind_int64(3, now);
                st.step_done();
            }
            if (!exists && ch) {
                SqliteStmt st(db.raw(), "UPDATE users SET xp = xp + ? WHERE username=?");
                st.bind_int64(1, ch->get_int("xp"));
                st.bind_text(2, username);
                st.step_done();
            }
        }
        return make_json_response(res);
    }

    if (path == "/api/chat/create") {
        std::string username = get_username_from_req(req);
        std::string name = trim(body.get_string("name"));
        std::string topic = trim(body.get_string("topic"));
        if (topic.empty()) topic = "Học nhóm CSDL";
        std::string desc = trim(body.get_string("description"));
        if (name.empty()) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập tên nhóm."}}), 400);
        }
        auto rbytes = random_bytes(3);
        std::string code = "BNQ";
        for (uint8_t b : rbytes) code.push_back(static_cast<char>('0' + (b % 10)));
        std::string gid = "grp-" + std::to_string(now_epoch_ms());

        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO chat_groups (id, name, topic, description, invite_code, created_by, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, gid);
            st.bind_text(2, name);
            st.bind_text(3, topic);
            st.bind_text(4, desc.empty() ? "Nhóm học tập Cơ sở Dữ liệu" : desc);
            st.bind_text(5, code);
            st.bind_text(6, username);
            st.bind_int64(7, now);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
            st.bind_text(1, gid);
            st.bind_text(2, username);
            st.bind_int64(3, now);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO chat_messages (group_id, username, sender_name, msg_type, content, attachment_json, created_at) "
                "VALUES (?, 'bnq-bot', 'BNQ Study Bot', 'bot', ?, '{}', ?)");
            st.bind_text(1, gid);
            st.bind_text(2, "🎉 Nhóm **" + name + "** đã được tạo! Chia sẻ mã mời **" + code + "** cho bạn học để cùng vào học nhé.");
            st.bind_int64(3, now);
            st.step_done();
        }
        return make_json_response(JsonValue::object({{"ok", true}, {"groupId", gid}, {"inviteCode", code}}));
    }

    if (path == "/api/chat/join") {
        std::string username = get_username_from_req(req);
        std::string code = ascii_upper(trim(body.get_string("inviteCode")));
        std::string group_id = trim(body.get_string("groupId"));

        SqliteDb db = get_db();
        std::string found_id, found_name;
        bool found = false;
        if (!code.empty()) {
            SqliteStmt st(db.raw(), "SELECT id, name FROM chat_groups WHERE UPPER(invite_code)=?");
            st.bind_text(1, code);
            if (st.step_row()) {
                found_id = st.col_text(0);
                found_name = st.col_text(1);
                found = true;
            }
        } else {
            SqliteStmt st(db.raw(), "SELECT id, name FROM chat_groups WHERE id=?");
            st.bind_text(1, group_id);
            if (st.step_row()) {
                found_id = st.col_text(0);
                found_name = st.col_text(1);
                found = true;
            }
        }
        if (!found) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy nhóm hoặc mã mời không hợp lệ."}}), 404);
        }
        {
            SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
            st.bind_text(1, found_id);
            st.bind_text(2, username);
            st.bind_int64(3, now);
            st.step_done();
        }
        int64_t asg_count = 0;
        {
            SqliteStmt st(db.raw(), "SELECT COUNT(*) FROM group_assignments WHERE group_id=?");
            st.bind_text(1, found_id);
            if (st.step_row()) asg_count = st.col_int64(0);
        }
        return make_json_response(JsonValue::object({
            {"ok", true},
            {"groupId", found_id},
            {"name", found_name},
            {"assignmentsCount", asg_count},
        }));
    }

    if (path == "/api/chat/send") {
        std::string username = get_username_from_req(req);
        std::string group_id = body.get_string("groupId", "grp-onthi");
        std::string content = trim(body.get_string("content"));
        std::string msg_type = body.get_string("msgType", "text");
        JsonValue attachment = body.has("attachment") && !body.get("attachment").is_null()
                                   ? body.get("attachment")
                                   : JsonValue::object();

        bool empty_att = (attachment.is_object() && attachment.size() == 0) ||
                         (attachment.is_array() && attachment.size() == 0) ||
                         attachment.is_null();
        if (content.empty() && empty_att) {
            return make_json_response(JsonValue::object({{"ok", false}, {"error", "Tin nhắn trống."}}), 400);
        }

        SqliteDb db = get_db();
        std::string sender_name = username;
        {
            SqliteStmt st(db.raw(), "SELECT full_name FROM users WHERE username=?");
            st.bind_text(1, username);
            if (st.step_row()) sender_name = st.col_text(0);
        }
        {
            SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO chat_members (group_id, username, joined_at) VALUES (?, ?, ?)");
            st.bind_text(1, group_id);
            st.bind_text(2, username);
            st.bind_int64(3, now);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO chat_messages (group_id, username, sender_name, msg_type, content, attachment_json, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, group_id);
            st.bind_text(2, username);
            st.bind_text(3, sender_name);
            st.bind_text(4, msg_type);
            st.bind_text(5, content);
            st.bind_text(6, attachment.dump(false));
            st.bind_int64(7, now);
            st.step_done();
        }
        if (utf8_lower(content).find("@bot") != std::string::npos) {
            std::string bot_reply = generate_bot_reply(content);
            SqliteStmt st(db.raw(),
                "INSERT INTO chat_messages (group_id, username, sender_name, msg_type, content, attachment_json, created_at) "
                "VALUES (?, 'bnq-bot', 'BNQ Study Bot', 'bot', ?, '{}', ?)");
            st.bind_text(1, group_id);
            st.bind_text(2, bot_reply);
            st.bind_int64(3, now + 1);
            st.step_done();
        }
        return make_json_response(JsonValue::object({{"ok", true}}));
    }

    return make_json_response(JsonValue::object({{"error", "Endpoint not found"}}), 404);
}

// ---------------------------------------------------------------------------
// Connection Handling & Request Parsing
// ---------------------------------------------------------------------------
static void handle_client(SOCKET client, std::string remote_ip) {
    DWORD timeout_ms = 30000;
    setsockopt(client, SOL_SOCKET, SO_RCVTIMEO, reinterpret_cast<const char*>(&timeout_ms), sizeof(timeout_ms));
    setsockopt(client, SOL_SOCKET, SO_SNDTIMEO, reinterpret_cast<const char*>(&timeout_ms), sizeof(timeout_ms));

    try {
        std::string raw;
        char buf[8192];
        size_t header_end = std::string::npos;
        while (header_end == std::string::npos) {
            int n = recv(client, buf, sizeof(buf), 0);
            if (n <= 0) {
                closesocket(client);
                return;
            }
            raw.append(buf, static_cast<size_t>(n));
            header_end = raw.find("\r\n\r\n");
            if (raw.size() > 65536 && header_end == std::string::npos) {
                send_http_response(client, make_json_response(JsonValue::object({{"error", "Header too large"}}), 400));
                closesocket(client);
                return;
            }
        }

        std::string header_part = raw.substr(0, header_end);
        std::string body_part = raw.substr(header_end + 4);

        std::istringstream hss(header_part);
        std::string req_line;
        if (!std::getline(hss, req_line)) {
            closesocket(client);
            return;
        }
        req_line = rtrim(req_line);
        std::istringstream rlss(req_line);
        HttpRequest req;
        req.remote_ip = remote_ip;
        std::string version;
        rlss >> req.method >> req.raw_target >> version;
        if (req.method.empty() || req.raw_target.empty()) {
            closesocket(client);
            return;
        }

        size_t qpos = req.raw_target.find('?');
        if (qpos == std::string::npos) {
            req.path = req.raw_target;
        } else {
            req.path = req.raw_target.substr(0, qpos);
            req.query = req.raw_target.substr(qpos + 1);
        }

        std::string hline;
        while (std::getline(hss, hline)) {
            hline = rtrim(hline);
            size_t colon = hline.find(':');
            if (colon != std::string::npos) {
                std::string k = ascii_lower(trim(hline.substr(0, colon)));
                std::string v = trim(hline.substr(colon + 1));
                if (k == "cookie" && req.headers.count(k)) {
                    req.headers[k] += "; " + v;
                } else {
                    req.headers[k] = v;
                }
            }
        }

        std::string cl_str = req.header("content-length");
        if (!cl_str.empty()) {
            try { req.content_length = std::stoull(cl_str); } catch (...) { req.content_length = 0; }
        }

        // Enforce lab request size limit before reading huge body
        if (req.method == "POST" && req.path == "/api/labs/submit" && req.content_length > MAX_LAB_REQUEST_BYTES) {
            send_http_response(client, make_json_response(
                JsonValue::object({{"ok", false}, {"error", "Tệp bài làm không được vượt quá 2 MB."}}), 413));
            closesocket(client);
            return;
        }
        if (req.content_length > MAX_GENERAL_REQUEST_BYTES) {
            send_http_response(client, make_json_response(
                JsonValue::object({{"ok", false}, {"error", "Payload too large"}}), 413));
            closesocket(client);
            return;
        }

        req.body = std::move(body_part);
        while (req.body.size() < req.content_length) {
            int n = recv(client, buf, sizeof(buf), 0);
            if (n <= 0) break;
            req.body.append(buf, static_cast<size_t>(n));
        }
        if (req.body.size() > req.content_length && req.content_length > 0) {
            req.body.resize(req.content_length);
        }

        HttpResponse res;
        if (req.method == "GET") {
            res = handle_get(req);
        } else if (req.method == "HEAD") {
            res = handle_get(req);
            res.set_header("Content-Length", std::to_string(res.body.size()));
            res.body.clear();
        } else if (req.method == "POST") {
            res = handle_post(req);
        } else {
            res = make_json_response(JsonValue::object({{"error", "Method not allowed"}}), 405);
        }

        send_http_response(client, res);
    } catch (const std::exception& exc) {
        send_http_response(client, make_json_response(
            JsonValue::object({{"ok", false}, {"error", std::string("Server error: ") + exc.what()}}), 500));
    } catch (...) {
        send_http_response(client, make_json_response(
            JsonValue::object({{"ok", false}, {"error", "Internal server error"}}), 500));
    }
    closesocket(client);
}

// ---------------------------------------------------------------------------
// Main Entrypoint
// ---------------------------------------------------------------------------
int main() {
    SetConsoleOutputCP(CP_UTF8);
    init_paths();
    init_app_db();
    {
        SqliteDb lms_db = get_db();
        bnq_lms::init_lms_schema(lms_db);
    }

    WSADATA wsa{};
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        std::cerr << "WSAStartup failed\n";
        return 1;
    }

    int port = 8080;
    std::string port_env = trim(get_env_utf8("PORT"));
    if (!port_env.empty()) {
        try { port = std::stoi(port_env); } catch (...) { port = 8080; }
    }

    SOCKET srv = socket(AF_INET, SOCK_STREAM, IPPROTO_TCP);
    if (srv == INVALID_SOCKET) {
        std::cerr << "Failed to create socket\n";
        WSACleanup();
        return 1;
    }

    int opt = 1;
    setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, reinterpret_cast<const char*>(&opt), sizeof(opt));

    std::string host = trim(get_env_utf8("BNQ_HOST"));
    if (host.empty()) host = "0.0.0.0";

    sockaddr_in addr{};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(static_cast<u_short>(port));
    if (host == "0.0.0.0") {
        addr.sin_addr.s_addr = INADDR_ANY;
    } else {
        inet_pton(AF_INET, host.c_str(), &addr.sin_addr);
    }

    if (bind(srv, reinterpret_cast<sockaddr*>(&addr), sizeof(addr)) == SOCKET_ERROR) {
        std::cerr << "Failed to bind " << host << ":" << port << "\n";
        closesocket(srv);
        WSACleanup();
        return 1;
    }

    if (listen(srv, SOMAXCONN) == SOCKET_ERROR) {
        std::cerr << "Failed to listen\n";
        closesocket(srv);
        WSACleanup();
        return 1;
    }

    std::cout << "BNQ LMS Server (C++) running at http://" << (host == "0.0.0.0" ? "127.0.0.1" : host) << ":" << port
              << " (bind: " << host << ")" << std::endl;

    while (true) {
        sockaddr_in cli_addr{};
        int cli_len = sizeof(cli_addr);
        SOCKET client = accept(srv, reinterpret_cast<sockaddr*>(&cli_addr), &cli_len);
        if (client == INVALID_SOCKET) continue;
        char ip_buf[INET_ADDRSTRLEN] = "127.0.0.1";
        inet_ntop(AF_INET, &cli_addr.sin_addr, ip_buf, sizeof(ip_buf));
        std::thread(handle_client, client, std::string(ip_buf)).detach();
    }

    closesocket(srv);
    WSACleanup();
    return 0;
}
