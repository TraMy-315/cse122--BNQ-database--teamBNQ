#pragma once
// LMS API Part 2: Assignments, Grading, Exams, Anti-Cheat, 10-Point Gradebook, and Study Chatbot

namespace bnq_lms {

inline bool handle_lms_get_part2(const HttpRequest& req, const std::string& path,
                                 const std::unordered_map<std::string, std::string>& qs,
                                 HttpResponse& out_res) {
    // -----------------------------------------------------------------------
    // Assignments List
    // -----------------------------------------------------------------------
    if (path == "/api/lms/assignments") {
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
            std::string("SELECT a.id, a.class_id, a.title, a.description, a.attachment_name, (a.attachment_data IS NOT NULL AND length(a.attachment_data)>0), ") +
            "a.start_at, a.due_at, a.max_score, a.rubric_json, a.late_policy, a.late_penalty_percent, a.is_published, a.created_by, a.created_at, "
            "(SELECT COUNT(*) FROM lms_assignment_submissions s WHERE s.assignment_id=a.id) AS sub_cnt, "
            "(SELECT COUNT(*) FROM lms_assignment_submissions s WHERE s.assignment_id=a.id AND s.status='graded') AS graded_cnt "
            "FROM lms_assignments a WHERE a.class_id=? " + (can_manage ? "" : "AND a.is_published=1 ") + "ORDER BY a.created_at DESC");
        st.bind_text(1, class_id);
        while (st.step_row()) {
            std::string asg_id = st.col_text(0);
            JsonValue rubric = JsonValue::array();
            JsonValue::try_parse(st.col_text(9), rubric);
            JsonValue item = JsonValue::object({
                {"id", asg_id}, {"classId", st.col_text(1)}, {"title", st.col_text(2)},
                {"description", st.col_text(3)}, {"attachmentName", st.col_text(4)},
                {"hasAttachment", st.col_int64(5) != 0}, {"startAt", st.col_int64(6)},
                {"dueAt", st.col_int64(7)}, {"maxScore", sqlite3_column_double(st.raw(), 8)},
                {"rubric", rubric}, {"latePolicy", st.col_text(10)},
                {"latePenaltyPercent", sqlite3_column_double(st.raw(), 11)},
                {"isPublished", st.col_int64(12) != 0}, {"createdBy", st.col_text(13)},
                {"createdAt", st.col_int64(14)}, {"submissionCount", st.col_int64(15)},
                {"gradedCount", st.col_int64(16)}, {"serverTime", now_epoch_sec()},
            });
            // Attach caller's own submission if student
            SqliteStmt sub_st(db.raw(),
                "SELECT id, answer_text, answer_url, file_name, submitted_at, is_late, late_excluded, status, raw_score, final_score, feedback, error_notes, allow_resubmit, is_published "
                "FROM lms_assignment_submissions WHERE assignment_id=? AND username=?");
            sub_st.bind_text(1, asg_id);
            sub_st.bind_text(2, uname);
            if (sub_st.step_row()) {
                bool is_pub = sub_st.col_int64(13) != 0;
                item.set("mySubmission", JsonValue::object({
                    {"id", sub_st.col_text(0)}, {"answerText", sub_st.col_text(1)},
                    {"answerUrl", sub_st.col_text(2)}, {"fileName", sub_st.col_text(3)},
                    {"submittedAt", sub_st.col_int64(4)}, {"isLate", sub_st.col_int64(5) != 0},
                    {"lateExcluded", sub_st.col_int64(6) != 0}, {"status", sub_st.col_text(7)},
                    {"rawScore", (is_pub && !sub_st.col_is_null(8)) ? JsonValue(round2(sqlite3_column_double(sub_st.raw(), 8))) : JsonValue(nullptr)},
                    {"finalScore", (is_pub && !sub_st.col_is_null(9)) ? JsonValue(round2(sqlite3_column_double(sub_st.raw(), 9))) : JsonValue(nullptr)},
                    {"feedback", is_pub || sub_st.col_text(7) == "returned" ? sub_st.col_text(10) : ""},
                    {"errorNotes", is_pub || sub_st.col_text(7) == "returned" ? sub_st.col_text(11) : ""},
                    {"allowResubmit", sub_st.col_int64(12) != 0}, {"isPublished", is_pub},
                }));
            }
            items.push_back(std::move(item));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"assignments", items}, {"serverTime", now_epoch_sec()}}));
        return true;
    }

    if (path == "/api/lms/assignments/attachment") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string id = trim(qs.count("id") ? qs.at("id") : "");
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "SELECT class_id, attachment_name, attachment_data FROM lms_assignments WHERE id=?");
        st.bind_text(1, id);
        if (!st.step_row()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài tập."}}), 404);
            return true;
        }
        if (!is_class_member(db, st.col_text(0), user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền tải tài liệu này."}}), 403);
            return true;
        }
        auto data = st.col_blob(2);
        if (data.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài tập không có tệp đính kèm."}}), 404);
            return true;
        }
        std::string fname = basename_utf8(st.col_text(1));
        if (fname.empty()) fname = "de_bai.bin";
        HttpResponse res;
        res.status = 200;
        res.set_header("Content-Type", guess_mime_type(utf8_path(fname)));
        res.set_header("Content-Disposition", "attachment; filename*=UTF-8''" + url_encode(fname));
        res.body = std::move(data);
        out_res = std::move(res);
        return true;
    }

    // Lecturer views all submissions for an assignment (students strictly blocked from seeing others)
    if (path == "/api/lms/assignments/submissions") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string asg_id = trim(qs.count("assignmentId") ? qs.at("assignmentId") : "");
        std::string filter = trim(qs.count("filter") ? qs.at("filter") : "all");
        SqliteDb db = get_db();
        std::string class_id;
        double max_score = 10.0, late_penalty = 20.0;
        std::string late_policy = "deduct", title;
        {
            SqliteStmt st(db.raw(), "SELECT class_id, title, max_score, late_policy, late_penalty_percent FROM lms_assignments WHERE id=?");
            st.bind_text(1, asg_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài tập."}}), 404);
                return true;
            }
            class_id = st.col_text(0);
            title = st.col_text(1);
            max_score = sqlite3_column_double(st.raw(), 2);
            late_policy = st.col_text(3);
            late_penalty = sqlite3_column_double(st.raw(), 4);
        }
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền chấm bài lớp này."}}), 403);
            return true;
        }
        JsonValue subs = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT s.id, s.username, u.full_name, u.email, s.answer_text, s.answer_url, s.file_name, (s.file_data IS NOT NULL AND length(s.file_data)>0), "
            "s.submitted_at, s.is_late, s.late_excluded, s.status, s.raw_score, s.final_score, s.feedback, s.error_notes, s.allow_resubmit, s.is_published, s.graded_by, s.graded_at "
            "FROM lms_assignment_submissions s JOIN users u ON u.username=s.username "
            "WHERE s.assignment_id=? ORDER BY s.submitted_at DESC");
        st.bind_text(1, asg_id);
        while (st.step_row()) {
            std::string stt = st.col_text(11);
            if (filter == "graded" && stt != "graded") continue;
            if (filter == "ungraded" && stt == "graded") continue;
            subs.push_back(JsonValue::object({
                {"id", st.col_text(0)}, {"username", st.col_text(1)}, {"fullName", st.col_text(2)}, {"email", st.col_text(3)},
                {"answerText", st.col_text(4)}, {"answerUrl", st.col_text(5)}, {"fileName", st.col_text(6)},
                {"hasFile", st.col_int64(7) != 0}, {"submittedAt", st.col_int64(8)},
                {"isLate", st.col_int64(9) != 0}, {"lateExcluded", st.col_int64(10) != 0},
                {"status", stt},
                {"rawScore", st.col_is_null(12) ? JsonValue(nullptr) : JsonValue(round2(sqlite3_column_double(st.raw(), 12)))},
                {"finalScore", st.col_is_null(13) ? JsonValue(nullptr) : JsonValue(round2(sqlite3_column_double(st.raw(), 13)))},
                {"feedback", st.col_text(14)}, {"errorNotes", st.col_text(15)},
                {"allowResubmit", st.col_int64(16) != 0}, {"isPublished", st.col_int64(17) != 0},
                {"gradedBy", st.col_text(18)}, {"gradedAt", st.col_int64(19)},
            }));
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"assignmentId", asg_id}, {"classId", class_id}, {"title", title},
            {"maxScore", max_score}, {"latePolicy", late_policy}, {"latePenaltyPercent", late_penalty},
            {"submissions", subs},
        }));
        return true;
    }

    if (path == "/api/lms/assignments/submission-file") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string sub_id = trim(qs.count("id") ? qs.at("id") : "");
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(),
            "SELECT s.username, a.class_id, s.file_name, s.file_data "
            "FROM lms_assignment_submissions s JOIN lms_assignments a ON a.id=s.assignment_id WHERE s.id=?");
        st.bind_text(1, sub_id);
        if (!st.step_row()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài nộp."}}), 404);
            return true;
        }
        std::string owner = st.col_text(0);
        std::string class_id = st.col_text(1);
        std::string caller = user.get_string("username");
        std::string role = user.get_string("role");
        if (caller != owner && !is_class_lecturer(db, class_id, caller, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền tải bài làm của sinh viên khác."}}), 403);
            return true;
        }
        auto data = st.col_blob(3);
        if (data.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài nộp không có tệp đính kèm."}}), 404);
            return true;
        }
        std::string fname = basename_utf8(st.col_text(2));
        if (fname.empty()) fname = "bai_nop.bin";
        HttpResponse res;
        res.status = 200;
        res.set_header("Content-Type", guess_mime_type(utf8_path(fname)));
        res.set_header("Content-Disposition", "attachment; filename*=UTF-8''" + url_encode(fname));
        res.body = std::move(data);
        out_res = std::move(res);
        return true;
    }

    // -----------------------------------------------------------------------
    // Exams List & Detail (correct answers stripped for students!)
    // -----------------------------------------------------------------------
    if (path == "/api/lms/exams") {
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
        JsonValue exams = JsonValue::array();
        SqliteStmt st(db.raw(),
            std::string("SELECT e.id, e.class_id, e.title, e.description, e.duration_minutes, e.open_at, e.close_at, e.max_score, e.is_published, e.created_by, e.created_at, ") +
            "(SELECT COUNT(*) FROM lms_exam_questions q WHERE q.exam_id=e.id) AS q_cnt, "
            "(SELECT COUNT(*) FROM lms_exam_submissions s WHERE s.exam_id=e.id) AS sub_cnt, "
            "(SELECT COUNT(*) FROM lms_exam_events ev WHERE ev.exam_id=e.id) AS alert_cnt "
            "FROM lms_exams e WHERE e.class_id=? " + (can_manage ? "" : "AND e.is_published=1 ") + "ORDER BY e.created_at DESC");
        st.bind_text(1, class_id);
        while (st.step_row()) {
            std::string ex_id = st.col_text(0);
            JsonValue ex = JsonValue::object({
                {"id", ex_id}, {"classId", st.col_text(1)}, {"title", st.col_text(2)},
                {"description", st.col_text(3)}, {"durationMinutes", st.col_int64(4)},
                {"openAt", st.col_int64(5)}, {"closeAt", st.col_int64(6)},
                {"maxScore", sqlite3_column_double(st.raw(), 7)}, {"isPublished", st.col_int64(8) != 0},
                {"createdBy", st.col_text(9)}, {"createdAt", st.col_int64(10)},
                {"questionCount", st.col_int64(11)}, {"submissionCount", st.col_int64(12)},
                {"anomalyEventCount", can_manage ? st.col_int64(13) : 0},
                {"serverTime", now_epoch_sec()},
            });
            SqliteStmt sub(db.raw(),
                "SELECT id, started_at, submitted_at, auto_score, manual_score, total_score, status, feedback, is_published "
                "FROM lms_exam_submissions WHERE exam_id=? AND username=?");
            sub.bind_text(1, ex_id); sub.bind_text(2, uname);
            if (sub.step_row()) {
                bool pub = sub.col_int64(8) != 0;
                ex.set("mySubmission", JsonValue::object({
                    {"id", sub.col_text(0)}, {"startedAt", sub.col_int64(1)}, {"submittedAt", sub.col_int64(2)},
                    {"autoScore", pub ? JsonValue(round2(sqlite3_column_double(sub.raw(), 3))) : JsonValue(nullptr)},
                    {"manualScore", pub ? JsonValue(round2(sqlite3_column_double(sub.raw(), 4))) : JsonValue(nullptr)},
                    {"totalScore", pub ? JsonValue(round2(sqlite3_column_double(sub.raw(), 5))) : JsonValue(nullptr)},
                    {"status", sub.col_text(6)}, {"feedback", pub ? sub.col_text(7) : ""}, {"isPublished", pub},
                }));
            }
            exams.push_back(std::move(ex));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"exams", exams}, {"serverTime", now_epoch_sec()}}));
        return true;
    }

    if (path == "/api/lms/exams/detail") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string exam_id = trim(qs.count("examId") ? qs.at("examId") : "");
        SqliteDb db = get_db();
        JsonValue exam = JsonValue::object();
        std::string class_id;
        {
            SqliteStmt st(db.raw(),
                "SELECT id, class_id, title, description, duration_minutes, open_at, close_at, max_score, is_published "
                "FROM lms_exams WHERE id=?");
            st.bind_text(1, exam_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài kiểm tra."}}), 404);
                return true;
            }
            class_id = st.col_text(1);
            exam = JsonValue::object({
                {"id", st.col_text(0)}, {"classId", class_id}, {"title", st.col_text(2)},
                {"description", st.col_text(3)}, {"durationMinutes", st.col_int64(4)},
                {"openAt", st.col_int64(5)}, {"closeAt", st.col_int64(6)},
                {"maxScore", sqlite3_column_double(st.raw(), 7)}, {"isPublished", st.col_int64(8) != 0},
            });
        }
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        if (!is_class_member(db, class_id, uname, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }
        bool can_manage = is_class_lecturer(db, class_id, uname, role);
        JsonValue qs_arr = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT id, order_idx, q_type, prompt, options_json, correct_json, points "
                "FROM lms_exam_questions WHERE exam_id=? ORDER BY order_idx ASC, id ASC");
            st.bind_text(1, exam_id);
            while (st.step_row()) {
                JsonValue opts = JsonValue::array();
                JsonValue::try_parse(st.col_text(4), opts);
                JsonValue qobj = JsonValue::object({
                    {"id", st.col_text(0)}, {"orderIdx", st.col_int64(1)}, {"qType", st.col_text(2)},
                    {"prompt", st.col_text(3)}, {"options", opts}, {"points", sqlite3_column_double(st.raw(), 6)},
                });
                if (can_manage) {
                    JsonValue corr = JsonValue::array();
                    JsonValue::try_parse(st.col_text(5), corr);
                    qobj.set("correct", corr);
                }
                qs_arr.push_back(std::move(qobj));
            }
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"exam", exam}, {"questions", qs_arr}, {"serverTime", now_epoch_sec()},
        }));
        return true;
    }

    if (path == "/api/lms/exams/submissions") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string exam_id = trim(qs.count("examId") ? qs.at("examId") : "");
        SqliteDb db = get_db();
        std::string class_id;
        {
            SqliteStmt st(db.raw(), "SELECT class_id FROM lms_exams WHERE id=?");
            st.bind_text(1, exam_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài kiểm tra."}}), 404);
                return true;
            }
            class_id = st.col_text(0);
        }
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền xem bài kiểm tra lớp này."}}), 403);
            return true;
        }
        JsonValue subs = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT s.id, s.username, u.full_name, s.started_at, s.submitted_at, s.answers_json, "
            "s.auto_score, s.manual_score, s.total_score, s.status, s.feedback, s.is_published "
            "FROM lms_exam_submissions s JOIN users u ON u.username=s.username WHERE s.exam_id=? ORDER BY s.submitted_at DESC");
        st.bind_text(1, exam_id);
        while (st.step_row()) {
            std::string su = st.col_text(1);
            JsonValue ans = JsonValue::object();
            JsonValue::try_parse(st.col_text(5), ans);
            JsonValue events = JsonValue::array();
            {
                SqliteStmt ev(db.raw(),
                    "SELECT event_type, detail, created_at FROM lms_exam_events WHERE exam_id=? AND username=? ORDER BY id ASC LIMIT 50");
                ev.bind_text(1, exam_id); ev.bind_text(2, su);
                while (ev.step_row()) {
                    events.push_back(JsonValue::object({
                        {"eventType", ev.col_text(0)}, {"detail", ev.col_text(1)}, {"createdAt", ev.col_int64(2)},
                    }));
                }
            }
            subs.push_back(JsonValue::object({
                {"id", st.col_text(0)}, {"username", su}, {"fullName", st.col_text(2)},
                {"startedAt", st.col_int64(3)}, {"submittedAt", st.col_int64(4)}, {"answers", ans},
                {"autoScore", round2(sqlite3_column_double(st.raw(), 6))},
                {"manualScore", round2(sqlite3_column_double(st.raw(), 7))},
                {"totalScore", round2(sqlite3_column_double(st.raw(), 8))},
                {"status", st.col_text(9)}, {"feedback", st.col_text(10)},
                {"isPublished", st.col_int64(11) != 0},
                {"anomalyEvents", events},
                {"anomalyCount", static_cast<int64_t>(events.as_array().size())},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"submissions", subs}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Automated 10-Point Gradebook Summary & History
    // -----------------------------------------------------------------------
    if (path == "/api/lms/grades/summary") {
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
        GradeWeights w = get_class_grade_weights(db, class_id);
        if (!can_manage) {
            JsonValue mine = compute_student_class_grade(db, class_id, uname, false);
            out_res = make_json_response(JsonValue::object({{"ok", true}, {"mode", "student"}, {"grade", mine}}));
            return true;
        }
        JsonValue students = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT m.username, u.full_name, u.email FROM lms_class_members m JOIN users u ON u.username=m.username "
                "WHERE m.class_id=? AND m.member_role='student' ORDER BY u.full_name ASC");
            st.bind_text(1, class_id);
            while (st.step_row()) {
                JsonValue g = compute_student_class_grade(db, class_id, st.col_text(0), true);
                g.set("fullName", st.col_text(1));
                g.set("email", st.col_text(2));
                students.push_back(std::move(g));
            }
        }
        JsonValue history = JsonValue::array();
        {
            SqliteStmt st(db.raw(),
                "SELECT id, target_type, target_id, student_username, old_score, new_score, reason, changed_by, changed_at "
                "FROM lms_grade_history WHERE class_id=? ORDER BY id DESC LIMIT 60");
            st.bind_text(1, class_id);
            while (st.step_row()) {
                history.push_back(JsonValue::object({
                    {"id", st.col_int64(0)}, {"targetType", st.col_text(1)}, {"targetId", st.col_text(2)},
                    {"studentUsername", st.col_text(3)},
                    {"oldScore", st.col_is_null(4) ? JsonValue(nullptr) : JsonValue(round2(sqlite3_column_double(st.raw(), 4)))},
                    {"newScore", st.col_is_null(5) ? JsonValue(nullptr) : JsonValue(round2(sqlite3_column_double(st.raw(), 5)))},
                    {"reason", st.col_text(6)}, {"changedBy", st.col_text(7)}, {"changedAt", st.col_int64(8)},
                }));
            }
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"mode", "lecturer"},
            {"weights", JsonValue::object({
                {"assignment", round2(w.assignment * 100.0)}, {"theory", round2(w.theory * 100.0)},
                {"progress", round2(w.progress * 100.0)}, {"participation", round2(w.participation * 100.0)},
            })},
            {"students", students}, {"history", history},
        }));
        return true;
    }

    // -----------------------------------------------------------------------
    // Chatbot Authorized Sources & Private History (strictly private per user!)
    // -----------------------------------------------------------------------
    if (path == "/api/chatbot/sources") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer", "admin"}, user, out_res)) return true;
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        SqliteDb db = get_db();
        if (!class_id.empty() && !is_class_member(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền truy cập nguồn của lớp này."}}), 403);
            return true;
        }
        JsonValue sources = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT id, class_id, title, source_type, url, fetched_at, is_enabled, created_by, length(cached_text) "
            "FROM lms_chatbot_sources WHERE (class_id=? OR class_id='') AND is_enabled=1 ORDER BY created_at DESC");
        st.bind_text(1, class_id);
        while (st.step_row()) {
            sources.push_back(JsonValue::object({
                {"id", st.col_text(0)}, {"classId", st.col_text(1)}, {"title", st.col_text(2)},
                {"sourceType", st.col_text(3)}, {"url", st.col_text(4)}, {"fetchedAt", st.col_int64(5)},
                {"isEnabled", st.col_int64(6) != 0}, {"createdBy", st.col_text(7)}, {"cachedChars", st.col_int64(8)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"sources", sources}}));
        return true;
    }

    if (path == "/api/chatbot/history") {
        // Strictly returns ONLY the logged-in user's own private chat history (Admin cannot read others' chats)
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string class_id = trim(qs.count("classId") ? qs.at("classId") : "");
        SqliteDb db = get_db();
        JsonValue msgs = JsonValue::array();
        SqliteStmt st(db.raw(),
            "SELECT id, class_id, role, content, sources_json, created_at FROM lms_chatbot_messages "
            "WHERE username=? AND (class_id=? OR ?='') ORDER BY id ASC LIMIT 60");
        st.bind_text(1, uname); st.bind_text(2, class_id); st.bind_text(3, class_id);
        while (st.step_row()) {
            JsonValue srcs = JsonValue::array();
            JsonValue::try_parse(st.col_text(4), srcs);
            msgs.push_back(JsonValue::object({
                {"id", st.col_int64(0)}, {"classId", st.col_text(1)}, {"role", st.col_text(2)},
                {"content", st.col_text(3)}, {"sources", srcs}, {"createdAt", st.col_int64(5)},
            }));
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"messages", msgs}}));
        return true;
    }

    return false;
}

inline bool handle_lms_post_part2(const HttpRequest& req, const std::string& path,
                                  const JsonValue& body, HttpResponse& out_res) {
    int64_t now = now_epoch_sec();
    std::string client_ip = extract_client_ip(req);

    // -----------------------------------------------------------------------
    // Assignments Save / Delete / Submit (Server-time deadline) / Grade
    // -----------------------------------------------------------------------
    if (path == "/api/lms/assignments/save") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string id = trim(body.get_string("id"));
        std::string title = trim(body.get_string("title"));
        if (class_id.empty() || title.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thiếu lớp học hoặc tên bài tập."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền tạo bài tập lớp này."}}), 403);
            return true;
        }
        std::string desc = trim(body.get_string("description"));
        int64_t start_at = body.get_int("startAt", now);
        int64_t due_at = body.get_int("dueAt", now + 7 * 86400);
        double max_score = body.has("maxScore") ? body.get("maxScore").as_double(10.0) : 10.0;
        if (max_score <= 0.0 || max_score > 100.0) max_score = 10.0;
        std::string late_policy = trim(body.get_string("latePolicy", "deduct"));
        if (late_policy != "deduct" && late_policy != "zero" && late_policy != "block") late_policy = "deduct";
        double late_penalty = body.has("latePenaltyPercent") ? body.get("latePenaltyPercent").as_double(20.0) : 20.0;
        late_penalty = std::clamp(late_penalty, 0.0, 100.0);
        JsonValue rubric = body.has("rubric") && body.get("rubric").is_array() ? body.get("rubric") : JsonValue::array();
        bool is_pub = body.get_bool("isPublished", true);
        std::string att_name = basename_utf8(body.get_string("attachmentName"));
        auto att_data = decode_data_url_or_b64(body.get_string("attachmentBase64"));

        if (id.empty()) {
            id = "asg-" + random_hex(5);
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_assignments (id, class_id, title, description, attachment_name, attachment_data, start_at, due_at, max_score, rubric_json, late_policy, late_penalty_percent, is_published, created_by, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, class_id); st.bind_text(3, title); st.bind_text(4, desc);
            st.bind_text(5, att_name);
            if (!att_data.empty()) st.bind_blob(6, att_data); else st.bind_null(6);
            st.bind_int64(7, start_at); st.bind_int64(8, due_at);
            sqlite3_bind_double(st.raw(), 9, max_score);
            st.bind_text(10, rubric.dump(false)); st.bind_text(11, late_policy);
            sqlite3_bind_double(st.raw(), 12, late_penalty);
            st.bind_int64(13, is_pub ? 1 : 0); st.bind_text(14, user.get_string("username"));
            st.bind_int64(15, now); st.bind_int64(16, now);
            st.step_done();
        } else {
            SqliteStmt st(db.raw(),
                "UPDATE lms_assignments SET title=?, description=?, start_at=?, due_at=?, max_score=?, rubric_json=?, late_policy=?, late_penalty_percent=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
            st.bind_text(1, title); st.bind_text(2, desc); st.bind_int64(3, start_at); st.bind_int64(4, due_at);
            sqlite3_bind_double(st.raw(), 5, max_score); st.bind_text(6, rubric.dump(false));
            st.bind_text(7, late_policy); sqlite3_bind_double(st.raw(), 8, late_penalty);
            st.bind_int64(9, is_pub ? 1 : 0); st.bind_int64(10, now); st.bind_text(11, id); st.bind_text(12, class_id);
            st.step_done();
            if (!sqlite3_changes(db.raw())) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài tập."}}), 404);
                return true;
            }
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"id", id}}));
        return true;
    }

    if (path == "/api/lms/assignments/delete") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        std::string class_id = trim(body.get_string("classId"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền xóa bài tập."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "DELETE FROM lms_assignments WHERE id=? AND class_id=?");
        st.bind_text(1, id); st.bind_text(2, class_id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/assignments/submit") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string asg_id = trim(body.get_string("assignmentId"));
        std::string uname = user.get_string("username");
        std::string answer_text = trim(body.get_string("answerText"));
        std::string answer_url = trim(body.get_string("answerUrl"));
        std::string file_name = basename_utf8(body.get_string("fileName"));
        auto file_data = decode_data_url_or_b64(body.get_string("fileBase64"));

        if (answer_text.empty() && answer_url.empty() && file_data.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập nội dung bài làm, liên kết hoặc đính kèm tệp."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        std::string class_id, late_policy;
        int64_t start_at = 0, due_at = 0;
        {
            SqliteStmt st(db.raw(), "SELECT class_id, start_at, due_at, late_policy, is_published FROM lms_assignments WHERE id=?");
            st.bind_text(1, asg_id);
            if (!st.step_row() || st.col_int64(4) == 0) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài tập không tồn tại hoặc chưa mở."}}), 404);
                return true;
            }
            class_id = st.col_text(0);
            start_at = st.col_int64(1);
            due_at = st.col_int64(2);
            late_policy = st.col_text(3);
        }
        if (!is_class_member(db, class_id, uname, user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp được giao bài tập này."}}), 403);
            return true;
        }
        // STRICT SERVER-SIDE TIME CHECK (never trust client clock!)
        if (start_at > 0 && now < start_at) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài tập chưa đến thời gian bắt đầu nộp."}}), 400);
            return true;
        }
        bool is_late = (due_at > 0 && now > due_at);
        if (is_late && late_policy == "block") {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Đã quá hạn nộp bài (theo giờ máy chủ). Bài tập này không cho phép nộp trễ."}}), 400);
            return true;
        }
        // Check if already graded and resubmission not permitted
        {
            SqliteStmt chk(db.raw(), "SELECT status, allow_resubmit FROM lms_assignment_submissions WHERE assignment_id=? AND username=?");
            chk.bind_text(1, asg_id); chk.bind_text(2, uname);
            if (chk.step_row()) {
                std::string stt = chk.col_text(0);
                bool allow = chk.col_int64(1) != 0;
                if (stt == "graded" && !allow) {
                    out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài làm đã được chấm điểm và không cho phép nộp lại."}}), 400);
                    return true;
                }
            }
        }
        bool late_excluded = (is_late && late_policy == "zero");
        std::string sub_id = "sub-" + random_hex(5);
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_assignment_submissions (id, assignment_id, username, answer_text, answer_url, file_name, file_data, submitted_at, is_late, late_excluded, status) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'submitted') "
                "ON CONFLICT(assignment_id, username) DO UPDATE SET "
                "answer_text=excluded.answer_text, answer_url=excluded.answer_url, "
                "file_name=CASE WHEN excluded.file_name!='' THEN excluded.file_name ELSE file_name END, "
                "file_data=CASE WHEN excluded.file_data IS NOT NULL THEN excluded.file_data ELSE file_data END, "
                "submitted_at=excluded.submitted_at, is_late=excluded.is_late, late_excluded=excluded.late_excluded, status='submitted'");
            st.bind_text(1, sub_id); st.bind_text(2, asg_id); st.bind_text(3, uname);
            st.bind_text(4, answer_text); st.bind_text(5, answer_url); st.bind_text(6, file_name);
            if (!file_data.empty()) st.bind_blob(7, file_data); else st.bind_null(7);
            st.bind_int64(8, now); st.bind_int64(9, is_late ? 1 : 0); st.bind_int64(10, late_excluded ? 1 : 0);
            st.step_done();
        }
        log_activity(db, uname, "submit_assignment", "assignment", asg_id, is_late ? "Nộp trễ" : "Nộp đúng hạn", client_ip);
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"isLate", is_late}, {"lateExcluded", late_excluded}, {"submittedAt", now},
            {"message", is_late ? (late_excluded ? "Đã nộp bài (trễ hạn - không tính điểm theo chính sách)." : "Đã nộp bài (trễ hạn - áp dụng quy tắc trừ điểm).") : "Đã nộp bài đúng hạn thành công!"},
        }));
        return true;
    }

    if (path == "/api/lms/assignments/grade") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string sub_id = trim(body.get_string("submissionId"));
        std::string action = trim(body.get_string("action", "grade")); // "grade" or "return"
        double raw_score = body.has("rawScore") ? body.get("rawScore").as_double(0.0) : 0.0;
        std::string feedback = trim(body.get_string("feedback"));
        std::string error_notes = trim(body.get_string("errorNotes"));
        bool allow_resubmit = body.get_bool("allowResubmit", action == "return");
        bool is_published = body.get_bool("isPublished", action == "grade");
        std::string reason = trim(body.get_string("reason", "Giảng viên chấm bài"));

        SqliteDb db = get_db();
        std::string asg_id, class_id, student_u, late_policy;
        double max_score = 10.0, late_penalty = 20.0;
        bool is_late = false, had_old = false;
        double old_score = 0.0;
        {
            SqliteStmt st(db.raw(),
                "SELECT s.assignment_id, a.class_id, s.username, a.max_score, a.late_policy, a.late_penalty_percent, s.is_late, s.final_score "
                "FROM lms_assignment_submissions s JOIN lms_assignments a ON a.id=s.assignment_id WHERE s.id=?");
            st.bind_text(1, sub_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài nộp."}}), 404);
                return true;
            }
            asg_id = st.col_text(0); class_id = st.col_text(1); student_u = st.col_text(2);
            max_score = sqlite3_column_double(st.raw(), 3);
            late_policy = st.col_text(4); late_penalty = sqlite3_column_double(st.raw(), 5);
            is_late = st.col_int64(6) != 0;
            had_old = !st.col_is_null(7);
            if (had_old) old_score = sqlite3_column_double(st.raw(), 7);
        }
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền chấm bài lớp này."}}), 403);
            return true;
        }
        raw_score = std::clamp(raw_score, 0.0, max_score);
        double final_score = raw_score;
        bool late_excluded = false;
        if (is_late) {
            if (late_policy == "deduct") final_score = round2(raw_score * (1.0 - late_penalty / 100.0));
            else if (late_policy == "zero") { final_score = 0.0; late_excluded = true; }
        }
        std::string new_status = (action == "return") ? "returned" : "graded";
        {
            SqliteStmt st(db.raw(),
                "UPDATE lms_assignment_submissions SET status=?, raw_score=?, final_score=?, late_excluded=?, feedback=?, error_notes=?, allow_resubmit=?, is_published=?, graded_by=?, graded_at=? WHERE id=?");
            st.bind_text(1, new_status);
            if (action == "return") { st.bind_null(2); st.bind_null(3); }
            else { sqlite3_bind_double(st.raw(), 2, raw_score); sqlite3_bind_double(st.raw(), 3, final_score); }
            st.bind_int64(4, late_excluded ? 1 : 0);
            st.bind_text(5, feedback); st.bind_text(6, error_notes);
            st.bind_int64(7, allow_resubmit ? 1 : 0); st.bind_int64(8, is_published ? 1 : 0);
            st.bind_text(9, user.get_string("username")); st.bind_int64(10, now); st.bind_text(11, sub_id);
            st.step_done();
        }
        if (action == "grade") {
            SqliteStmt hist(db.raw(),
                "INSERT INTO lms_grade_history (target_type, target_id, class_id, student_username, old_score, new_score, reason, changed_by, changed_at) "
                "VALUES ('assignment', ?, ?, ?, ?, ?, ?, ?, ?)");
            hist.bind_text(1, asg_id); hist.bind_text(2, class_id); hist.bind_text(3, student_u);
            if (had_old) sqlite3_bind_double(hist.raw(), 4, old_score); else hist.bind_null(4);
            sqlite3_bind_double(hist.raw(), 5, final_score);
            hist.bind_text(6, reason); hist.bind_text(7, user.get_string("username")); hist.bind_int64(8, now);
            hist.step_done();
            if (is_published) {
                create_notification(db, student_u, "Bài tập đã được chấm điểm",
                    "Giảng viên đã chấm bài tập của bạn. Điểm: " + std::to_string(final_score) + "/" + std::to_string(max_score), "grade");
            }
        } else {
            create_notification(db, student_u, "Bài tập được trả để chỉnh sửa",
                "Giảng viên đã trả lại bài tập kèm nhận xét để bạn chỉnh sửa và nộp lại.", "assignment");
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"finalScore", final_score}, {"status", new_status}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Exams Save / Delete / Start / Anti-cheat Event / Submit / Manual Grade
    // -----------------------------------------------------------------------
    if (path == "/api/lms/exams/save") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string id = trim(body.get_string("id"));
        std::string title = trim(body.get_string("title"));
        if (class_id.empty() || title.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Thiếu lớp học hoặc tên bài kiểm tra."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền quản lý bài kiểm tra lớp này."}}), 403);
            return true;
        }
        std::string desc = trim(body.get_string("description"));
        int64_t duration = std::clamp<int64_t>(body.get_int("durationMinutes", 30), 1, 240);
        int64_t open_at = body.get_int("openAt", now);
        int64_t close_at = body.get_int("closeAt", now + 14 * 86400);
        double max_score = body.has("maxScore") ? body.get("maxScore").as_double(10.0) : 10.0;
        if (max_score <= 0.0) max_score = 10.0;
        bool is_pub = body.get_bool("isPublished", true);

        if (id.empty()) {
            id = "exm-" + random_hex(5);
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_exams (id, class_id, title, description, duration_minutes, open_at, close_at, max_score, is_published, created_by, created_at, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
            st.bind_text(1, id); st.bind_text(2, class_id); st.bind_text(3, title); st.bind_text(4, desc);
            st.bind_int64(5, duration); st.bind_int64(6, open_at); st.bind_int64(7, close_at);
            sqlite3_bind_double(st.raw(), 8, max_score); st.bind_int64(9, is_pub ? 1 : 0);
            st.bind_text(10, user.get_string("username")); st.bind_int64(11, now); st.bind_int64(12, now);
            st.step_done();
        } else {
            SqliteStmt st(db.raw(),
                "UPDATE lms_exams SET title=?, description=?, duration_minutes=?, open_at=?, close_at=?, max_score=?, is_published=?, updated_at=? WHERE id=? AND class_id=?");
            st.bind_text(1, title); st.bind_text(2, desc); st.bind_int64(3, duration);
            st.bind_int64(4, open_at); st.bind_int64(5, close_at); sqlite3_bind_double(st.raw(), 6, max_score);
            st.bind_int64(7, is_pub ? 1 : 0); st.bind_int64(8, now); st.bind_text(9, id); st.bind_text(10, class_id);
            st.step_done();
        }

        if (body.has("questions") && body.get("questions").is_array()) {
            {
                SqliteStmt del(db.raw(), "DELETE FROM lms_exam_questions WHERE exam_id=?");
                del.bind_text(1, id); del.step_done();
            }
            int idx = 1;
            for (const auto& q : body.get("questions").as_array()) {
                std::string qid = trim(q.get_string("id"));
                if (qid.empty()) qid = "q-" + random_hex(4);
                std::string qt = trim(q.get_string("qType", "single"));
                if (qt != "single" && qt != "multi" && qt != "essay") qt = "single";
                std::string prompt = trim(q.get_string("prompt"));
                if (prompt.empty()) continue;
                JsonValue opts = q.has("options") && q.get("options").is_array() ? q.get("options") : JsonValue::array();
                JsonValue corr = q.has("correct") && q.get("correct").is_array() ? q.get("correct") : JsonValue::array();
                double pts = q.has("points") ? q.get("points").as_double(1.0) : 1.0;
                SqliteStmt ins(db.raw(),
                    "INSERT INTO lms_exam_questions (id, exam_id, order_idx, q_type, prompt, options_json, correct_json, points) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
                ins.bind_text(1, qid); ins.bind_text(2, id); ins.bind_int64(3, idx++);
                ins.bind_text(4, qt); ins.bind_text(5, prompt);
                ins.bind_text(6, opts.dump(false)); ins.bind_text(7, corr.dump(false));
                sqlite3_bind_double(ins.raw(), 8, std::max(0.5, pts));
                ins.step_done();
            }
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"id", id}}));
        return true;
    }

    if (path == "/api/lms/exams/delete") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        std::string class_id = trim(body.get_string("classId"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền xóa bài kiểm tra."}}), 403);
            return true;
        }
        SqliteStmt st(db.raw(), "DELETE FROM lms_exams WHERE id=? AND class_id=?");
        st.bind_text(1, id); st.bind_text(2, class_id);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/exams/start") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string exam_id = trim(body.get_string("examId"));
        std::string uname = user.get_string("username");
        std::string sess_id = sha256_hex(req.header("X-BNQ-Session")).substr(0, 16);
        SqliteDb db = get_db();
        std::string class_id;
        int64_t open_at = 0, close_at = 0, dur = 30;
        {
            SqliteStmt st(db.raw(), "SELECT class_id, open_at, close_at, duration_minutes, is_published FROM lms_exams WHERE id=?");
            st.bind_text(1, exam_id);
            if (!st.step_row() || st.col_int64(4) == 0) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài kiểm tra không tồn tại hoặc chưa mở."}}), 404);
                return true;
            }
            class_id = st.col_text(0); open_at = st.col_int64(1); close_at = st.col_int64(2); dur = st.col_int64(3);
        }
        if (!is_class_member(db, class_id, uname, user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }
        if (open_at > 0 && now < open_at) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài kiểm tra chưa đến giờ mở."}}), 400);
            return true;
        }
        if (close_at > 0 && now > close_at) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bài kiểm tra đã đóng (theo giờ máy chủ)."}}), 400);
            return true;
        }
        std::string sub_id;
        int64_t started_at = now;
        {
            SqliteStmt chk(db.raw(), "SELECT id, started_at, status, session_token_id FROM lms_exam_submissions WHERE exam_id=? AND username=?");
            chk.bind_text(1, exam_id); chk.bind_text(2, uname);
            if (chk.step_row()) {
                sub_id = chk.col_text(0);
                started_at = chk.col_int64(1);
                std::string stt = chk.col_text(2);
                std::string prev_sess = chk.col_text(3);
                if (stt != "in_progress") {
                    out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn đã nộp bài kiểm tra này rồi."}}), 400);
                    return true;
                }
                // Detect reload or multi-session anomaly
                std::string ev_type = (prev_sess != sess_id) ? "multi_session" : "page_reload";
                std::string ev_detail = (prev_sess != sess_id) ? "Phát hiện mở bài kiểm tra từ phiên đăng nhập khác." : "Tải lại hoặc mở lại trang bài kiểm tra khi đang làm bài.";
                SqliteStmt ev(db.raw(), "INSERT INTO lms_exam_events (exam_id, submission_id, username, event_type, detail, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)");
                ev.bind_text(1, exam_id); ev.bind_text(2, sub_id); ev.bind_text(3, uname);
                ev.bind_text(4, ev_type); ev.bind_text(5, ev_detail); ev.bind_text(6, client_ip); ev.bind_int64(7, now);
                ev.step_done();
            } else {
                sub_id = "esub-" + random_hex(5);
                SqliteStmt ins(db.raw(),
                    "INSERT INTO lms_exam_submissions (id, exam_id, username, session_token_id, started_at, status) "
                    "VALUES (?, ?, ?, ?, ?, 'in_progress')");
                ins.bind_text(1, sub_id); ins.bind_text(2, exam_id); ins.bind_text(3, uname);
                ins.bind_text(4, sess_id); ins.bind_int64(5, now);
                ins.step_done();
            }
        }
        int64_t deadline = started_at + dur * 60;
        if (close_at > 0 && close_at < deadline) deadline = close_at;
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"submissionId", sub_id}, {"startedAt", started_at}, {"deadlineAt", deadline}, {"serverTime", now},
        }));
        return true;
    }

    if (path == "/api/lms/exams/event") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string exam_id = trim(body.get_string("examId"));
        std::string sub_id = trim(body.get_string("submissionId"));
        std::string ev_type = trim(body.get_string("eventType", "tab_switch"));
        std::string detail = trim(body.get_string("detail"));
        static const std::unordered_set<std::string> allowed_ev = {
            "tab_switch", "page_leave", "page_reload", "multi_session", "unusual_login", "window_blur"
        };
        if (!allowed_ev.count(ev_type)) ev_type = "tab_switch";
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(),
            "INSERT INTO lms_exam_events (exam_id, submission_id, username, event_type, detail, ip_address, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?)");
        st.bind_text(1, exam_id); st.bind_text(2, sub_id); st.bind_text(3, user.get_string("username"));
        st.bind_text(4, ev_type); st.bind_text(5, detail.substr(0, 240)); st.bind_text(6, client_ip); st.bind_int64(7, now);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/exams/submit") {
        JsonValue user;
        if (!require_roles(req, {"student"}, user, out_res)) return true;
        std::string exam_id = trim(body.get_string("examId"));
        std::string uname = user.get_string("username");
        JsonValue answers = body.has("answers") && body.get("answers").is_object() ? body.get("answers") : JsonValue::object();

        SqliteDb db = get_db();
        std::string class_id;
        double max_score = 10.0;
        {
            SqliteStmt st(db.raw(), "SELECT class_id, max_score FROM lms_exams WHERE id=?");
            st.bind_text(1, exam_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài kiểm tra."}}), 404);
                return true;
            }
            class_id = st.col_text(0);
            max_score = sqlite3_column_double(st.raw(), 1);
        }
        if (!is_class_member(db, class_id, uname, user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không thuộc lớp học này."}}), 403);
            return true;
        }

        // Auto-grade single and multi-choice questions; detect if essay questions need manual grading
        double auto_score = 0.0;
        double total_possible = 0.0;
        bool has_essay = false;
        {
            SqliteStmt st(db.raw(), "SELECT id, q_type, correct_json, points FROM lms_exam_questions WHERE exam_id=?");
            st.bind_text(1, exam_id);
            while (st.step_row()) {
                std::string qid = st.col_text(0);
                std::string qt = st.col_text(1);
                double pts = sqlite3_column_double(st.raw(), 3);
                total_possible += pts;
                if (qt == "essay") { has_essay = true; continue; }
                JsonValue corr = JsonValue::array();
                JsonValue::try_parse(st.col_text(2), corr);
                if (!answers.has(qid)) continue;
                const auto& ans_v = answers.get(qid);
                if (qt == "single") {
                    int64_t chosen = ans_v.is_number() ? ans_v.as_int(-1) : -1;
                    if (corr.is_array() && !corr.as_array().empty() && chosen == corr.as_array()[0].as_int(-2)) {
                        auto_score += pts;
                    }
                } else if (qt == "multi" && ans_v.is_array() && corr.is_array()) {
                    std::vector<int64_t> a_vec, c_vec;
                    for (const auto& v : ans_v.as_array()) a_vec.push_back(v.as_int(-1));
                    for (const auto& v : corr.as_array()) c_vec.push_back(v.as_int(-2));
                    std::sort(a_vec.begin(), a_vec.end());
                    std::sort(c_vec.begin(), c_vec.end());
                    if (!c_vec.empty() && a_vec == c_vec) auto_score += pts;
                }
            }
        }
        double scaled_auto = (total_possible > 0.0) ? round2((auto_score / total_possible) * max_score) : 0.0;
        std::string final_status = has_essay ? "submitted" : "graded";
        int is_pub = has_essay ? 0 : 1;
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_exam_submissions (id, exam_id, username, started_at, submitted_at, answers_json, auto_score, manual_score, total_score, status, is_published) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, 0.0, ?, ?, ?) "
                "ON CONFLICT(exam_id, username) DO UPDATE SET "
                "submitted_at=excluded.submitted_at, answers_json=excluded.answers_json, "
                "auto_score=excluded.auto_score, total_score=excluded.total_score, status=excluded.status, is_published=excluded.is_published");
            st.bind_text(1, "esub-" + random_hex(5)); st.bind_text(2, exam_id); st.bind_text(3, uname);
            st.bind_int64(4, now); st.bind_int64(5, now); st.bind_text(6, answers.dump(false));
            sqlite3_bind_double(st.raw(), 7, scaled_auto); sqlite3_bind_double(st.raw(), 8, scaled_auto);
            st.bind_text(9, final_status); st.bind_int64(10, is_pub);
            st.step_done();
        }
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"autoScore", scaled_auto}, {"hasEssay", has_essay},
            {"status", final_status}, {"isPublished", is_pub != 0},
        }));
        return true;
    }

    if (path == "/api/lms/exams/grade") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string sub_id = trim(body.get_string("submissionId"));
        double manual_score = body.has("manualScore") ? body.get("manualScore").as_double(0.0) : 0.0;
        std::string feedback = trim(body.get_string("feedback"));
        bool is_pub = body.get_bool("isPublished", true);

        SqliteDb db = get_db();
        std::string exam_id, class_id, student_u;
        double auto_score = 0.0, max_score = 10.0, old_total = 0.0;
        {
            SqliteStmt st(db.raw(),
                "SELECT s.exam_id, e.class_id, s.username, s.auto_score, e.max_score, s.total_score "
                "FROM lms_exam_submissions s JOIN lms_exams e ON e.id=s.exam_id WHERE s.id=?");
            st.bind_text(1, sub_id);
            if (!st.step_row()) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không tìm thấy bài làm kiểm tra."}}), 404);
                return true;
            }
            exam_id = st.col_text(0); class_id = st.col_text(1); student_u = st.col_text(2);
            auto_score = sqlite3_column_double(st.raw(), 3);
            max_score = sqlite3_column_double(st.raw(), 4);
            old_total = sqlite3_column_double(st.raw(), 5);
        }
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền chấm bài kiểm tra lớp này."}}), 403);
            return true;
        }
        double total = std::clamp(round2(auto_score + std::max(0.0, manual_score)), 0.0, max_score);
        {
            SqliteStmt st(db.raw(),
                "UPDATE lms_exam_submissions SET manual_score=?, total_score=?, status='graded', feedback=?, is_published=?, graded_by=?, graded_at=? WHERE id=?");
            sqlite3_bind_double(st.raw(), 1, std::max(0.0, manual_score));
            sqlite3_bind_double(st.raw(), 2, total);
            st.bind_text(3, feedback); st.bind_int64(4, is_pub ? 1 : 0);
            st.bind_text(5, user.get_string("username")); st.bind_int64(6, now); st.bind_text(7, sub_id);
            st.step_done();
        }
        {
            SqliteStmt hist(db.raw(),
                "INSERT INTO lms_grade_history (target_type, target_id, class_id, student_username, old_score, new_score, reason, changed_by, changed_at) "
                "VALUES ('exam', ?, ?, ?, ?, ?, 'Chấm tự luận bài kiểm tra', ?, ?)");
            hist.bind_text(1, exam_id); hist.bind_text(2, class_id); hist.bind_text(3, student_u);
            sqlite3_bind_double(hist.raw(), 4, old_total); sqlite3_bind_double(hist.raw(), 5, total);
            hist.bind_text(6, user.get_string("username")); hist.bind_int64(7, now);
            hist.step_done();
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"totalScore", total}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Grade Weights Config (must sum to 100%) & Lecturer Override
    // -----------------------------------------------------------------------
    if (path == "/api/lms/grades/config") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền cấu hình trọng số lớp này."}}), 403);
            return true;
        }
        double wa = body.get("assignment").as_double(35.0);
        double wt = body.get("theory").as_double(40.0);
        double wp = body.get("progress").as_double(15.0);
        double we = body.get("participation").as_double(10.0);
        if (wa < 0 || wt < 0 || wp < 0 || we < 0 || std::abs((wa + wt + wp + we) - 100.0) > 0.01) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Tổng 4 trọng số phải bằng chính xác 100%."}}), 400);
            return true;
        }
        if (we > 25.0) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Trọng số điểm tham gia không được vượt quá 25% để tránh chi phối điểm học thuật."}}), 400);
            return true;
        }
        SqliteStmt st(db.raw(),
            "INSERT INTO lms_grade_configs (class_id, weight_assignment, weight_theory, weight_progress, weight_participation, updated_by, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(class_id) DO UPDATE SET "
            "weight_assignment=excluded.weight_assignment, weight_theory=excluded.weight_theory, "
            "weight_progress=excluded.weight_progress, weight_participation=excluded.weight_participation, "
            "updated_by=excluded.updated_by, updated_at=excluded.updated_at");
        st.bind_text(1, class_id);
        sqlite3_bind_double(st.raw(), 2, wa / 100.0);
        sqlite3_bind_double(st.raw(), 3, wt / 100.0);
        sqlite3_bind_double(st.raw(), 4, wp / 100.0);
        sqlite3_bind_double(st.raw(), 5, we / 100.0);
        st.bind_text(6, user.get_string("username")); st.bind_int64(7, now);
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/lms/grades/override") {
        JsonValue user;
        if (!require_roles(req, {"lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string student_u = ascii_lower(trim(body.get_string("studentUsername")));
        double score = std::clamp(body.get("finalScore").as_double(0.0), 0.0, 10.0);
        std::string note = trim(body.get_string("note", "Điều chỉnh điểm tổng kết"));
        SqliteDb db = get_db();
        if (!is_class_lecturer(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Không có quyền điều chỉnh điểm lớp này."}}), 403);
            return true;
        }
        JsonValue prev = compute_student_class_grade(db, class_id, student_u, true);
        {
            SqliteStmt st(db.raw(),
                "INSERT INTO lms_grade_overrides (class_id, student_username, override_score, note, updated_by, updated_at) "
                "VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(class_id, student_username) DO UPDATE SET "
                "override_score=excluded.override_score, note=excluded.note, updated_by=excluded.updated_by, updated_at=excluded.updated_at");
            st.bind_text(1, class_id); st.bind_text(2, student_u);
            sqlite3_bind_double(st.raw(), 3, round2(score)); st.bind_text(4, note);
            st.bind_text(5, user.get_string("username")); st.bind_int64(6, now);
            st.step_done();
        }
        {
            SqliteStmt hist(db.raw(),
                "INSERT INTO lms_grade_history (target_type, target_id, class_id, student_username, old_score, new_score, reason, changed_by, changed_at) "
                "VALUES ('final_override', ?, ?, ?, ?, ?, ?, ?, ?)");
            hist.bind_text(1, class_id); hist.bind_text(2, class_id); hist.bind_text(3, student_u);
            if (prev.get("finalScore").is_number()) sqlite3_bind_double(hist.raw(), 4, prev.get("finalScore").as_double());
            else hist.bind_null(4);
            sqlite3_bind_double(hist.raw(), 5, round2(score));
            hist.bind_text(6, note); hist.bind_text(7, user.get_string("username")); hist.bind_int64(8, now);
            hist.step_done();
        }
        out_res = make_json_response(JsonValue::object({{"ok", true}, {"finalScore", round2(score)}}));
        return true;
    }

    // -----------------------------------------------------------------------
    // Study Chatbot Sources & Ask (SSRF-safe external URLs + Class Materials + BNQ Chapters)
    // -----------------------------------------------------------------------
    if (path == "/api/chatbot/sources/add") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer"}, user, out_res)) return true;
        std::string class_id = trim(body.get_string("classId"));
        std::string title = trim(body.get_string("title"));
        std::string url = trim(body.get_string("url"));
        if (url.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập URL nguồn học liệu."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!class_id.empty() && !is_class_member(db, class_id, user.get_string("username"), user.get_string("role"))) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền thêm nguồn cho lớp này."}}), 403);
            return true;
        }
        std::string fetched_text, err;
        if (!fetch_external_url_text(url, fetched_text, err)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", err}}), 400);
            return true;
        }
        if (title.empty()) {
            ParsedUrl pu = parse_url(url);
            title = pu.hostname + (pu.path.empty() ? "" : pu.path);
        }
        std::string id = "src-" + random_hex(5);
        SqliteStmt st(db.raw(),
            "INSERT INTO lms_chatbot_sources (id, class_id, title, source_type, url, cached_text, fetched_at, is_enabled, created_by, created_at) "
            "VALUES (?, ?, ?, 'url', ?, ?, ?, 1, ?, ?)");
        st.bind_text(1, id); st.bind_text(2, class_id); st.bind_text(3, title);
        st.bind_text(4, url); st.bind_text(5, fetched_text); st.bind_int64(6, now);
        st.bind_text(7, user.get_string("username")); st.bind_int64(8, now);
        st.step_done();
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"id", id}, {"title", title}, {"cachedChars", static_cast<int64_t>(fetched_text.size())},
        }));
        return true;
    }

    if (path == "/api/chatbot/sources/delete") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer"}, user, out_res)) return true;
        std::string id = trim(body.get_string("id"));
        SqliteDb db = get_db();
        SqliteStmt st(db.raw(), "DELETE FROM lms_chatbot_sources WHERE id=? AND (created_by=? OR ? IN ('lecturer','admin'))");
        st.bind_text(1, id); st.bind_text(2, user.get_string("username")); st.bind_text(3, user.get_string("role"));
        st.step_done();
        out_res = make_json_response(JsonValue::object({{"ok", true}}));
        return true;
    }

    if (path == "/api/chatbot/ask" || path == "/api/chatbot/save") {
        JsonValue user;
        if (!require_roles(req, {"student", "lecturer"}, user, out_res)) return true;
        std::string uname = user.get_string("username");
        std::string role = user.get_string("role");
        std::string question = trim(body.get_string("question"));
        std::string class_id = trim(body.get_string("classId"));
        std::string adhoc_url = trim(body.get_string("sourceUrl"));

        if (question.empty()) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Vui lòng nhập câu hỏi học tập."}}), 400);
            return true;
        }
        SqliteDb db = get_db();
        if (!class_id.empty() && !is_class_member(db, class_id, uname, role)) {
            out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Bạn không có quyền truy vấn học liệu của lớp này."}}), 403);
            return true;
        }

        auto persist = [&](const std::string& question, const std::string& reply, const JsonValue& cited_sources) {
            db.exec("BEGIN IMMEDIATE");
            try {
                {
                    SqliteStmt st(db.raw(),
                        "INSERT INTO lms_chatbot_messages (username, class_id, role, content, sources_json, created_at) VALUES (?, ?, 'user', ?, '[]', ?)");
                    st.bind_text(1, uname); st.bind_text(2, class_id); st.bind_text(3, question); st.bind_int64(4, now);
                    st.step_done();
                }
                {
                    SqliteStmt st(db.raw(),
                        "INSERT INTO lms_chatbot_messages (username, class_id, role, content, sources_json, created_at) VALUES (?, ?, 'assistant', ?, ?, ?)");
                    st.bind_text(1, uname); st.bind_text(2, class_id); st.bind_text(3, reply);
                    st.bind_text(4, cited_sources.dump(false)); st.bind_int64(5, now + 1);
                    st.step_done();
                }
                db.exec("COMMIT");
            } catch (...) {
                db.exec("ROLLBACK");
                throw;
            }
        };
        if (path == "/api/chatbot/save") {
            const std::string reply = trim(body.get_string("reply"));
            if (reply.empty() || reply.size() > 100000 || question.size() > 16000) {
                out_res = make_json_response(JsonValue::object({{"ok", false}, {"error", "Nội dung trống hoặc quá dài."}}), 400);
                return true;
            }
            JsonValue sources = JsonValue::array();
            const auto& refs = body.get("sources");
            if (refs.is_array()) {
                for (const auto& ref : refs.as_array()) {
                    if (ref.is_object()) sources.push_back(JsonValue::object({{"label", ref.get_string("label")}}));
                }
            }
            persist(question, reply, sources);
            out_res = make_json_response(JsonValue::object({{"ok", true}}));
            return true;
        }

        struct CandidateDoc {
            int score;
            int priority; // 3 = class materials, 2 = external URL, 1 = built-in chapters
            std::string label;
            std::string url;
            std::string text;
        };
        std::vector<CandidateDoc> docs;
        auto q_tokens = tokenize_keywords(question);
        std::string url_fetch_error;

        // 0. Optional ad-hoc external URL provided in the prompt
        if (!adhoc_url.empty()) {
            std::string fetched;
            if (fetch_external_url_text(adhoc_url, fetched, url_fetch_error)) {
                int sc = std::max(5, score_passage_relevance(q_tokens, fetched));
                docs.push_back({sc + 10, 3, "Nguồn URL trực tiếp (" + adhoc_url + ")", adhoc_url, fetched});
            }
        }

        // 1. Authorized class materials: lectures, syllabi/materials, assignments (highest priority!)
        if (!class_id.empty()) {
            {
                SqliteStmt st(db.raw(), "SELECT title, description, content_md FROM lms_lectures WHERE class_id=? AND is_published=1 AND is_archived=0");
                st.bind_text(1, class_id);
                while (st.step_row()) {
                    std::string full = st.col_text(0) + "\n" + st.col_text(1) + "\n" + st.col_text(2);
                    int sc = score_passage_relevance(q_tokens, full);
                    if (sc > 0) docs.push_back({sc + 6, 3, "Bài giảng lớp: " + st.col_text(0), "", full});
                }
            }
            {
                SqliteStmt st(db.raw(), "SELECT title, description, content_md FROM lms_materials WHERE class_id=? AND is_published=1");
                st.bind_text(1, class_id);
                while (st.step_row()) {
                    std::string full = st.col_text(0) + "\n" + st.col_text(1) + "\n" + st.col_text(2);
                    int sc = score_passage_relevance(q_tokens, full);
                    if (sc > 0) docs.push_back({sc + 6, 3, "Đề cương ôn tập: " + st.col_text(0), "", full});
                }
            }
            {
                SqliteStmt st(db.raw(), "SELECT title, description FROM lms_assignments WHERE class_id=? AND is_published=1");
                st.bind_text(1, class_id);
                while (st.step_row()) {
                    std::string full = st.col_text(0) + "\n" + st.col_text(1);
                    int sc = score_passage_relevance(q_tokens, full);
                    if (sc > 0) docs.push_back({sc + 4, 3, "Bài tập lớp: " + st.col_text(0), "", full});
                }
            }
        }

        // 2. Saved authorized external URL sources
        {
            SqliteStmt st(db.raw(),
                "SELECT id, title, url, cached_text, fetched_at FROM lms_chatbot_sources "
                "WHERE (class_id=? OR class_id='') AND is_enabled=1");
            st.bind_text(1, class_id);
            while (st.step_row()) {
                std::string sid = st.col_text(0);
                std::string stitle = st.col_text(1);
                std::string surl = st.col_text(2);
                std::string ctext = st.col_text(3);
                int64_t fetched_at = st.col_int64(4);
                // Refresh cache if empty or older than 24h
                if ((ctext.empty() || now - fetched_at > 86400) && !surl.empty()) {
                    std::string fresh, ferr;
                    if (fetch_external_url_text(surl, fresh, ferr)) {
                        ctext = fresh;
                        SqliteStmt upd(db.raw(), "UPDATE lms_chatbot_sources SET cached_text=?, fetched_at=? WHERE id=?");
                        upd.bind_text(1, ctext); upd.bind_int64(2, now); upd.bind_text(3, sid);
                        upd.step_done();
                    }
                }
                int sc = score_passage_relevance(q_tokens, stitle + "\n" + ctext);
                if (sc > 0) docs.push_back({sc + 3, 2, "Nguồn web: " + stitle, surl, ctext});
            }
        }

        // 3. Built-in BNQ CSDL Chapters (bnq_data.hpp)
        const auto& chapters = get_chapters();
        if (chapters.is_array()) {
            for (const auto& ch : chapters.as_array()) {
                std::string title = ch.get_string("title");
                std::string summary = ch.get_string("summary");
                std::string full = title + "\n" + summary;
                const auto& secs = ch.get("sections");
                if (secs.is_array()) {
                    for (const auto& s : secs.as_array()) {
                        full += "\n" + s.get_string("title") + ": " + s.get_string("content");
                    }
                }
                int sc = score_passage_relevance(q_tokens, full);
                if (sc > 0) docs.push_back({sc, 1, "Giáo trình BNQ: " + title, "", full});
            }
        }

        std::sort(docs.begin(), docs.end(), [](const CandidateDoc& a, const CandidateDoc& b) {
            if (a.score != b.score) return a.score > b.score;
            return a.priority > b.priority;
        });

        JsonValue cited_sources = JsonValue::array();
        std::string reply;
        if (docs.empty()) {
            if (!url_fetch_error.empty()) {
                reply = "⚠️ Không thể truy xuất dữ liệu từ URL đã cung cấp: " + url_fetch_error +
                        "\nHệ thống cũng không tìm thấy tài liệu phù hợp trong học liệu lớp học của bạn để trả lời chính xác câu hỏi này.";
            } else {
                reply = "ℹ️ Không tìm thấy thông tin khớp trong học liệu lớp học, giáo trình BNQ hoặc các nguồn URL được cấp phép. "
                        "Bạn hãy thử đặt câu hỏi cụ thể hơn hoặc gắn thêm URL tài liệu tham khảo hợp lệ để mình tra cứu chính xác (hệ thống không tự bịa câu trả lời).";
            }
        } else {
            std::string context_block;
            size_t take = std::min<size_t>(3, docs.size());
            for (size_t i = 0; i < take; ++i) {
                std::string snip = extract_best_snippet(q_tokens, docs[i].text, 550);
                context_block += "[" + std::to_string(i + 1) + "] " + docs[i].label + "\n" + snip + "\n\n";
                cited_sources.push_back(JsonValue::object({
                    {"label", docs[i].label}, {"url", docs[i].url},
                }));
            }
            if (!url_fetch_error.empty()) {
                reply += "⚠️ Lưu ý về URL đính kèm: " + url_fetch_error + "\n\n";
            }
            auto gemini_ans = call_gemini_grounded(question, context_block);
            if (gemini_ans.has_value()) {
                reply += *gemini_ans;
            } else {
                reply += "AI chưa khả dụng. Dưới đây là trích đoạn học liệu liên quan.\n\n";
                for (size_t i = 0; i < take; ++i) {
                    reply += "• **" + docs[i].label + "**:\n" + extract_best_snippet(q_tokens, docs[i].text, 420) + "\n\n";
                }
            }
        }

        if (body.get_bool("preview", false)) {
            out_res = make_json_response(JsonValue::object({
                {"ok", true}, {"reply", reply}, {"sources", cited_sources}, {"urlError", url_fetch_error}
            }));
            return true;
        }

        persist(question, reply, cited_sources);
        out_res = make_json_response(JsonValue::object({
            {"ok", true}, {"reply", reply}, {"sources", cited_sources},
            {"urlError", url_fetch_error},
        }));
        return true;
    }

    return false;
}

} // namespace bnq_lms
