#pragma once
// LMS Extended Schema, Safe Migrations & Initial Seed Data
// Included by server.cpp after SqliteDb / SqliteStmt / init_app_db helpers.

namespace bnq_lms {

inline bool table_has_column(SqliteDb& db, const std::string& table, const std::string& col) {
    SqliteStmt st(db.raw(), "PRAGMA table_info(" + table + ")");
    while (st.step_row()) {
        if (st.col_text(1) == col) return true;
    }
    return false;
}

inline void ensure_column(SqliteDb& db, const std::string& table, const std::string& col, const std::string& def_sql) {
    if (!table_has_column(db, table, col)) {
        db.exec("ALTER TABLE " + table + " ADD COLUMN " + col + " " + def_sql);
    }
}

inline void init_lms_schema(SqliteDb& db) {
    db.exec("PRAGMA foreign_keys = ON;");

    // Safe migrations on existing users & classes tables (non-destructive)
    ensure_column(db, "users", "status", "TEXT NOT NULL DEFAULT 'active'");
    ensure_column(db, "users", "last_login_at", "INTEGER NOT NULL DEFAULT 0");
    ensure_column(db, "users", "last_active_at", "INTEGER NOT NULL DEFAULT 0");

    db.exec(R"SQL(
        CREATE TABLE IF NOT EXISTS lms_classes (
            id TEXT PRIMARY KEY,
            code TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT 'Cơ sở dữ liệu',
            description TEXT DEFAULT '',
            semester TEXT DEFAULT 'HK1 2026-2027',
            lecturer_username TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'active',
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_classes_lecturer ON lms_classes(lecturer_username);

        CREATE TABLE IF NOT EXISTS lms_class_members (
            class_id TEXT NOT NULL,
            username TEXT NOT NULL,
            member_role TEXT NOT NULL DEFAULT 'student',
            joined_at INTEGER NOT NULL,
            PRIMARY KEY (class_id, username),
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_class_members_user ON lms_class_members(username);

        CREATE TABLE IF NOT EXISTS lms_lectures (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT 'Cơ sở dữ liệu',
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            content_md TEXT DEFAULT '',
            file_name TEXT DEFAULT '',
            file_type TEXT DEFAULT '',
            file_data BLOB,
            is_published INTEGER NOT NULL DEFAULT 1,
            is_archived INTEGER NOT NULL DEFAULT 0,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_lectures_class ON lms_lectures(class_id);

        CREATE TABLE IF NOT EXISTS lms_roadmaps (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            chapters_json TEXT NOT NULL DEFAULT '[]',
            is_published INTEGER NOT NULL DEFAULT 1,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_roadmaps_class ON lms_roadmaps(class_id);

        CREATE TABLE IF NOT EXISTS lms_roadmap_progress (
            roadmap_id TEXT NOT NULL,
            username TEXT NOT NULL,
            completed_items_json TEXT NOT NULL DEFAULT '[]',
            progress_percent REAL NOT NULL DEFAULT 0.0,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY (roadmap_id, username),
            FOREIGN KEY (roadmap_id) REFERENCES lms_roadmaps(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS lms_materials (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL,
            subject TEXT NOT NULL DEFAULT 'Cơ sở dữ liệu',
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            content_md TEXT DEFAULT '',
            file_name TEXT DEFAULT '',
            file_type TEXT DEFAULT '',
            file_data BLOB,
            is_published INTEGER NOT NULL DEFAULT 1,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_materials_class ON lms_materials(class_id);

        CREATE TABLE IF NOT EXISTS lms_assignments (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            attachment_name TEXT DEFAULT '',
            attachment_data BLOB,
            start_at INTEGER NOT NULL DEFAULT 0,
            due_at INTEGER NOT NULL DEFAULT 0,
            max_score REAL NOT NULL DEFAULT 10.0,
            rubric_json TEXT NOT NULL DEFAULT '[]',
            late_policy TEXT NOT NULL DEFAULT 'deduct',
            late_penalty_percent REAL NOT NULL DEFAULT 20.0,
            is_published INTEGER NOT NULL DEFAULT 1,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_assignments_class ON lms_assignments(class_id);

        CREATE TABLE IF NOT EXISTS lms_assignment_submissions (
            id TEXT PRIMARY KEY,
            assignment_id TEXT NOT NULL,
            username TEXT NOT NULL,
            answer_text TEXT DEFAULT '',
            answer_url TEXT DEFAULT '',
            file_name TEXT DEFAULT '',
            file_data BLOB,
            submitted_at INTEGER NOT NULL,
            is_late INTEGER NOT NULL DEFAULT 0,
            late_excluded INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'submitted',
            raw_score REAL,
            final_score REAL,
            feedback TEXT DEFAULT '',
            error_notes TEXT DEFAULT '',
            allow_resubmit INTEGER NOT NULL DEFAULT 0,
            is_published INTEGER NOT NULL DEFAULT 0,
            graded_by TEXT DEFAULT '',
            graded_at INTEGER NOT NULL DEFAULT 0,
            UNIQUE(assignment_id, username),
            FOREIGN KEY (assignment_id) REFERENCES lms_assignments(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_asg_sub_asg ON lms_assignment_submissions(assignment_id);
        CREATE INDEX IF NOT EXISTS idx_lms_asg_sub_user ON lms_assignment_submissions(username);

        CREATE TABLE IF NOT EXISTS lms_exams (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT DEFAULT '',
            duration_minutes INTEGER NOT NULL DEFAULT 30,
            open_at INTEGER NOT NULL DEFAULT 0,
            close_at INTEGER NOT NULL DEFAULT 0,
            max_score REAL NOT NULL DEFAULT 10.0,
            is_published INTEGER NOT NULL DEFAULT 1,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_exams_class ON lms_exams(class_id);

        CREATE TABLE IF NOT EXISTS lms_exam_questions (
            id TEXT PRIMARY KEY,
            exam_id TEXT NOT NULL,
            order_idx INTEGER NOT NULL DEFAULT 0,
            q_type TEXT NOT NULL DEFAULT 'single',
            prompt TEXT NOT NULL,
            options_json TEXT NOT NULL DEFAULT '[]',
            correct_json TEXT NOT NULL DEFAULT '[]',
            points REAL NOT NULL DEFAULT 1.0,
            FOREIGN KEY (exam_id) REFERENCES lms_exams(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_exam_q_exam ON lms_exam_questions(exam_id);

        CREATE TABLE IF NOT EXISTS lms_exam_submissions (
            id TEXT PRIMARY KEY,
            exam_id TEXT NOT NULL,
            username TEXT NOT NULL,
            session_token_id TEXT DEFAULT '',
            started_at INTEGER NOT NULL,
            submitted_at INTEGER NOT NULL DEFAULT 0,
            answers_json TEXT NOT NULL DEFAULT '{}',
            auto_score REAL NOT NULL DEFAULT 0.0,
            manual_score REAL NOT NULL DEFAULT 0.0,
            total_score REAL NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'in_progress',
            feedback TEXT DEFAULT '',
            is_published INTEGER NOT NULL DEFAULT 0,
            graded_by TEXT DEFAULT '',
            graded_at INTEGER NOT NULL DEFAULT 0,
            UNIQUE(exam_id, username),
            FOREIGN KEY (exam_id) REFERENCES lms_exams(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_exam_sub_exam ON lms_exam_submissions(exam_id);

        CREATE TABLE IF NOT EXISTS lms_exam_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            exam_id TEXT NOT NULL,
            submission_id TEXT DEFAULT '',
            username TEXT NOT NULL,
            event_type TEXT NOT NULL,
            detail TEXT DEFAULT '',
            ip_address TEXT DEFAULT '',
            created_at INTEGER NOT NULL,
            FOREIGN KEY (exam_id) REFERENCES lms_exams(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_exam_events_exam ON lms_exam_events(exam_id, username);

        CREATE TABLE IF NOT EXISTS lms_grade_configs (
            class_id TEXT PRIMARY KEY,
            weight_assignment REAL NOT NULL DEFAULT 0.35,
            weight_theory REAL NOT NULL DEFAULT 0.40,
            weight_progress REAL NOT NULL DEFAULT 0.15,
            weight_participation REAL NOT NULL DEFAULT 0.10,
            updated_by TEXT DEFAULT '',
            updated_at INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS lms_grade_overrides (
            class_id TEXT NOT NULL,
            student_username TEXT NOT NULL,
            override_score REAL NOT NULL,
            note TEXT DEFAULT '',
            updated_by TEXT NOT NULL,
            updated_at INTEGER NOT NULL,
            PRIMARY KEY (class_id, student_username),
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS lms_grade_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            target_type TEXT NOT NULL,
            target_id TEXT NOT NULL,
            class_id TEXT NOT NULL DEFAULT '',
            student_username TEXT NOT NULL,
            old_score REAL,
            new_score REAL,
            reason TEXT DEFAULT '',
            changed_by TEXT NOT NULL,
            changed_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_grade_hist_class ON lms_grade_history(class_id, student_username);

        CREATE TABLE IF NOT EXISTS lms_login_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            ip_address TEXT NOT NULL DEFAULT '',
            user_agent TEXT DEFAULT '',
            event_type TEXT NOT NULL DEFAULT 'login',
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_login_logs_time ON lms_login_logs(created_at);
        CREATE INDEX IF NOT EXISTS idx_lms_login_logs_ip ON lms_login_logs(ip_address, created_at);

        CREATE TABLE IF NOT EXISTS lms_activity_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            date_key TEXT NOT NULL,
            ip_address TEXT DEFAULT '',
            session_started_at INTEGER NOT NULL,
            last_ping_at INTEGER NOT NULL,
            active_seconds INTEGER NOT NULL DEFAULT 0,
            page_views INTEGER NOT NULL DEFAULT 1,
            UNIQUE(username, date_key)
        );
        CREATE INDEX IF NOT EXISTS idx_lms_act_sess_date ON lms_activity_sessions(date_key);

        CREATE TABLE IF NOT EXISTS lms_activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            action TEXT NOT NULL,
            target_type TEXT DEFAULT '',
            target_id TEXT DEFAULT '',
            detail TEXT DEFAULT '',
            ip_address TEXT DEFAULT '',
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_act_logs_time ON lms_activity_logs(created_at);

        CREATE TABLE IF NOT EXISTS lms_security_alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            alert_type TEXT NOT NULL,
            severity TEXT NOT NULL DEFAULT 'medium',
            ip_address TEXT DEFAULT '',
            usernames_json TEXT NOT NULL DEFAULT '[]',
            summary TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'open',
            reviewed_by TEXT DEFAULT '',
            reviewed_at INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_sec_alerts_status ON lms_security_alerts(status, created_at);

        CREATE TABLE IF NOT EXISTS lms_notifications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            title TEXT NOT NULL,
            message TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'system',
            is_read INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_notif_user ON lms_notifications(username, is_read);

        CREATE TABLE IF NOT EXISTS lms_chatbot_sources (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL DEFAULT '',
            title TEXT NOT NULL,
            source_type TEXT NOT NULL DEFAULT 'url',
            url TEXT DEFAULT '',
            cached_text TEXT DEFAULT '',
            fetched_at INTEGER NOT NULL DEFAULT 0,
            is_enabled INTEGER NOT NULL DEFAULT 1,
            created_by TEXT NOT NULL,
            created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS lms_chatbot_messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            class_id TEXT NOT NULL DEFAULT '',
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            sources_json TEXT NOT NULL DEFAULT '[]',
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_chat_msg_user ON lms_chatbot_messages(username, created_at);

        CREATE TABLE IF NOT EXISTS lms_class_join_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            class_id TEXT NOT NULL,
            username TEXT NOT NULL,
            message TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending',
            reviewed_by TEXT DEFAULT '',
            reviewed_at INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL,
            FOREIGN KEY (class_id) REFERENCES lms_classes(id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS idx_lms_join_req_class ON lms_class_join_requests(class_id, status);
        CREATE INDEX IF NOT EXISTS idx_lms_join_req_user ON lms_class_join_requests(username, class_id);

        CREATE TABLE IF NOT EXISTS lms_admin_access_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL,
            reason TEXT DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending',
            reviewed_by TEXT DEFAULT '',
            reviewed_at INTEGER NOT NULL DEFAULT 0,
            created_at INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_lms_admin_req_user ON lms_admin_access_requests(username, status);
    )SQL");

    ensure_column(db, "lms_classes", "allow_join_requests", "INTEGER NOT NULL DEFAULT 1");
    // Do NOT auto-create sample classes or enroll students without explicit lecturer/student action!
}

} // namespace bnq_lms
