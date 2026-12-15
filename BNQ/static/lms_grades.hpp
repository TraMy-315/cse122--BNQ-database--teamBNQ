#pragma once
// LMS Automated 10-Point Grading & Assessment Engine
// Strictly enforces server-side rules:
// - Never treats unsubmitted assignments as graded 0
// - Never counts late-excluded assignments in average
// - Never counts duplicate assignments
// - Uses only confirmed/published grades
// - Participation is an auxiliary indicator, never equating login count with academic ability
// - Returns eligible=false ("Chưa đủ điều kiện tính điểm") when insufficient graded academic data

#include <cmath>

namespace bnq_lms {

inline double round2(double v) {
    return std::round(v * 100.0) / 100.0;
}

struct GradeWeights {
    double assignment = 0.35;
    double theory = 0.40;
    double progress = 0.15;
    double participation = 0.10;
};

inline GradeWeights get_class_grade_weights(SqliteDb& db, const std::string& class_id) {
    GradeWeights w;
    SqliteStmt st(db.raw(),
        "SELECT weight_assignment, weight_theory, weight_progress, weight_participation "
        "FROM lms_grade_configs WHERE class_id=?");
    st.bind_text(1, class_id);
    if (st.step_row()) {
        w.assignment = sqlite3_column_double(st.raw(), 0);
        w.theory = sqlite3_column_double(st.raw(), 1);
        w.progress = sqlite3_column_double(st.raw(), 2);
        w.participation = sqlite3_column_double(st.raw(), 3);
    }
    double sum = w.assignment + w.theory + w.progress + w.participation;
    if (std::abs(sum - 1.0) > 0.01 || sum <= 0.0) {
        w = GradeWeights{};
    }
    return w;
}

inline JsonValue compute_student_class_grade(SqliteDb& db, const std::string& class_id,
                                             const std::string& username, bool include_unpublished_for_lecturer = false) {
    GradeWeights w = get_class_grade_weights(db, class_id);

    // 1. Assignment stats & score (10-point scale)
    int total_assigned = 0;
    int submitted_count = 0;
    int unsubmitted_count = 0;
    int on_time_count = 0;
    int late_count = 0;
    int graded_count = 0;
    int excluded_late_count = 0;
    double asg_sum_10 = 0.0;
    int asg_avg_denom = 0;
    JsonValue asg_items = JsonValue::array();

    {
        SqliteStmt st(db.raw(),
            "SELECT a.id, a.title, a.due_at, a.max_score, a.late_policy, a.late_penalty_percent, "
            "s.id, s.submitted_at, s.is_late, s.late_excluded, s.status, s.raw_score, s.final_score, s.is_published, s.feedback "
            "FROM lms_assignments a "
            "LEFT JOIN lms_assignment_submissions s ON s.assignment_id = a.id AND s.username = ? "
            "WHERE a.class_id = ? AND a.is_published = 1 "
            "ORDER BY a.created_at ASC");
        st.bind_text(1, username);
        st.bind_text(2, class_id);
        while (st.step_row()) {
            ++total_assigned;
            std::string asg_id = st.col_text(0);
            std::string title = st.col_text(1);
            int64_t due_at = st.col_int64(2);
            double max_score = sqlite3_column_double(st.raw(), 3);
            if (max_score <= 0.0) max_score = 10.0;
            std::string late_policy = st.col_text(4);
            bool has_sub = !st.col_is_null(6);

            JsonValue item = JsonValue::object({
                {"assignmentId", asg_id},
                {"title", title},
                {"dueAt", due_at},
                {"maxScore", max_score},
                {"latePolicy", late_policy},
                {"submitted", has_sub},
            });

            if (!has_sub) {
                ++unsubmitted_count;
                item.set("status", "not_submitted");
                item.set("score10", nullptr);
            } else {
                ++submitted_count;
                bool is_late = st.col_int64(8) != 0;
                bool late_excluded = st.col_int64(9) != 0;
                std::string status = st.col_text(10);
                bool has_final = !st.col_is_null(12);
                double fscore = has_final ? sqlite3_column_double(st.raw(), 12) : 0.0;
                bool is_pub = st.col_int64(13) != 0;

                if (is_late) ++late_count; else ++on_time_count;
                if (late_excluded) ++excluded_late_count;

                item.set("submittedAt", st.col_int64(7));
                item.set("isLate", is_late);
                item.set("lateExcluded", late_excluded);
                item.set("status", status);
                item.set("isPublished", is_pub);
                item.set("feedback", st.col_text(14));

                bool usable = has_final && (status == "graded") && (is_pub || include_unpublished_for_lecturer);
                if (usable) {
                    ++graded_count;
                    double norm10 = std::clamp((fscore / max_score) * 10.0, 0.0, 10.0);
                    item.set("rawScore", st.col_is_null(11) ? JsonValue(nullptr) : JsonValue(round2(sqlite3_column_double(st.raw(), 11))));
                    item.set("finalScore", round2(fscore));
                    item.set("score10", round2(norm10));
                    if (!late_excluded) {
                        asg_sum_10 += norm10;
                        ++asg_avg_denom;
                    }
                } else {
                    item.set("score10", nullptr);
                }
            }
            asg_items.push_back(std::move(item));
        }
    }

    bool has_asg_score = (asg_avg_denom > 0);
    double asg_score_10 = has_asg_score ? round2(asg_sum_10 / asg_avg_denom) : 0.0;

    // 2. Theory score from published graded exams (10-point scale)
    double theory_sum_10 = 0.0;
    int theory_count = 0;
    int exam_completed = 0;
    JsonValue exam_items = JsonValue::array();
    {
        SqliteStmt st(db.raw(),
            "SELECT e.id, e.title, e.max_score, s.status, s.auto_score, s.manual_score, s.total_score, s.is_published, s.submitted_at "
            "FROM lms_exams e "
            "LEFT JOIN lms_exam_submissions s ON s.exam_id = e.id AND s.username = ? "
            "WHERE e.class_id = ? AND e.is_published = 1 "
            "ORDER BY e.created_at ASC");
        st.bind_text(1, username);
        st.bind_text(2, class_id);
        while (st.step_row()) {
            double max_s = sqlite3_column_double(st.raw(), 2);
            if (max_s <= 0.0) max_s = 10.0;
            bool has_sub = !st.col_is_null(3);
            JsonValue ei = JsonValue::object({
                {"examId", st.col_text(0)},
                {"title", st.col_text(1)},
                {"maxScore", max_s},
                {"attempted", has_sub},
            });
            if (has_sub) {
                std::string stt = st.col_text(3);
                bool pub = st.col_int64(7) != 0;
                double tot = sqlite3_column_double(st.raw(), 6);
                ei.set("status", stt);
                ei.set("isPublished", pub);
                if (stt == "submitted" || stt == "graded") ++exam_completed;
                if (stt == "graded" && (pub || include_unpublished_for_lecturer)) {
                    double norm10 = std::clamp((tot / max_s) * 10.0, 0.0, 10.0);
                    theory_sum_10 += norm10;
                    ++theory_count;
                    ei.set("score10", round2(norm10));
                } else {
                    ei.set("score10", nullptr);
                }
            }
            exam_items.push_back(std::move(ei));
        }
    }
    bool has_theory_score = (theory_count > 0);
    double theory_score_10 = has_theory_score ? round2(theory_sum_10 / theory_count) : 0.0;

    // 3. Roadmap Progress score (10-point scale from actual completed items)
    double progress_pct = 0.0;
    int roadmap_total_items = 0;
    int roadmap_done_items = 0;
    {
        SqliteStmt st(db.raw(),
            "SELECT r.id, r.chapters_json, p.completed_items_json "
            "FROM lms_roadmaps r "
            "LEFT JOIN lms_roadmap_progress p ON p.roadmap_id = r.id AND p.username = ? "
            "WHERE r.class_id = ? AND r.is_published = 1");
        st.bind_text(1, username);
        st.bind_text(2, class_id);
        while (st.step_row()) {
            JsonValue chs;
            if (JsonValue::try_parse(st.col_text(1), chs) && chs.is_array()) {
                for (const auto& ch : chs.as_array()) {
                    const auto& items = ch.get("items");
                    if (items.is_array()) roadmap_total_items += static_cast<int>(items.as_array().size());
                }
            }
            if (!st.col_is_null(2)) {
                JsonValue done;
                if (JsonValue::try_parse(st.col_text(2), done) && done.is_array()) {
                    roadmap_done_items += static_cast<int>(done.as_array().size());
                }
            }
        }
    }
    if (roadmap_total_items > 0) {
        progress_pct = std::clamp((static_cast<double>(roadmap_done_items) / roadmap_total_items) * 100.0, 0.0, 100.0);
    }
    double progress_score_10 = round2(progress_pct / 10.0);

    // 4. Participation score (10-point auxiliary metric: based on actual submissions, completed exams, and active study minutes)
    int64_t active_seconds_30d = 0;
    {
        SqliteStmt st(db.raw(),
            "SELECT COALESCE(SUM(active_seconds), 0) FROM lms_activity_sessions "
            "WHERE username=? AND last_ping_at >= ?");
        st.bind_text(1, username);
        st.bind_int64(2, now_epoch_sec() - 30 * 86400);
        if (st.step_row()) active_seconds_30d = st.col_int64(0);
    }
    double sub_ratio = total_assigned > 0 ? (static_cast<double>(submitted_count) / total_assigned) : 0.0;
    double study_factor = std::clamp(static_cast<double>(active_seconds_30d) / 3600.0, 0.0, 1.0); // up to 60 active mins
    double exam_factor = exam_completed > 0 ? 1.0 : 0.0;
    double participation_score_10 = round2(std::clamp((sub_ratio * 5.0) + (exam_factor * 3.0) + (study_factor * 2.0), 0.0, 10.0));

    // Eligibility check: must have at least one confirmed academic grade (assignment or exam)
    bool eligible = (has_asg_score || has_theory_score);
    double computed_final = 0.0;
    if (eligible) {
        double eff_asg = has_asg_score ? asg_score_10 : theory_score_10;
        double eff_theory = has_theory_score ? theory_score_10 : asg_score_10;
        computed_final = round2(
            eff_asg * w.assignment +
            eff_theory * w.theory +
            progress_score_10 * w.progress +
            participation_score_10 * w.participation
        );
    }

    // Check lecturer override
    bool has_override = false;
    double override_score = 0.0;
    std::string override_note;
    {
        SqliteStmt st(db.raw(),
            "SELECT override_score, note FROM lms_grade_overrides WHERE class_id=? AND student_username=?");
        st.bind_text(1, class_id);
        st.bind_text(2, username);
        if (st.step_row()) {
            has_override = true;
            override_score = round2(sqlite3_column_double(st.raw(), 0));
            override_note = st.col_text(1);
        }
    }

    JsonValue out = JsonValue::object({
        {"classId", class_id},
        {"username", username},
        {"eligible", eligible || has_override},
        {"statusLabel", (eligible || has_override) ? "Đủ điều kiện tính điểm" : "Chưa đủ điều kiện tính điểm"},
        {"weights", JsonValue::object({
            {"assignment", round2(w.assignment * 100.0)},
            {"theory", round2(w.theory * 100.0)},
            {"progress", round2(w.progress * 100.0)},
            {"participation", round2(w.participation * 100.0)},
        })},
        {"formulaText", "Điểm tổng kết = (Điểm bài tập × " + std::to_string(static_cast<int>(std::round(w.assignment * 100))) +
                        "%) + (Điểm lý thuyết × " + std::to_string(static_cast<int>(std::round(w.theory * 100))) +
                        "%) + (Điểm tiến độ × " + std::to_string(static_cast<int>(std::round(w.progress * 100))) +
                        "%) + (Điểm tham gia × " + std::to_string(static_cast<int>(std::round(w.participation * 100))) + "%)"},
        {"components", JsonValue::object({
            {"assignmentScore", has_asg_score ? JsonValue(asg_score_10) : JsonValue(nullptr)},
            {"theoryScore", has_theory_score ? JsonValue(theory_score_10) : JsonValue(nullptr)},
            {"progressScore", progress_score_10},
            {"progressPercent", round2(progress_pct)},
            {"roadmapDoneItems", roadmap_done_items},
            {"roadmapTotalItems", roadmap_total_items},
            {"participationScore", participation_score_10},
            {"activeMinutes30d", static_cast<int64_t>(active_seconds_30d / 60)},
        })},
        {"assignmentStats", JsonValue::object({
            {"totalAssigned", total_assigned},
            {"submittedCount", submitted_count},
            {"unsubmittedCount", unsubmitted_count},
            {"onTimeCount", on_time_count},
            {"lateCount", late_count},
            {"gradedCount", graded_count},
            {"excludedLateCount", excluded_late_count},
        })},
        {"assignments", asg_items},
        {"exams", exam_items},
        {"computedFinalScore", eligible ? JsonValue(computed_final) : JsonValue(nullptr)},
        {"hasOverride", has_override},
        {"overrideScore", has_override ? JsonValue(override_score) : JsonValue(nullptr)},
        {"overrideNote", override_note},
        {"finalScore", has_override ? JsonValue(override_score) : (eligible ? JsonValue(computed_final) : JsonValue(nullptr))},
    });
    return out;
}

} // namespace bnq_lms
