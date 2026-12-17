#pragma once
// LMS API Part 1: RBAC Helpers, Telemetry, Notifications, Admin Dashboard/Users/Security,
// Classes, Lectures, Roadmaps, and Study Materials (Syllabi)

namespace bnq_lms {

inline bool is_class_lecturer(SqliteDb& db, const std::string& class_id, const std::string& username, const std::string& role) {
    if (role != "lecturer") return false;
    {
        SqliteStmt st(db.raw(), "SELECT 1 FROM lms_classes WHERE id=? AND lecturer_username=?");
        st.bind_text(1, class_id);
        st.bind_text(2, username);
        if (st.step_row()) return true;
    }
    {
        SqliteStmt st(db.raw(), "SELECT 1 FROM lms_class_members WHERE class_id=? AND username=? AND member_role='lecturer'");
        st.bind_text(1, class_id);
        st.bind_text(2, username);
        if (st.step_row()) return true;
    }
    return false;
}

inline bool is_class_member(SqliteDb& db, const std::string& class_id, const std::string& username, const std::string& role) {
    if (is_class_lecturer(db, class_id, username, role)) return true;
    SqliteStmt st(db.raw(), "SELECT 1 FROM lms_class_members WHERE class_id=? AND username=?");
    st.bind_text(1, class_id);
    st.bind_text(2, username);
    return st.step_row();
}

inline std::string random_hex(size_t nbytes) {
    std::string h = sha256_hex(token_urlsafe(16));
    return h.substr(0, std::min(h.size(), nbytes * 2));
}

inline std::vector<uint8_t> decode_data_url_or_b64(const std::string& input) {
    std::vector<uint8_t> out;
    if (input.empty()) return out;
    std::string b64 = input;
    auto comma = b64.find(',');
    if (b64.rfind("data:", 0) == 0 && comma != std::string::npos) {
        b64 = b64.substr(comma + 1);
    }
    base64_decode(b64, out, false);
    return out;
}

inline bool handle_lms_get_part1(const HttpRequest& req, const std::string& path,
                                 const std::unordered_map<std::string, std::string>& qs,
                                 HttpResponse& out_res) {
    // -----------------------------------------------------------------------
    // Notifications (authenticated user only)
    // -----------------------------------------------------------------------
    if (path == "/api/notifications") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        SqliteDb db = get_db();
        JsonValue items = JsonValue::array();
        int unread = 0;
        SqliteStmt st(db.raw(),
            "SELECT id, title, message, category, is_read, created_at FROM lms_notifications "
            "WHERE username=? ORDER BY id DESC LIMIT 40");
        st.bind_text(1, uname);
        while (st.step_row()) {
            bool read = st.col_int64(4) != 0;
            if (!read) ++unread;
            items.push_back(JsonValue::object({
                {"id", st.col_int64(0)},
                {"title", st.col_text(1)},
                {"message", st.col_text(2)},
                {"category", st.col_text(3)},
                {"isRead", read},
                {"createdAt", st.col_int64(5)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"unreadCount", unread}, {"notifications", items}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Admin Dashboard Statistics & Charts (strict admin only, NO private chat content)
    // -----------------------------------------------------------------------
    if (path == "/api/admin/dashboard") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        std::string range = "7d";
        auto it = qs.find("range");
        if (it != qs.end() && (it->second == "7d" || it->second == "30d" || it->second == "90d")) {
            range = it->second;
        }
        int days = (range == "90d") ? 90 : (range == "30d" ? 30 : 7);
        int64_t now = now_epoch_sec();
        int64_t since = now - static_cast<int64_t>(days) * 86400;

        SqliteDb db = get_db();
        int64_t total_users = 0, total_students = 0, total_lecturers = 0, total_admins = 0, locked_users = 0;
        int64_t active_users_24h = 0, new_users_range = 0;
        {
            SqliteStmt st(db.raw(), "SELECT role, status, created_at, last_active_at FROM users WHERE username != 'guest'");
            while (st.step_row()) {
                ++total_users;
                std::string r = st.col_text(0);
                std::string s = st.col_text(1);
                if (r == "student") ++total_students;
                else if (r == "lecturer") ++total_lecturers;
                else if (r == "admin") ++total_admins;
                if (s == "locked") ++locked_users;
                if (st.col_int64(2) >= since) ++new_users_range;
                if (st.col_int64(3) >= now - 86400) ++active_users_24h;
            }
        }
        auto scalar_count = [&](const std::string& sql) -> int64_t {
            SqliteStmt st(db.raw(), sql);
            return st.step_row() ? st.col_int64(0) : 0;
        };
        int64_t total_classes = scalar_count("SELECT COUNT(*) FROM lms_classes WHERE status='active'");
        int64_t total_assignments = scalar_count("SELECT COUNT(*) FROM lms_assignments");
        int64_t total_exams = scalar_count("SELECT COUNT(*) FROM lms_exams");
        int64_t open_alerts = scalar_count("SELECT COUNT(*) FROM lms_security_alerts WHERE status='open'");

        // Build daily series for usage minutes, visits, and active users
        std::unordered_map<std::string, int64_t> active_sec_by_day;
        std::unordered_map<std::string, int64_t> visits_by_day;
        std::unordered_map<std::string, int64_t> users_by_day;
        {
            SqliteStmt st(db.raw(),
                "SELECT date_key, SUM(active_seconds), SUM(page_views), COUNT(DISTINCT username) "
                "FROM lms_activity_sessions WHERE last_ping_at >= ? GROUP BY date_key");
            st.bind_int64(1, since);
            while (st.step_row()) {
                std::string dk = st.col_text(0);
                active_sec_by_day[dk] = st.col_int64(1);
                visits_by_day[dk] = st.col_int64(2);
                users_by_day[dk] = st.col_int64(3);
            }
        }
        std::unordered_map<std::string, int64_t> logins_by_day;
        {
            SqliteStmt st(db.raw(), "SELECT created_at FROM lms_login_logs WHERE event_type='login' AND created_at >= ?");
            st.bind_int64(1, since);
            while (st.step_row()) {
                logins_by_day[date_key_from_epoch(st.col_int64(0))]++;
            }
        }

        JsonValue series = JsonValue::array();
        int64_t total_active_minutes = 0;
        int64_t total_visits = 0;
        for (int d = days - 1; d >= 0; --d) {
            std::string dk = date_key_from_epoch(now - static_cast<int64_t>(d) * 86400);
            int64_t mins = active_sec_by_day[dk] / 60;
            int64_t vis = visits_by_day[dk] + logins_by_day[dk];
            int64_t ucnt = users_by_day[dk];
            total_active_minutes += mins;
            total_visits += vis;
            series.push_back(JsonValue::object({
                {"date", dk},
                {"activeMinutes", mins},
                {"visits", vis},
                {"activeUsers", ucnt},
                {"logins", logins_by_day[dk]},
            }));
        }

        out_res = make_json_response(JsonValue::object({
            {"ok", true},
            {"range", range},
            {"kpis", JsonValue::object({
                {"totalUsers", total_users},
                {"totalStudents", total_students},
                {"totalLecturers", total_lecturers},
                {"totalAdmins", total_admins},
                {"lockedUsers", locked_users},
                {"activeUsers24h", active_users_24h},
                {"newUsersRange", new_users_range},
                {"totalClasses", total_classes},
                {"totalAssignments", total_assignments},
                {"totalExams", total_exams},
                {"openSecurityAlerts", open_alerts},
                {"totalActiveMinutes", total_active_minutes},
                {"totalVisits", total_visits},
            })},
            {"series", series},
        }));
        return true;
    }

    // -----------------------------------------------------------------------
    // Admin Users List (with search, role, status filter & usage metadata)
    // -----------------------------------------------------------------------
    if (path == "/api/admin/users") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        std::string q = utf8_lower(trim(qs.count("q") ? qs.at("q") : ""));
        std::string role_filter = trim(qs.count("role") ? qs.at("role") : "");
        std::string status_filter = trim(qs.count("status") ? qs.at("status") : "");

        SqliteDb db = get_db();
        JsonValue users = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT u.username, u.email, u.full_name, u.role, u.status, u.created_at, u.last_login_at, u.last_active_at, "
            "COALESCE((SELECT SUM(active_seconds) FROM lms_activity_sessions a WHERE a.username=u.username), 0) AS total_sec, "
            "COALESCE((SELECT COUNT(*) FROM lms_login_logs l WHERE l.username=u.username AND l.event_type='login'), 0) AS login_cnt "
            "FROM users u WHERE u.username != 'guest' ORDER BY u.created_at DESC");
        while (st.step_row()) {
            std::string uname = st.col_text(0);
            std::string email = st.col_text(1);
            std::string fname = st.col_text(2);
            std::string role = st.col_text(3);
            std::string status = st.col_text(4);
            if (!role_filter.empty() && role != role_filter) continue;
            if (!status_filter.empty() && status != status_filter) continue;
            if (!q.empty()) {
                std::string hay = utf8_lower(uname + " " + email + " " + fname);
                if (hay.find(q) == std::string::npos) continue;
            }
            users.push_back(JsonValue::object({
                {"username", uname},
                {"email", email},
                {"full_name", fname},
                {"fullName", fname},
                {"role", role},
                {"status", status},
                {"createdAt", st.col_int64(5)},
                {"lastLoginAt", st.col_int64(6)},
                {"lastActiveAt", st.col_int64(7)},
                {"activeMinutes", st.col_int64(8) / 60},
                {"loginCount", st.col_int64(9)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"users", users}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Admin Security Alerts (IP anomalies, exam anomalies)
    // -----------------------------------------------------------------------
    if (path == "/api/admin/security/alerts") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        SqliteDb db = get_db();
        JsonValue alerts = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT id, alert_type, severity, ip_address, usernames_json, summary, status, reviewed_by, reviewed_at, created_at "
            "FROM lms_security_alerts ORDER BY id DESC LIMIT 100");
        while (st.step_row()) {
            JsonValue unames = JsonValue::array();
            JsonValue::try_parse(st.col_text(4), unames);
            alerts.push_back(JsonValue::object({
                {"id", st.col_int64(0)},
                {"alertType", st.col_text(1)},
                {"severity", st.col_text(2)},
                {"ipAddress", st.col_text(3)},
                {"usernames", unames},
                {"summary", st.col_text(5)},
                {"status", st.col_text(6)},
                {"reviewedBy", st.col_text(7)},
                {"reviewedAt", st.col_int64(8)},
                {"createdAt", st.col_int64(9)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"alerts", alerts}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Admin Activity & Login Logs (strictly excludes private chatbot messages)
    // -----------------------------------------------------------------------
    if (path == "/api/admin/activity") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        SqliteDb db = get_db();
        JsonValue logins = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT id, username, ip_address, user_agent, event_type, created_at "
                "FROM lms_login_logs ORDER BY id DESC LIMIT 80");
            while (st.step_row()) {
                logins.push_back(JsonValue::object({
                    {"id", st.col_int64(0)},
                    {"username", st.col_text(1)},
                    {"ipAddress", st.col_text(2)},
                    {"userAgent", st.col_text(3)},
                    {"eventType", st.col_text(4)},
                    {"createdAt", st.col_int64(5)},
                }));
            }
        }
        JsonValue activities = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT id, username, action, target_type, target_id, detail, ip_address, created_at "
                "FROM lms_activity_logs ORDER BY id DESC LIMIT 80");
            while (st.step_row()) {
                activities.push_back(JsonValue::object({
                    {"id", st.col_int64(0)},
                    {"username", st.col_text(1)},
                    {"action", st.col_text(2)},
                    {"targetType", st.col_text(3)},
                    {"targetId", st.col_text(4)},
                    {"detail", st.col_text(5)},
                    {"ipAddress", st.col_text(6)},
                    {"createdAt", st.col_int64(7)},
                }));
            }
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true},
            {"loginLogs", logins},
            {"activityLogs", activities},
        }));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Classes List (scoped by role)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        SqliteDb db = get_db();
        JsonValue classes = JsonValue::array();

        std::string sql;
        if (role == "admin") {
            sql = "SELECT c.id, c.code, c.name, c.subject, c.description, c.semester, c.lecturer_username, c.status, c.created_at, "
                  "(SELECT full_name FROM users u WHERE u.username=c.lecturer_username) AS lec_name, "
                  "(SELECT COUNT(*) FROM lms_class_members m WHERE m.class_id=c.id AND m.member_role='student') AS student_cnt, "
                  "(SELECT COUNT(*) FROM lms_assignments a WHERE a.class_id=c.id) AS asg_cnt, "
                  "(SELECT COUNT(*) FROM lms_exams e WHERE e.class_id=c.id) AS exam_cnt "
                  "FROM lms_classes c ORDER BY c.created_at DESC";
        } else if (role == "lecturer") {
            sql = "SELECT c.id, c.code, c.name, c.subject, c.description, c.semester, c.lecturer_username, c.status, c.created_at, "
                  "(SELECT full_name FROM users u WHERE u.username=c.lecturer_username) AS lec_name, "
                  "(SELECT COUNT(*) FROM lms_class_members m WHERE m.class_id=c.id AND m.member_role='student') AS student_cnt, "
                  "(SELECT COUNT(*) FROM lms_assignments a WHERE a.class_id=c.id) AS asg_cnt, "
                  "(SELECT COUNT(*) FROM lms_exams e WHERE e.class_id=c.id) AS exam_cnt "
                  "FROM lms_classes c WHERE c.lecturer_username=? OR EXISTS (SELECT 1 FROM lms_class_members cm WHERE cm.class_id=c.id AND cm.username=? AND cm.member_role='lecturer') "
                  "ORDER BY c.created_at DESC";
        } else {
            sql = "SELECT c.id, c.code, c.name, c.subject, c.description, c.semester, c.lecturer_username, c.status, c.created_at, "
                  "(SELECT full_name FROM users u WHERE u.username=c.lecturer_username) AS lec_name, "
                  "(SELECT COUNT(*) FROM lms_class_members m WHERE m.class_id=c.id AND m.member_role='student') AS student_cnt, "
                  "(SELECT COUNT(*) FROM lms_assignments a WHERE a.class_id=c.id AND a.is_published=1) AS asg_cnt, "
                  "(SELECT COUNT(*) FROM lms_exams e WHERE e.class_id=c.id AND e.is_published=1) AS exam_cnt "
                  "FROM lms_classes c JOIN lms_class_members cm ON cm.class_id=c.id "
                  "WHERE cm.username=? AND c.status='active' ORDER BY c.created_at DESC";
        }

        SqliteStmt st(db.raw(), sql);
        if (role == "lecturer") { st.bind_text(1, uname); st.bind_text(2, uname); }
        else if (role == "student") { st.bind_text(1, uname); }

        while (st.step_row()) {
            classes.push_back(JsonValue::object({
                {"id", st.col_text(0)},
                {"code", st.col_text(1)},
                {"name", st.col_text(2)},
                {"subject", st.col_text(3)},
                {"description", st.col_text(4)},
                {"semester", st.col_text(5)},
                {"lecturerUsername", st.col_text(6)},
                {"lecturerName", st.col_text(9)},
                {"status", st.col_text(7)},
                {"createdAt", st.col_int64(8)},
                {"studentCount", st.col_int64(10)},
                {"assignmentCount", st.col_int64(11)},
                {"examCount", st.col_int64(12)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"classes", classes}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Class Detail (members, progress, available students to add)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/detail") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        SqliteDb db = get_db();
        if (!is_class_member(db, class_id, uname, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền truy cập lớp học này."}}), 403);
            return true;
        }
        JsonValue cls = JsonValue::object();
        {
            SqliteStmt st(db.raw(), "SELECT id, code, name, subject, description, semester, lecturer_username, status, created_at FROM lms_classes WHERE id=?");
            st.bind_text(1, class_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy lớp học."}}), 404);
                return true;
            }
            cls = JsonValue::object({
                {"id", st.col_text(0)}, {"code", st.col_text(1)}, {"name", st.col_text(2)},
                {"subject", st.col_text(3)}, {"description", st.col_text(4)}, {"semester", st.col_text(5)},
                {"lecturerUsername", st.col_text(6)}, {"status", st.col_text(7)}, {"createdAt", st.col_int64(8)},
            });
        }
        JsonValue members = JsonValue::array();
        bool can_manage = is_class_lecturer(db, class_id, uname, role);
        {
            SqliteStmt st(db.raw(),
                "SELECT m.username, m.member_role, m.joined_at, u.full_name, u.email, u.status "
                "FROM lms_class_members m JOIN users u ON u.username=m.username "
                "WHERE m.class_id=? ORDER BY m.member_role DESC, u.full_name ASC");
            st.bind_text(1, class_id);
            while (st.step_row()) {
                std::string m_user = st.col_text(0);
                std::string m_role = st.col_text(1);
                JsonValue m_obj = JsonValue::object({
                    {"username", m_user},
                    {"memberRole", m_role},
                    {"joinedAt", st.col_int64(2)},
                    {"fullName", st.col_text(3)},
                    {"email", can_manage ? st.col_text(4) : ""},
                    {"status", st.col_text(5)},
                });
                if (can_manage && m_role == "student") {
                    JsonValue g = compute_student_class_grade(db, class_id, m_user, true);
                    m_obj.set("finalScore", g.get("finalScore"));
                    m_obj.set("progressPercent", g.get("components").get("progressPercent"));
                    m_obj.set("submittedCount", g.get("assignmentStats").get("submittedCount"));
                    m_obj.set("totalAssigned", g.get("assignmentStats").get("totalAssigned"));
                }
                members.push_back(std::move(m_obj));
            }
        }
        JsonValue available_users = JsonValue::array();
        if (can_manage) {
            SqliteStmt st(db.raw(),
                "SELECT username, full_name, email, role FROM users "
                "WHERE username != 'guest' AND status='active' AND role IN ('student','lecturer') "
                "AND username NOT IN (SELECT username FROM lms_class_members WHERE class_id=?) "
                "ORDER BY role, full_name");
            st.bind_text(1, class_id);
            while (st.step_row()) {
                available_users.push_back(JsonValue::object({
                    {"username", st.col_text(0)}, {"fullName", st.col_text(1)},
                    {"email", st.col_text(2)}, {"role", st.col_text(3)},
                }));
            }
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"class", cls}, {"members", members}, {"availableUsers", available_users}, {"canManage", can_manage},
        }));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Lectures List
    // -----------------------------------------------------------------------
    if (path == "/api/lms/lectures") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        SqliteDb db = get_db();
        if (!is_class_member(db, class_id, uname, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }
        bool can_manage = is_class_lecturer(db, class_id, uname, role);
        JsonValue items = JsonValue::array();
        SqliteStmt st(db.raw(),
            std::string("SELECT id, class_id, subject, title, description, content_md, file_name, file_type, is_published, is_archived, created_by, created_at, updated_at, (file_data IS NOT NULL AND length(file_data) > 0) ") +
            "FROM lms_lectures WHERE class_id=? AND is_archived=0 " + (can_manage ? "" : "AND is_published=1 ") + "ORDER BY created_at DESC");
        st.bind_text(1, class_id);
        while (st.step_row()) {
            items.push_back(JsonValue::object({
                {"id", st.col_text(0)}, {"classId", st.col_text(1)}, {"subject", st.col_text(2)},
                {"title", st.col_text(3)}, {"description", st.col_text(4)}, {"contentMd", st.col_text(5)},
                {"fileName", st.col_text(6)}, {"fileType", st.col_text(7)},
                {"isPublished", st.col_int64(8) != 0}, {"isArchived", st.col_int64(9) != 0},
                {"createdBy", st.col_text(10)}, {"createdAt", st.col_int64(11)}, {"updatedAt", st.col_int64(12)},
                {"hasFile", st.col_int64(13) != 0},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"lectures", items}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Roadmaps List (with student's completion progress)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/roadmaps") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        SqliteDb db = get_db();
        if (!is_class_member(db, class_id, uname, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }
        bool can_manage = is_class_lecturer(db, class_id, uname, role);
        JsonValue items = JsonValue::array();
        SqliteStmt st(db.raw(),
            std::string("SELECT r.id, r.class_id, r.title, r.description, r.chapters_json, r.is_published, r.created_by, r.updated_at, ") +
            "p.completed_items_json, p.progress_percent "
            "FROM lms_roadmaps r LEFT JOIN lms_roadmap_progress p ON p.roadmap_id=r.id AND p.username=? "
            "WHERE r.class_id=? " + (can_manage ? "" : "AND r.is_published=1 ") + "ORDER BY r.created_at DESC");
        st.bind_text(1, uname);
        st.bind_text(2, class_id);
        while (st.step_row()) {
            JsonValue chs = JsonValue::array();
            JsonValue::try_parse(st.col_text(4), chs);
            JsonValue done = JsonValue::array();
            if (!st.col_is_null(8)) JsonValue::try_parse(st.col_text(8), done);
            double pct = st.col_is_null(9) ? 0.0 : sqlite3_column_double(st.raw(), 9);
            items.push_back(JsonValue::object({
                {"id", st.col_text(0)}, {"classId", st.col_text(1)}, {"title", st.col_text(2)},
                {"description", st.col_text(3)}, {"chapters", chs}, {"isPublished", st.col_int64(5) != 0},
                {"createdBy", st.col_text(6)}, {"updatedAt", st.col_int64(7)},
                {"completedItems", done}, {"progressPercent", round2(pct)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"roadmaps", items}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Study Materials / Syllabi (Đề cương ôn tập)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/materials") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        SqliteDb db = get_db();
        if (!is_class_member(db, class_id, uname, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }
        bool can_manage = is_class_lecturer(db, class_id, uname, role);
        JsonValue items = JsonValue::array();
        SqliteStmt st(db.raw(),
            std::string("SELECT id, class_id, subject, title, description, content_md, file_name, file_type, is_published, created_by, updated_at, (file_data IS NOT NULL AND length(file_data) > 0) ") +
            "FROM lms_materials WHERE class_id=? " + (can_manage ? "" : "AND is_published=1 ") + "ORDER BY updated_at DESC");
        st.bind_text(1, class_id);
        while (st.step_row()) {
            items.push_back(JsonValue::object({
                {"id", st.col_text(0)}, {"classId", st.col_text(1)}, {"subject", st.col_text(2)},
                {"title", st.col_text(3)}, {"description", st.col_text(4)}, {"contentMd", st.col_text(5)},
                {"fileName", st.col_text(6)}, {"fileType", st.col_text(7)},
                {"isPublished", st.col_int64(8) != 0}, {"createdBy", st.col_text(9)}, {"updatedAt", st.col_int64(10)},
                {"hasFile", st.col_int64(11) != 0},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"materials", items}}));
        return true;
    }

    if (path == "/api/lms/materials/download" || path == "/api/lms/lectures/download") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string id = trim(qs.count("id") ? qs.at("id") : "");
        std::string table = (path == "/api/lms/materials/download") ? "lms_materials" : "lms_lectures";
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "SELECT class_id, file_name, file_data FROM " + table + " WHERE id=?");
        st.bind_text(1, id);
        if (!st.step_row()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy tệp."}}), 404);
            return true;
        }
        std::string class_id = st.col_text(0);
        if (!is_class_member(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền tải tệp lớp này."}}), 403);
            return true;
        }
        std::string fname = basename_utf8(st.col_text(1));
        if (fname.empty()) fname = "tai_lieu.bin";
        auto data = st.col_blob(2);
        if (data.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tài liệu chưa có tệp đính kèm."}}), 404);
            return true;
        }
        HttpResponse res;
        res.status = 200;
        res.set_header("Content-Type", guess_mime_type(utf8_path(fname)));
        res.set_header("Content-Disposition", "attachment; filename*=UTF-8''" + url_encode(fname));
        res.body = std::move(data);
        out_res = std::move(res);
        return true;
    }

    return false;
}

inline bool handle_lms_post_part1(const HttpRequest& req, const std::string& path,
                                  const JsonValue& body, HttpResponse& out_res) {
    int64_t now = now_epoch_sec();
    std::string client_ip = extract_client_ip(req);

    // -----------------------------------------------------------------------
    // Active Usage Telemetry Heartbeat (capped to 60s per ping to measure REAL active time)
    // -----------------------------------------------------------------------
    if (path == "/api/telemetry/heartbeat") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        int64_t delta_sec = std::clamp<int64_t>(body.get_int("activeSeconds", 30), 0, 60);
        bool is_page_view = body.get_bool("pageView", false);
        std::string dk = date_key_from_epoch(now);

        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_activity_sessions (username, date_key, ip_address, session_started_at, last_ping_at, active_seconds, page_views) "
                "VALUES (?, ?, ?, ?, ?, ?, ?) "
                "ON CONFLICT(username, date_key) DO UPDATE SET "
                "ip_address=excluded.ip_address, last_ping_at=excluded.last_ping_at, "
                "active_seconds=active_seconds + excluded.active_seconds, "
                "page_views=page_views + excluded.page_views");
            st.bind_text(1, uname);
            st.bind_text(2, dk);
            st.bind_text(3, client_ip);
            st.bind_int64(4, now);
            st.bind_int64(5, now);
            st.bind_int64(6, delta_sec);
            st.bind_int64(7, is_page_view ? 1 : 0);
            st.step_done();
        }
        {
            SqliteStmt st(db.raw(), "UPDATE users SET last_active_at=? WHERE username=?");
            st.bind_int64(1, now);
            st.bind_text(2, uname);
            st.step_done();
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/notifications/read") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "UPDATE lms_notifications SET is_read=1 WHERE username=?");
        st.bind_text(1, user.get_string("username"));
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Admin User Management: Create, Update, Lock/Unlock, Alert Review
    // -----------------------------------------------------------------------
    if (path == "/api/admin/users/create") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        std::string uname = ascii_lower(trim(body.get_string("username")));
        std::string email = trim(body.get_string("email"));
        std::string full_name = trim(body.get_string("fullName"));
        std::string pw = body.get_string("password");
        std::string role = trim(body.get_string("role", "student"));
        if (uname.size() < 3 || pw.size() < 6 || full_name.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tài khoản (>=3 ký tự), họ tên và mật khẩu (>=6 ký tự) là bắt buộc."}}), 400);
            return true;
        }
        if (role != "student" && role != "lecturer" && role != "admin") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vai trò không hợp lệ."}}), 400);
            return true;
        }
        if (email.empty()) email = uname + "@bnq.edu.vn";
        SqliteDb db = get_db();
        try {
            SqliteStmt st(db.raw(),
                "INSERT INTO users (username, email, password_hash, full_name, xp, streak, role, status, created_at) "
                "VALUES (?, ?, ?, ?, 100, 1, ?, 'active', ?)");
            st.bind_text(1, uname);
            st.bind_text(2, email);
            st.bind_text(3, hash_pw(pw));
            st.bind_text(4, full_name);
            st.bind_text(5, role);
            st.bind_int64(6, now);
            st.step_done();
        } catch (const SqliteError&) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên tài khoản đã tồn tại."}}), 409);
            return true;
        }
        log_activity(db, admin.get_string("username"), "admin_create_user", "user", uname, "Tạo tài khoản vai trò " + role, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"username", uname}}));
        return true;
    }

    if (path == "/api/admin/users/update") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        std::string target = ascii_lower(trim(body.get_string("targetUsername")));
        std::string full_name = trim(body.get_string("fullName"));
        std::string email = trim(body.get_string("email"));
        std::string role = trim(body.get_string("role"));
        std::string new_pw = body.get_string("newPassword");
        if (target.empty() || target == "guest") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tài khoản không hợp lệ."}}), 400);
            return true;
        }
        if (role != "student" && role != "lecturer" && role != "admin") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vai trò không hợp lệ."}}), 400);
            return true;
        }
        if (target == admin.get_string("username") && role != "admin") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không thể tự hạ quyền quản trị của chính mình."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(), "UPDATE users SET full_name=?, email=?, role=? WHERE username=?");
            st.bind_text(1, full_name);
            st.bind_text(2, email);
            st.bind_text(3, role);
            st.bind_text(4, target);
            st.step_done();
        }
        if (new_pw.size() >= 6) {
            SqliteStmt st(db.raw(), "UPDATE users SET password_hash=? WHERE username=?");
            st.bind_text(1, hash_pw(new_pw));
            st.bind_text(2, target);
            st.step_done();
        }
        log_activity(db, admin.get_string("username"), "admin_update_user", "user", target, "Cập nhật thông tin / vai trò " + role, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/admin/users/status") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        std::string target = ascii_lower(trim(body.get_string("targetUsername")));
        std::string status = trim(body.get_string("status"));
        if (target.empty() || target == "guest" || (status != "active" && status != "locked")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Trạng thái hoặc tài khoản không hợp lệ."}}), 400);
            return true;
        }
        if (target == admin.get_string("username") && status == "locked") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không thể tự khóa tài khoản quản trị đang sử dụng."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        {
            SqliteStmt st(db.raw(), "UPDATE users SET status=? WHERE username=?");
            st.bind_text(1, status);
            st.bind_text(2, target);
            st.step_done();
        }
        // Immediately revoke all active sessions when locking account!
        if (status == "locked") {
            SqliteStmt st(db.raw(), "DELETE FROM auth_sessions WHERE username=?");
            st.bind_text(1, target);
            st.step_done();
        }
        log_activity(db, admin.get_string("username"), status == "locked" ? "admin_lock_user" : "admin_unlock_user",
                     "user", target, "Đổi trạng thái thành " + status, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"username", target}, {"status", status}}));
        return true;
    }

    if (path == "/api/admin/security/alerts/review") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        int64_t alert_id = body.get_int("alertId", 0);
        std::string status = trim(body.get_string("status", "reviewed"));
        if (alert_id <= 0 || (status != "reviewed" && status != "dismissed" && status != "open")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thông tin cảnh báo không hợp lệ."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "UPDATE lms_security_alerts SET status=?, reviewed_by=?, reviewed_at=? WHERE id=?");
        st.bind_text(1, status);
        st.bind_text(2, admin.get_string("username"));
        st.bind_int64(3, now);
        st.bind_int64(4, alert_id);
        st.step_done();
        log_activity(db, admin.get_string("username"), "review_security_alert", "alert", std::to_string(alert_id), "Trạng thái: " + status, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Classes CRUD & Membership
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/create") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string name = trim(body.get_string("name"));
        std::string code = trim(body.get_string("code"));
        std::string subject = trim(body.get_string("subject", "Cơ sở dữ liệu"));
        std::string desc = trim(body.get_string("description"));
        std::string semester = trim(body.get_string("semester", "HK1 2026-2027"));
        bool allow_join_req = body.get_bool("allowJoinRequests", true);
        if (name.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tên lớp học không được để trống."}}), 400);
            return true;
        }
        if (code.empty()) code = "CLS-" + random_hex(3);
        std::string id = "cls-" + random_hex(5);
        std::string lec = user.get_string("username");
        SqliteDb db = get_db();
        try {
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_classes (id, code, name, subject, description, semester, lecturer_username, status, allow_join_requests, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, code); st.bind_text(3, name);
            st.bind_text(4, subject); st.bind_text(5, desc); st.bind_text(6, semester);
            st.bind_text(7, lec); st.bind_int64(8, allow_join_req ? 1 : 0); st.bind_int64(9, now); st.bind_int64(10, now);
            st.step_done();
        } catch (const SqliteError&) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Mã lớp đã tồn tại."}}), 409);
            return true;
        }
        {
            SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO lms_class_members (class_id, username, member_role, joined_at) VALUES (?, ?, 'lecturer', ?)");
            st.bind_text(1, id); st.bind_text(2, lec); st.bind_int64(3, now);
            st.step_done();
        }
        int added_students = 0;
        if (body.has("studentUsernames") && body.get("studentUsernames").is_array()) {
            for (const auto& sv : body.get("studentUsernames").as_array()) {
                std::string su = ascii_lower(trim(sv.to_plain_string()));
                if (su.empty() || su == "guest") continue;
                SqliteStmt chk(db.raw(), "SELECT 1 FROM users WHERE username=? AND role='student' AND status='active'");
                chk.bind_text(1, su);
                if (!chk.step_row()) continue;
                SqliteStmt ins(db.raw(), "INSERT OR IGNORE INTO lms_class_members (class_id, username, member_role, joined_at) VALUES (?, ?, 'student', ?)");
                ins.bind_text(1, id); ins.bind_text(2, su); ins.bind_int64(3, now);
                ins.step_done();
                if (sqlite3_changes(db.raw()) > 0) {
                    ++added_students;
                    create_notification(db, su, "Bạn được thêm vào lớp học mới", "Giảng viên đã thêm bạn vào lớp " + name + " (" + code + ").", "class");
                }
            }
        }
        {
            SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO lms_grade_configs (class_id, updated_by, updated_at) VALUES (?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, lec); st.bind_int64(3, now);
            st.step_done();
        }
        log_activity(db, lec, "create_class", "class", id, name + " (SV: " + std::to_string(added_students) + ")", client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"id", id}, {"code", code}, {"addedStudents", added_students}}));
        return true;
    }

    if (path == "/api/lms/classes/update") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền sửa lớp này."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "UPDATE lms_classes SET name=?, subject=?, description=?, semester=?, updated_at=? WHERE id=?");
        st.bind_text(1, trim(body.get_string("name")));
        st.bind_text(2, trim(body.get_string("subject", "Cơ sở dữ liệu")));
        st.bind_text(3, trim(body.get_string("description")));
        st.bind_text(4, trim(body.get_string("semester")));
        st.bind_int64(5, now);
        st.bind_text(6, id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/classes/archive") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        std::string status = trim(body.get_string("status", "archived"));
        if (status != "active" && status != "archived") status = "archived";
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền lưu trữ lớp này."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "UPDATE lms_classes SET status=?, updated_at=? WHERE id=?");
        st.bind_text(1, status); st.bind_int64(2, now); st.bind_text(3, id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/classes/members/add") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string target = ascii_lower(trim(body.get_string("username")));
        std::string m_role = trim(body.get_string("memberRole", "student"));
        if (m_role != "student" && m_role != "lecturer") m_role = "student";
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền thêm thành viên vào lớp này."}}), 403);
            return true;
        }
        {
            SqliteStmt chk(db.raw(), "SELECT 1 FROM users WHERE username=? AND username!='guest'");
            chk.bind_text(1, target);
            if (!chk.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy tài khoản người dùng."}}), 404);
                return true;
            }
        }
        SqliteStmt st(db.raw(), "INSERT OR REPLACE INTO lms_class_members (class_id, username, member_role, joined_at) VALUES (?, ?, ?, ?)");
        st.bind_text(1, class_id); st.bind_text(2, target); st.bind_text(3, m_role); st.bind_int64(4, now);
        st.step_done();
        create_notification(db, target, "Được thêm vào lớp học mới", "Bạn đã được phân công tham gia lớp học trên BNQ LMS.", "class");
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/classes/members/remove") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string target = ascii_lower(trim(body.get_string("username")));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền xóa thành viên lớp này."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "DELETE FROM lms_class_members WHERE class_id=? AND username=?");
        st.bind_text(1, class_id); st.bind_text(2, target);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Lectures Save / Delete
    // -----------------------------------------------------------------------
    if (path == "/api/lms/lectures/save") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string id = trim(body.get_string("id"));
        std::string title = trim(body.get_string("title"));
        if (class_id.empty() || title.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thiếu lớp học hoặc tiêu đề bài giảng."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền quản lý bài giảng lớp này."}}), 403);
            return true;
        }
        std::string subject = trim(body.get_string("subject", "Cơ sở dữ liệu"));
        std::string desc = trim(body.get_string("description"));
        std::string content_md = body.get_string("contentMd");
        bool is_pub = body.get_bool("isPublished", true);
        std::string fname = basename_utf8(body.get_string("fileName"));
        std::string ftype = trim(body.get_string("fileType"));
        auto fdata = decode_data_url_or_b64(body.get_string("fileBase64"));

        if (id.empty()) {
            id = "lec-" + random_hex(5);
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_lectures (id, class_id, subject, title, description, content_md, file_name, file_type, file_data, is_published, created_by, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, class_id); st.bind_text(3, subject);
            st.bind_text(4, title); st.bind_text(5, desc); st.bind_text(6, content_md);
            st.bind_text(7, fname); st.bind_text(8, ftype);
            if (!fdata.empty()) st.bind_blob(9, fdata); else st.bind_null(9);
            st.bind_int64(10, is_pub ? 1 : 0); st.bind_text(11, user.get_string("username"));
            st.bind_int64(12, now); st.bind_int64(13, now);
            st.step_done();
        } else {
            if (!fdata.empty()) {
                SqliteStmt st(db.raw(),
                    "UPDATE lms_lectures SET subject=?, title=?, description=?, content_md=?, file_name=?, file_type=?, file_data=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
                st.bind_text(1, subject); st.bind_text(2, title); st.bind_text(3, desc); st.bind_text(4, content_md);
                st.bind_text(5, fname); st.bind_text(6, ftype); st.bind_blob(7, fdata);
                st.bind_int64(8, is_pub ? 1 : 0); st.bind_int64(9, now); st.bind_text(10, id); st.bind_text(11, class_id);
                st.step_done();
            } else {
                SqliteStmt st(db.raw(),
                    "UPDATE lms_lectures SET subject=?, title=?, description=?, content_md=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
                st.bind_text(1, subject); st.bind_text(2, title); st.bind_text(3, desc); st.bind_text(4, content_md);
                st.bind_int64(5, is_pub ? 1 : 0); st.bind_int64(6, now); st.bind_text(7, id); st.bind_text(8, class_id);
                st.step_done();
            }
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"id", id}}));
        return true;
    }

    if (path == "/api/lms/lectures/delete") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        std::string class_id = trim(body.get_string("classId"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền xóa bài giảng."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "DELETE FROM lms_lectures WHERE id=? AND class_id=?");
        st.bind_text(1, id); st.bind_text(2, class_id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Roadmaps Save / Delete / Student Progress Toggle
    // -----------------------------------------------------------------------
    if (path == "/api/lms/roadmaps/save") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string id = trim(body.get_string("id"));
        std::string title = trim(body.get_string("title"));
        if (class_id.empty() || title.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thiếu lớp học hoặc tên lộ trình."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền quản lý lộ trình lớp này."}}), 403);
            return true;
        }
        std::string desc = trim(body.get_string("description"));
        JsonValue chapters = body.has("chapters") && body.get("chapters").is_array() ? body.get("chapters") : JsonValue::array();
        bool is_pub = body.get_bool("isPublished", true);
        if (id.empty()) {
            id = "rm-" + random_hex(5);
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_roadmaps (id, class_id, title, description, chapters_json, is_published, created_by, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, class_id); st.bind_text(3, title); st.bind_text(4, desc);
            st.bind_text(5, chapters.dump(false)); st.bind_int64(6, is_pub ? 1 : 0);
            st.bind_text(7, user.get_string("username")); st.bind_int64(8, now); st.bind_int64(9, now);
            st.step_done();
        } else {
            SqliteStmt st(db.raw(),
                "UPDATE lms_roadmaps SET title=?, description=?, chapters_json=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
            st.bind_text(1, title); st.bind_text(2, desc); st.bind_text(3, chapters.dump(false));
            st.bind_int64(4, is_pub ? 1 : 0); st.bind_int64(5, now); st.bind_text(6, id); st.bind_text(7, class_id);
            st.step_done();
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"id", id}}));
        return true;
    }

    if (path == "/api/lms/roadmaps/delete") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        std::string class_id = trim(body.get_string("classId"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền xóa lộ trình."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "DELETE FROM lms_roadmaps WHERE id=? AND class_id=?");
        st.bind_text(1, id); st.bind_text(2, class_id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/roadmaps/progress") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string roadmap_id = trim(body.get_string("roadmapId"));
        std::string item_id = trim(body.get_string("itemId"));
        std::string uname = user.get_string("username");
        SqliteDb db = get_db();
        std::string class_id, chapters_raw;
        {
            SqliteStmt st(db.raw(), "SELECT class_id, chapters_json FROM lms_roadmaps WHERE id=?");
            st.bind_text(1, roadmap_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy lộ trình."}}), 404);
                return true;
            }
            class_id = st.col_text(0);
            chapters_raw = st.col_text(1);
        }
        if (!is_class_member(db, class_id, uname, user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }
        std::unordered_set<std::string> valid_items;
        JsonValue chs;
        if (JsonValue::try_parse(chapters_raw, chs) && chs.is_array()) {
            for (const auto& ch : chs.as_array()) {
                const auto& items = ch.get("items");
                if (items.is_array()) {
                    for (const auto& it : items.as_array()) {
                        valid_items.insert(it.get_string("id"));
                    }
                }
            }
        }
        if (!valid_items.count(item_id)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Mục lộ trình không hợp lệ."}}), 400);
            return true;
        }
        std::vector<std::string> done;
        {
            SqliteStmt st(db.raw(), "SELECT completed_items_json FROM lms_roadmap_progress WHERE roadmap_id=? AND username=?");
            st.bind_text(1, roadmap_id); st.bind_text(2, uname);
            if (st.step_row()) {
                JsonValue arr;
                if (JsonValue::try_parse(st.col_text(0), arr) && arr.is_array()) {
                    for (const auto& v : arr.as_array()) done.push_back(v.to_plain_string());
                }
            }
        }
        auto it = std::find(done.begin(), done.end(), item_id);
        if (it != done.end()) done.erase(it);
        else done.push_back(item_id);

        JsonValue arr = JsonValue::array();
        for (const auto& s : done) arr.push_back(s);
        double pct = valid_items.empty() ? 0.0 : round2((static_cast<double>(done.size()) / valid_items.size()) * 100.0);
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_roadmap_progress (roadmap_id, username, completed_items_json, progress_percent, updated_at) "
                "VALUES (?, ?, ?, ?, ?) ON CONFLICT(roadmap_id, username) DO UPDATE SET "
                "completed_items_json=excluded.completed_items_json, progress_percent=excluded.progress_percent, updated_at=excluded.updated_at");
            st.bind_text(1, roadmap_id); st.bind_text(2, uname); st.bind_text(3, arr.dump(false));
            sqlite3_bind_double(st.raw(), 4, pct); st.bind_int64(5, now);
            st.step_done();
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"completedItems", arr}, {"progressPercent", pct}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // LMS Study Materials / Syllabi Save & Delete
    // -----------------------------------------------------------------------
    if (path == "/api/lms/materials/save") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string id = trim(body.get_string("id"));
        std::string title = trim(body.get_string("title"));
        if (class_id.empty() || title.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thiếu lớp học hoặc tiêu đề đề cương."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền quản lý đề cương lớp này."}}), 403);
            return true;
        }
        std::string subject = trim(body.get_string("subject", "Cơ sở dữ liệu"));
        std::string desc = trim(body.get_string("description"));
        std::string content_md = body.get_string("contentMd");
        bool is_pub = body.get_bool("isPublished", true);
        std::string fname = basename_utf8(body.get_string("fileName"));
        std::string ftype = trim(body.get_string("fileType"));
        auto fdata = decode_data_url_or_b64(body.get_string("fileBase64"));

        if (id.empty()) {
            id = "mat-" + random_hex(5);
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_materials (id, class_id, subject, title, description, content_md, file_name, file_type, file_data, is_published, created_by, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, class_id); st.bind_text(3, subject);
            st.bind_text(4, title); st.bind_text(5, desc); st.bind_text(6, content_md);
            st.bind_text(7, fname); st.bind_text(8, ftype);
            if (!fdata.empty()) st.bind_blob(9, fdata); else st.bind_null(9);
            st.bind_int64(10, is_pub ? 1 : 0); st.bind_text(11, user.get_string("username"));
            st.bind_int64(12, now); st.bind_int64(13, now);
            st.step_done();
        } else {
            if (!fdata.empty()) {
                SqliteStmt st(db.raw(),
                    "UPDATE lms_materials SET subject=?, title=?, description=?, content_md=?, file_name=?, file_type=?, file_data=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
                st.bind_text(1, subject); st.bind_text(2, title); st.bind_text(3, desc); st.bind_text(4, content_md);
                st.bind_text(5, fname); st.bind_text(6, ftype); st.bind_blob(7, fdata);
                st.bind_int64(8, is_pub ? 1 : 0); st.bind_int64(9, now); st.bind_text(10, id); st.bind_text(11, class_id);
                st.step_done();
            } else {
                SqliteStmt st(db.raw(),
                    "UPDATE lms_materials SET subject=?, title=?, description=?, content_md=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
                st.bind_text(1, subject); st.bind_text(2, title); st.bind_text(3, desc); st.bind_text(4, content_md);
                st.bind_int64(5, is_pub ? 1 : 0); st.bind_int64(6, now); st.bind_text(7, id); st.bind_text(8, class_id);
                st.step_done();
            }
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"id", id}}));
        return true;
    }

    if (path == "/api/lms/materials/delete") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        std::string class_id = trim(body.get_string("classId"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền xóa đề cương."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "DELETE FROM lms_materials WHERE id=? AND class_id=?");
        st.bind_text(1, id); st.bind_text(2, class_id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    return false;
}

} // namespace bnq_lms
