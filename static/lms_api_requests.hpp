#pragma once
// LMS API Part 3:
// - Section 15: Lecturer Student Directory, Student Join-by-Code, Discover Classes, Join Requests & Approval
// - Section 19: /admin Access Request & Admin Approval Workflow (strict backend RBAC)

namespace bnq_lms {

inline bool handle_lms_get_part3(const HttpRequest& req, const std::string& path,
                                 const std::unordered_map<std::string, std::string>& qs,
                                 HttpResponse& out_res) {
    // -----------------------------------------------------------------------
    // 15.1 Lecturer: List real active students on platform (searchable)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/students") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string q = utf8_lower(trim(qs.count("q") ? qs.at("q") : ""));
        SqliteDb db = get_db();
        JsonValue students = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT username, full_name, email, created_at FROM users "
            "WHERE role='student' AND status='active' AND username!='guest' ORDER BY full_name ASC");
        while (st.step_row()) {
            std::string u = st.col_text(0), fn = st.col_text(1), em = st.col_text(2);
            if (!q.empty()) {
                std::string hay = utf8_lower(u + " " + fn + " " + em);
                if (hay.find(q) == std::string::npos) continue;
            }
            students.push_back(JsonValue::object({
                {"username", u}, {"fullName", fn}, {"email", em}, {"createdAt", st.col_int64(3)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"students", students}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 15.2 Method 1: Student looks up class by code before confirming join
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/lookup") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string code = trim(qs.count("code") ? qs.at("code") : "");
        if (code.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập mã lớp."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(),
            "SELECT c.id, c.code, c.name, c.subject, c.description, c.semester, c.status, c.lecturer_username, "
            "(SELECT full_name FROM users u WHERE u.username=c.lecturer_username) AS lec_name, "
            "(SELECT COUNT(*) FROM lms_class_members m WHERE m.class_id=c.id AND m.member_role='student') AS stu_cnt "
            "FROM lms_classes c WHERE LOWER(c.code)=LOWER(?) LIMIT 1");
        st.bind_text(1, code);
        if (!st.step_row()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy lớp học với mã này. Vui lòng kiểm tra lại."}}), 404);
            return true;
        }
        std::string cid = st.col_text(0);
        bool already = is_class_member(db, cid, user.get_string("username"), "student");
        out_res = make_json_response(JsonValue::object({
            {"ok", true},
            {"class", JsonValue::object({
                {"id", cid}, {"code", st.col_text(1)}, {"name", st.col_text(2)}, {"subject", st.col_text(3)},
                {"description", st.col_text(4)}, {"semester", st.col_text(5)}, {"status", st.col_text(6)},
                {"lecturerUsername", st.col_text(7)}, {"lecturerName", st.col_text(8)},
                {"studentCount", st.col_int64(9)}, {"alreadyMember", already},
            })},
        }));
        return true;
    }

    // -----------------------------------------------------------------------
    // 15.2 Method 2: Student discovers classes accepting join requests
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/discover") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string q = utf8_lower(trim(qs.count("q") ? qs.at("q") : ""));
        SqliteDb db = get_db();
        JsonValue classes = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT c.id, c.code, c.name, c.subject, c.description, c.semester, c.lecturer_username, c.allow_join_requests, "
            "(SELECT full_name FROM users u WHERE u.username=c.lecturer_username) AS lec_name, "
            "(SELECT COUNT(*) FROM lms_class_members m WHERE m.class_id=c.id AND m.member_role='student') AS stu_cnt "
            "FROM lms_classes c WHERE c.status='active' ORDER BY c.created_at DESC");
        while (st.step_row()) {
            std::string cid = st.col_text(0);
            std::string cname = st.col_text(2);
            std::string subj = st.col_text(3);
            std::string desc = st.col_text(4);
            std::string lec_name = st.col_text(8);
            bool allow_req = st.col_int64(7) != 0;
            if (!q.empty()) {
                std::string hay = utf8_lower(st.col_text(1) + " " + cname + " " + subj + " " + lec_name + " " + desc);
                if (hay.find(q) == std::string::npos) continue;
            }
            bool is_mem = is_class_member(db, cid, uname, "student");
            std::string req_status = "none";
            {
                SqliteStmt r(db.raw(),
                    "SELECT status FROM lms_class_join_requests WHERE class_id=? AND username=? ORDER BY id DESC LIMIT 1");
                r.bind_text(1, cid); r.bind_text(2, uname);
                if (r.step_row()) req_status = r.col_text(0);
            }
            classes.push_back(JsonValue::object({
                {"id", cid}, {"code", st.col_text(1)}, {"name", cname}, {"subject", subj},
                {"description", desc}, {"semester", st.col_text(5)},
                {"lecturerUsername", st.col_text(6)}, {"lecturerName", lec_name},
                {"allowJoinRequests", allow_req}, {"studentCount", st.col_int64(9)},
                {"isMember", is_mem}, {"requestStatus", is_mem ? "member" : req_status},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"classes", classes}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 15.2 List class join requests (Lecturer for their classes / Student for self)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/join-requests") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        SqliteDb db = get_db();
        JsonValue reqs = JsonValue::array();

        if (role == "lecturer") {
            std::string sql =
                "SELECT r.id, r.class_id, c.code, c.name, r.username, u.full_name, u.email, r.message, r.status, r.created_at, r.reviewed_at "
                "FROM lms_class_join_requests r "
                "JOIN lms_classes c ON c.id=r.class_id "
                "JOIN users u ON u.username=r.username "
                "WHERE (c.lecturer_username=? OR EXISTS (SELECT 1 FROM lms_class_members cm WHERE cm.class_id=c.id AND cm.username=? AND cm.member_role='lecturer')) " +
                (class_id.empty() ? std::string("") : std::string("AND r.class_id=? ")) +
                "ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END, r.id DESC LIMIT 100";
            SqliteStmt st(db.raw(), sql);
            st.bind_text(1, uname); st.bind_text(2, uname);
            if (!class_id.empty()) st.bind_text(3, class_id);
            while (st.step_row()) {
                reqs.push_back(JsonValue::object({
                    {"id", st.col_int64(0)}, {"classId", st.col_text(1)}, {"classCode", st.col_text(2)}, {"className", st.col_text(3)},
                    {"username", st.col_text(4)}, {"fullName", st.col_text(5)}, {"email", st.col_text(6)},
                    {"message", st.col_text(7)}, {"status", st.col_text(8)},
                    {"createdAt", st.col_int64(9)}, {"reviewedAt", st.col_int64(10)},
                }));
            }
        } else {
            SqliteStmt st(db.raw(),
                "SELECT r.id, r.class_id, c.code, c.name, c.lecturer_username, "
                "(SELECT full_name FROM users u WHERE u.username=c.lecturer_username), r.message, r.status, r.created_at, r.reviewed_at "
                "FROM lms_class_join_requests r JOIN lms_classes c ON c.id=r.class_id "
                "WHERE r.username=? ORDER BY r.id DESC LIMIT 50");
            st.bind_text(1, uname);
            while (st.step_row()) {
                reqs.push_back(JsonValue::object({
                    {"id", st.col_int64(0)}, {"classId", st.col_text(1)}, {"classCode", st.col_text(2)}, {"className", st.col_text(3)},
                    {"lecturerUsername", st.col_text(4)}, {"lecturerName", st.col_text(5)},
                    {"message", st.col_text(6)}, {"status", st.col_text(7)},
                    {"createdAt", st.col_int64(8)}, {"reviewedAt", st.col_int64(9)},
                }));
            }
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"requests", reqs}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 19.2 Caller checks ONLY their own /admin access request status
    // -----------------------------------------------------------------------
    if (path == "/api/admin/access-requests/me") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        SqliteDb db = get_db();
        JsonValue latest = JsonValue(nullptr);
        std::string status = (role == "admin") ? "approved" : "none";
        {
            SqliteStmt st(db.raw(),
                "SELECT id, reason, status, reviewed_by, reviewed_at, created_at FROM lms_admin_access_requests "
                "WHERE username=? ORDER BY id DESC LIMIT 1");
            st.bind_text(1, uname);
            if (st.step_row()) {
                if (role != "admin") status = st.col_text(2);
                latest = JsonValue::object({
                    {"id", st.col_int64(0)}, {"reason", st.col_text(1)}, {"status", st.col_text(2)},
                    {"reviewedBy", st.col_text(3)}, {"reviewedAt", st.col_int64(4)}, {"createdAt", st.col_int64(5)},
                });
            }
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"isAdmin", role == "admin"}, {"status", status}, {"request", latest},
        }));
        return true;
    }

    // -----------------------------------------------------------------------
    // 19.3 Admin-ONLY list of all /admin access requests
    // -----------------------------------------------------------------------
    if (path == "/api/admin/access-requests") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        SqliteDb db = get_db();
        JsonValue reqs = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT r.id, r.username, u.full_name, u.email, u.role, r.reason, r.status, r.reviewed_by, r.reviewed_at, r.created_at "
            "FROM lms_admin_access_requests r JOIN users u ON u.username=r.username "
            "ORDER BY CASE WHEN r.status='pending' THEN 0 ELSE 1 END, r.id DESC LIMIT 100");
        while (st.step_row()) {
            reqs.push_back(JsonValue::object({
                {"id", st.col_int64(0)}, {"username", st.col_text(1)}, {"fullName", st.col_text(2)},
                {"email", st.col_text(3)}, {"currentRole", st.col_text(4)}, {"reason", st.col_text(5)},
                {"status", st.col_text(6)}, {"reviewedBy", st.col_text(7)},
                {"reviewedAt", st.col_int64(8)}, {"createdAt", st.col_int64(9)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"requests", reqs}}));
        return true;
    }

    return false;
}

inline bool handle_lms_post_part3(const HttpRequest& req, const std::string& path,
                                  const JsonValue& body, HttpResponse& out_res) {
    int64_t now = now_epoch_sec();
    std::string client_ip = extract_client_ip(req);

    // -----------------------------------------------------------------------
    // 15.2 Method 1: Student confirms joining class by code
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/join-by-code") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string code = trim(body.get_string("code"));
        if (code.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập mã lớp."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        std::string cid, cname, cstatus, lec;
        {
            SqliteStmt st(db.raw(), "SELECT id, name, status, lecturer_username FROM lms_classes WHERE LOWER(code)=LOWER(?) LIMIT 1");
            st.bind_text(1, code);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Mã lớp không hợp lệ hoặc không tồn tại."}}), 404);
                return true;
            }
            cid = st.col_text(0); cname = st.col_text(1); cstatus = st.col_text(2); lec = st.col_text(3);
        }
        if (cstatus != "active") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Lớp học này đã đóng hoặc lưu trữ, không thể tham gia."}}), 400);
            return true;
        }
        if (is_class_member(db, cid, uname, "student")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn đã là thành viên của lớp học này rồi."}}), 409);
            return true;
        }
        {
            SqliteStmt st(db.raw(), "INSERT OR IGNORE INTO lms_class_members (class_id, username, member_role, joined_at) VALUES (?, ?, 'student', ?)");
            st.bind_text(1, cid); st.bind_text(2, uname); st.bind_int64(3, now);
            st.step_done();
        }
        {
            SqliteStmt upd(db.raw(), "UPDATE lms_class_join_requests SET status='approved', reviewed_by='code', reviewed_at=? WHERE class_id=? AND username=? AND status='pending'");
            upd.bind_int64(1, now); upd.bind_text(2, cid); upd.bind_text(3, uname);
            upd.step_done();
        }
        create_notification(db, lec, "Sinh viên mới tham gia lớp", user.get_string("full_name") + " (@" + uname + ") đã tham gia lớp " + cname + " bằng mã lớp.", "class");
        log_activity(db, uname, "join_class_by_code", "class", cid, cname, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"classId", cid}, {"className", cname}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 15.2 Method 2: Student requests to join class without code
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/join-requests/create") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string cid = trim(body.get_string("classId"));
        std::string msg = trim(body.get_string("message")).substr(0, 300);
        if (cid.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thiếu mã định danh lớp học."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        std::string cname, cstatus, lec;
        bool allow_req = false;
        {
            SqliteStmt st(db.raw(), "SELECT name, status, lecturer_username, allow_join_requests FROM lms_classes WHERE id=?");
            st.bind_text(1, cid);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy lớp học."}}), 404);
                return true;
            }
            cname = st.col_text(0); cstatus = st.col_text(1); lec = st.col_text(2); allow_req = st.col_int64(3) != 0;
        }
        if (cstatus != "active" || !allow_req) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Lớp học hiện đã đóng hoặc không nhận yêu cầu tham gia."}}), 400);
            return true;
        }
        if (is_class_member(db, cid, uname, "student")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn đã thuộc lớp học này rồi."}}), 409);
            return true;
        }
        {
            SqliteStmt chk(db.raw(), "SELECT 1 FROM lms_class_join_requests WHERE class_id=? AND username=? AND status='pending' LIMIT 1");
            chk.bind_text(1, cid); chk.bind_text(2, uname);
            if (chk.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn đã gửi yêu cầu tham gia lớp này và đang chờ giảng viên phê duyệt."}}), 409);
                return true;
            }
        }
        {
            SqliteStmt ins(db.raw(), "INSERT INTO lms_class_join_requests (class_id, username, message, status, created_at) VALUES (?, ?, ?, 'pending', ?)");
            ins.bind_text(1, cid); ins.bind_text(2, uname); ins.bind_text(3, msg); ins.bind_int64(4, now);
            ins.step_done();
        }
        create_notification(db, lec, "Yêu cầu xin tham gia lớp mới", user.get_string("full_name") + " (@" + uname + ") xin tham gia lớp " + cname + ".", "class");
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"status", "pending"}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 15.2 Lecturer approves or rejects student join request
    // -----------------------------------------------------------------------
    if (path == "/api/lms/classes/join-requests/review") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        int64_t req_id = body.get_int("requestId", 0);
        std::string action = trim(body.get_string("action")); // approve | reject
        if (req_id <= 0 || (action != "approve" && action != "reject")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Hành động duyệt không hợp lệ."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        std::string cid, stu_u, cname, cur_st;
        {
            SqliteStmt st(db.raw(),
                "SELECT r.class_id, r.username, c.name, r.status FROM lms_class_join_requests r "
                "JOIN lms_classes c ON c.id=r.class_id WHERE r.id=?");
            st.bind_int64(1, req_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy yêu cầu tham gia."}}), 404);
                return true;
            }
            cid = st.col_text(0); stu_u = st.col_text(1); cname = st.col_text(2); cur_st = st.col_text(3);
        }
        if (!is_class_lecturer(db, cid, user.get_string("username"), "lecturer")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền duyệt yêu cầu của lớp này."}}), 403);
            return true;
        }
        if (cur_st != "pending") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Yêu cầu này đã được xử lý trước đó."}}), 400);
            return true;
        }
        std::string next_st = (action == "approve") ? "approved" : "rejected";
        {
            SqliteStmt st(db.raw(), "UPDATE lms_class_join_requests SET status=?, reviewed_by=?, reviewed_at=? WHERE id=?");
            st.bind_text(1, next_st); st.bind_text(2, user.get_string("username")); st.bind_int64(3, now); st.bind_int64(4, req_id);
            st.step_done();
        }
        if (action == "approve") {
            SqliteStmt ins(db.raw(), "INSERT OR IGNORE INTO lms_class_members (class_id, username, member_role, joined_at) VALUES (?, ?, 'student', ?)");
            ins.bind_text(1, cid); ins.bind_text(2, stu_u); ins.bind_int64(3, now);
            ins.step_done();
            create_notification(db, stu_u, "Yêu cầu tham gia lớp được chấp nhận", "Giảng viên đã chấp nhận yêu cầu tham gia lớp " + cname + " của bạn!", "class");
        } else {
            create_notification(db, stu_u, "Yêu cầu tham gia lớp bị từ chối", "Giảng viên đã từ chối yêu cầu tham gia lớp " + cname + ".", "class");
        }
        log_activity(db, user.get_string("username"), "review_join_request_" + action, "class", cid, "Sinh viên: @" + stu_u, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"status", next_st}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 19.2 Authenticated non-admin requests /admin access (NEVER auto-grants!)
    // -----------------------------------------------------------------------
    if (path == "/api/admin/access-requests/create") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string reason = trim(body.get_string("reason")).substr(0, 300);
        SqliteDb db = get_db();
        {
            SqliteStmt chk(db.raw(), "SELECT 1 FROM lms_admin_access_requests WHERE username=? AND status='pending' LIMIT 1");
            chk.bind_text(1, uname);
            if (chk.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn đã có yêu cầu truy cập /admin đang chờ Quản trị viên phê duyệt."}}), 409);
                return true;
            }
        }
        {
            SqliteStmt ins(db.raw(), "INSERT INTO lms_admin_access_requests (username, reason, status, created_at) VALUES (?, ?, 'pending', ?)");
            ins.bind_text(1, uname); ins.bind_text(2, reason); ins.bind_int64(3, now);
            ins.step_done();
        }
        // Notify all existing admins
        {
            SqliteStmt adm(db.raw(), "SELECT username FROM users WHERE role='admin' AND status='active'");
            while (adm.step_row()) {
                create_notification(db, adm.col_text(0), "Yêu cầu quyền truy cập /admin mới",
                    user.get_string("full_name") + " (@" + uname + ") vừa gửi yêu cầu cấp quyền truy cập trang quản trị.", "security");
            }
        }
        log_activity(db, uname, "request_admin_access", "admin_access", uname, reason, client_ip);
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"status", "pending"}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // 19.3 Admin-ONLY approval/rejection of /admin access request
    // -----------------------------------------------------------------------
    if (path == "/api/admin/access-requests/review") {
        JsonValue admin;
        if (!require_roles(req, {"admin"}, admin, out_res)) return true;
        int64_t req_id = body.get_int("requestId", 0);
        std::string action = trim(body.get_string("action")); // approve | reject
        if (req_id <= 0 || (action != "approve" && action != "reject")) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Yêu cầu xử lý không hợp lệ."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        std::string target_u, cur_st;
        {
            SqliteStmt st(db.raw(), "SELECT username, status FROM lms_admin_access_requests WHERE id=?");
            st.bind_int64(1, req_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy yêu cầu truy cập."}}), 404);
                return true;
            }
            target_u = st.col_text(0); cur_st = st.col_text(1);
        }
        if (cur_st != "pending") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Yêu cầu này đã được xử lý trước đó."}}), 400);
            return true;
        }
        std::string next_st = (action == "approve") ? "approved" : "rejected";
        {
            SqliteStmt st(db.raw(), "UPDATE lms_admin_access_requests SET status=?, reviewed_by=?, reviewed_at=? WHERE id=?");
            st.bind_text(1, next_st); st.bind_text(2, admin.get_string("username")); st.bind_int64(3, now); st.bind_int64(4, req_id);
            st.step_done();
        }
        if (action == "approve") {
            SqliteStmt upd(db.raw(), "UPDATE users SET role='admin' WHERE username=?");
            upd.bind_text(1, target_u);
            upd.step_done();
            create_notification(db, target_u, "Yêu cầu truy cập /admin được chấp nhận",
                "Quản trị viên đã phê duyệt yêu cầu cấp quyền Admin của bạn. Hãy tải lại trang để vào /admin.", "security");
            log_activity(db, admin.get_string("username"), "approve_admin_access", "user", target_u, "Cấp quyền admin theo yêu cầu #" + std::to_string(req_id), client_ip);
        } else {
            create_notification(db, target_u, "Yêu cầu truy cập /admin bị từ chối",
                "Quản trị viên đã từ chối yêu cầu cấp quyền truy cập trang quản trị của bạn.", "security");
            log_activity(db, admin.get_string("username"), "reject_admin_access", "user", target_u, "Từ chối yêu cầu #" + std::to_string(req_id), client_ip);
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"status", next_st}, {"targetUsername", target_u}}));
        return true;
    }

    return false;
}

} // namespace bnq_lms
