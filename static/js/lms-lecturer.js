/* BNQ LMS Lecturer Workspace (/lecturer)
   Multi-Class Management, Lectures, Roadmaps, Syllabi, Timed Assignments & Grading,
   Exams with Anti-Cheat Review, and Automated 10-Point Gradebook */

(function (LMS) {
  const st = {
    tab: "classes",
    classes: [],
    activeClassId: "",
    classDetail: null,
    lectures: [],
    roadmaps: [],
    materials: [],
    assignments: [],
    exams: [],
    gradeSummary: null,
    gradingAssignmentId: "",
    gradingSubmissions: null,
    gradingFilter: "all",
    reviewingExamId: "",
    examSubmissions: [],
    platformStudents: [],
    studentSearch: "",
    selectedForNewClass: new Set(),
    showCreateForm: false,
    joinRequests: [],
  };

  async function loadClasses() {
    const res = await LMS.api("/api/lms/classes");
    if (res.ok) {
      st.classes = res.classes || [];
      if (!st.activeClassId || !st.classes.some((c) => c.id === st.activeClassId)) {
        st.activeClassId = st.classes[0]?.id || "";
      }
    }
  }

  async function loadActiveTab() {
    await loadClasses();
    const [stuDirRes, reqRes] = await Promise.all([
      LMS.api("/api/lms/students"),
      LMS.api("/api/lms/classes/join-requests"),
    ]);
    if (stuDirRes.ok) st.platformStudents = stuDirRes.students || [];
    if (reqRes.ok) st.joinRequests = reqRes.requests || [];
    if (!st.activeClassId) return;
    const cid = encodeURIComponent(st.activeClassId);
    if (st.tab === "classes") {
      const r = await LMS.api(`/api/lms/classes/detail?classId=${cid}`);
      if (r.ok) st.classDetail = r;
    } else if (st.tab === "lectures") {
      const r = await LMS.api(`/api/lms/lectures?classId=${cid}`);
      if (r.ok) st.lectures = r.lectures || [];
    } else if (st.tab === "roadmaps") {
      const r = await LMS.api(`/api/lms/roadmaps?classId=${cid}`);
      if (r.ok) st.roadmaps = r.roadmaps || [];
    } else if (st.tab === "materials") {
      const r = await LMS.api(`/api/lms/materials?classId=${cid}`);
      if (r.ok) st.materials = r.materials || [];
    } else if (st.tab === "assignments") {
      const r = await LMS.api(`/api/lms/assignments?classId=${cid}`);
      if (r.ok) st.assignments = r.assignments || [];
      if (st.gradingAssignmentId) {
        const sr = await LMS.api(`/api/lms/assignments/submissions?assignmentId=${encodeURIComponent(st.gradingAssignmentId)}&filter=${st.gradingFilter}`);
        if (sr.ok) st.gradingSubmissions = sr;
      }
    } else if (st.tab === "exams") {
      const r = await LMS.api(`/api/lms/exams?classId=${cid}`);
      if (r.ok) st.exams = r.exams || [];
      if (st.reviewingExamId) {
        const sr = await LMS.api(`/api/lms/exams/submissions?examId=${encodeURIComponent(st.reviewingExamId)}`);
        if (sr.ok) st.examSubmissions = sr.submissions || [];
      }
    } else if (st.tab === "grades") {
      const r = await LMS.api(`/api/lms/grades/summary?classId=${cid}`);
      if (r.ok) st.gradeSummary = r;
    }
  }

  function renderClassSelector() {
    const opts = st.classes.map((c) =>
      `<option value="${escHtml(c.id)}" ${c.id === st.activeClassId ? "selected" : ""}>[${escHtml(c.code)}] ${escHtml(c.name)} (${c.studentCount} SV${c.status === "archived" ? " · Lưu trữ" : ""})</option>`
    ).join("");
    const q = (st.studentSearch || "").toLowerCase();
    const filteredStu = (st.platformStudents || []).filter((u) =>
      !q || (`${u.fullName} ${u.username} ${u.email}`).toLowerCase().includes(q)
    );
    const selectedList = (st.platformStudents || []).filter((u) => st.selectedForNewClass.has(u.username));
    const pendingCount = (st.joinRequests || []).filter((r) => r.status === "pending").length;

    return `
      <div class="lms-card">
        <div class="lms-toolbar" style="margin-bottom:0;">
          <strong><i class="bi bi-easel2-fill me-1"></i> Lớp học đang quản lý:</strong>
          <select id="lecClassSel" style="min-width:260px;">${opts || '<option value="">Chưa có lớp học — Hãy tạo lớp mới</option>'}</select>
          <button class="btn-solid-brown btn-sm" id="lecNewClassToggle"><i class="bi bi-plus-circle me-1"></i> Tạo lớp mới</button>
          <button class="btn-outline-brown btn-sm" id="lecCopyRegLinkBtn"><i class="bi bi-link-45deg me-1"></i> Copy link đăng ký SV</button>
          ${pendingCount > 0 ? `<span class="lms-badge amber"><i class="bi bi-inbox-fill me-1"></i> ${pendingCount} yêu cầu xin vào lớp</span>` : ""}
          ${st.activeClassId ? `<button class="btn-outline-brown btn-sm" id="lecArchiveClassBtn"><i class="bi bi-archive me-1"></i> Lưu trữ / Khôi phục</button>` : ""}
        </div>
        <form id="lecCreateClassForm" class="lms-form-grid ${st.showCreateForm ? "" : "hidden"}" style="margin-top:14px;padding-top:14px;border-top:1.5px dashed #E8D5B5;">
          <div class="lms-field"><label>Mã lớp (để trống sẽ tự sinh)</label><input name="code" placeholder="VD: CSDL-K65-02" /></div>
          <div class="lms-field"><label>Tên lớp học *</label><input name="name" required placeholder="Cơ sở dữ liệu - Lớp 02" /></div>
          <div class="lms-field"><label>Môn học</label><input name="subject" value="Cơ sở dữ liệu" /></div>
          <div class="lms-field"><label>Học kỳ</label><input name="semester" value="HK1 2026-2027" /></div>
          <div class="lms-field" style="grid-column:1/-1;"><label>Mô tả lớp học</label><input name="description" placeholder="Mô tả mục tiêu và lịch học của lớp..." /></div>
          <div class="lms-field" style="grid-column:1/-1;">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
              <input type="checkbox" name="allowJoinRequests" checked style="width:auto;" />
              <span>Cho phép sinh viên tìm thấy lớp và gửi yêu cầu "Xin tham gia" (khi không có mã lớp)</span>
            </label>
          </div>
          <div class="lms-field" style="grid-column:1/-1;">
            <label><i class="bi bi-people-fill me-1"></i> Chọn sinh viên từ danh sách tài khoản hệ thống (${selectedList.length} đã chọn / ${st.platformStudents.length} sinh viên)</label>
            <div class="lms-toolbar" style="margin-bottom:8px;">
              <input type="search" id="lecStuSearchInput" placeholder="Tìm theo tên, mã tài khoản, email..." value="${escHtml(st.studentSearch)}" style="flex:1;min-width:200px;" />
              <button type="button" class="btn-outline-brown btn-sm" id="lecStuSelectAll"><i class="bi bi-check2-all me-1"></i> Chọn tất cả</button>
              <button type="button" class="btn-outline-brown btn-sm" id="lecStuClearAll"><i class="bi bi-x-circle me-1"></i> Bỏ chọn tất cả</button>
            </div>
            <div style="max-height:190px;overflow-y:auto;border:1.5px solid #D9C29C;border-radius:10px;padding:8px;background:#FFFDF7;display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:6px;">
              ${filteredStu.map((u) => `
                <label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:${st.selectedForNewClass.has(u.username) ? "#FFF0CC" : "#FFF9EE"};cursor:pointer;font-size:0.86rem;">
                  <input type="checkbox" class="lec-stu-pick-chk" value="${escHtml(u.username)}" ${st.selectedForNewClass.has(u.username) ? "checked" : ""} style="width:auto;" />
                  <span><strong>${escHtml(u.fullName)}</strong><br/><small>@${escHtml(u.username)} · ${escHtml(u.email)}</small></span>
                </label>`).join("") || '<div style="color:#7D5A3C;padding:8px;">Không tìm thấy tài khoản sinh viên phù hợp.</div>'}
            </div>
            ${selectedList.length ? `
              <div style="margin-top:8px;font-size:0.84rem;color:#5C3A21;">
                <strong>Sinh viên sẽ được thêm khi tạo lớp:</strong>
                ${selectedList.map((u) => `<span class="lms-badge blue" style="margin:2px;">${escHtml(u.fullName)} (@${escHtml(u.username)})</span>`).join("")}
              </div>` : ""}
          </div>
          <div><button type="submit" class="btn-solid-brown"><i class="bi bi-check-circle me-1"></i> Xác nhận tạo lớp học</button></div>
        </form>
      </div>`;
  }

  function renderLecturerUI() {
    const root = $("#lmsLecturerRoot");
    if (!root) return;

    const tabs = [
      ["classes", '<i class="bi bi-people-fill me-1"></i> Lớp & Sinh viên'],
      ["requests", `<i class="bi bi-person-plus-fill me-1"></i> Yêu cầu tham gia (${(st.joinRequests || []).filter((r) => r.status === "pending").length})`],
      ["lectures", '<i class="bi bi-journal-bookmark-fill me-1"></i> Bài giảng'],
      ["roadmaps", '<i class="bi bi-compass-fill me-1"></i> Lộ trình học'],
      ["materials", '<i class="bi bi-file-earmark-text-fill me-1"></i> Đề cương ôn tập'],
      ["assignments", '<i class="bi bi-clipboard2-check-fill me-1"></i> Bài tập & Chấm bài'],
      ["exams", '<i class="bi bi-stopwatch-fill me-1"></i> Bài kiểm tra & Giám sát'],
      ["grades", '<i class="bi bi-bar-chart-fill me-1"></i> Bảng điểm thang 10'],
    ];
    const tabsHtml = `<div class="lms-tabs">${tabs.map(([k, l]) =>
      `<button class="lms-tab-btn ${st.tab === k ? "active" : ""}" data-lectab="${k}">${l}</button>`
    ).join("")}</div>`;

    let body = "";
    if (st.tab === "requests") {
      const reqRows = (st.joinRequests || []).map((r) => `
        <tr>
          <td><strong>${escHtml(r.fullName)}</strong><br/><small>@${escHtml(r.username)} · ${escHtml(r.email)}</small></td>
          <td><strong>[${escHtml(r.classCode)}]</strong> ${escHtml(r.className)}</td>
          <td>${escHtml(r.message || "—")}</td>
          <td>${LMS.fmtDate(r.createdAt)}</td>
          <td><span class="lms-badge ${r.status === "pending" ? "amber" : r.status === "approved" ? "green" : "red"}">${r.status === "pending" ? "Đang chờ duyệt" : r.status === "approved" ? "Đã chấp nhận" : "Đã từ chối"}</span></td>
          <td>
            ${r.status === "pending" ? `
              <div class="lms-actions">
                <button class="btn-solid-brown btn-sm lec-req-act" data-id="${r.id}" data-act="approve"><i class="bi bi-check-lg"></i> Chấp nhận</button>
                <button class="btn-outline-brown btn-sm lec-req-act" data-id="${r.id}" data-act="reject"><i class="bi bi-x-lg"></i> Từ chối</button>
              </div>` : `<small>Đã xử lý lúc ${LMS.fmtDate(r.reviewedAt)}</small>`}
          </td>
        </tr>`).join("");
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3><i class="bi bi-inbox-fill me-1"></i> Danh sách sinh viên gửi yêu cầu xin tham gia lớp</h3></div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Sinh viên</th><th>Lớp học</th><th>Lời nhắn</th><th>Thời gian gửi</th><th>Trạng thái</th><th>Phê duyệt</th></tr></thead>
              <tbody>${reqRows || '<tr><td colspan="6" class="lms-empty">Chưa có yêu cầu xin tham gia lớp nào.</td></tr>'}</tbody>
            </table>
          </div>
        </div>`;
    } else if (!st.activeClassId) {
      body = '<div class="lms-empty">Bạn chưa có lớp học nào. Hãy bấm <strong>Tạo lớp mới</strong> ở trên, nhập thông tin và chọn sinh viên từ hệ thống để tạo lớp thật!</div>';
    } else if (st.tab === "classes") {
      const det = st.classDetail || { members: [], availableUsers: [] };
      const availOpts = (det.availableUsers || []).map((u) =>
        `<option value="${escHtml(u.username)}">${escHtml(u.fullName)} (@${escHtml(u.username)} · ${u.role})</option>`
      ).join("");
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>👥 Thành viên lớp (${(det.members || []).length})</h3></div>
          <form id="lecAddMemberForm" class="lms-toolbar">
            <select name="username" style="min-width:250px;">${availOpts || '<option value="">Không còn tài khoản chưa vào lớp</option>'}</select>
            <select name="memberRole"><option value="student">Sinh viên</option><option value="lecturer">Đồng giảng viên</option></select>
            <button type="submit" class="btn-solid-brown btn-sm" ${availOpts ? "" : "disabled"}>➕ Thêm vào lớp</button>
          </form>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Họ tên &amp; Tài khoản</th><th>Vai trò lớp</th><th>Tiến độ lộ trình</th><th>Bài tập đã nộp</th><th>Điểm tổng kết (10)</th><th>Thao tác</th></tr></thead>
              <tbody>
                ${(det.members || []).map((m) => `
                  <tr>
                    <td><strong>${escHtml(m.fullName)}</strong><br/><small>@${escHtml(m.username)} · ${escHtml(m.email || "")}</small></td>
                    <td><span class="lms-badge ${m.memberRole === "lecturer" ? "blue" : "green"}">${m.memberRole === "lecturer" ? "Giảng viên" : "Sinh viên"}</span></td>
                    <td>${m.memberRole === "student" ? `${m.progressPercent ?? 0}%` : "—"}</td>
                    <td>${m.memberRole === "student" ? `${m.submittedCount ?? 0}/${m.totalAssigned ?? 0}` : "—"}</td>
                    <td>${m.memberRole === "student" ? (m.finalScore != null ? `<strong>${m.finalScore}</strong>` : '<span class="lms-badge gray">Chưa đủ ĐK</span>') : "—"}</td>
                    <td>${m.username !== STATE.user?.username ? `<button class="btn-outline-brown btn-sm lec-rm-mem" data-u="${escHtml(m.username)}">Xóa</button>` : ""}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`;
    } else if (st.tab === "lectures") {
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>➕ Tạo / Cập nhật bài giảng lớp</h3></div>
          <form id="lecLectureForm" class="lms-form-grid">
            <div class="lms-field"><label>Tiêu đề bài giảng *</label><input name="title" required placeholder="VD: Bài 2 - Mô hình Thực thể Liên kết ER" /></div>
            <div class="lms-field"><label>Môn học</label><input name="subject" value="Cơ sở dữ liệu" /></div>
            <div class="lms-field"><label>Tài liệu đính kèm (PDF/DOCX/MD)</label><input type="file" id="lecLectureFile" /></div>
            <div class="lms-field"><label>Trạng thái</label><select name="isPublished"><option value="1">Công khai cho sinh viên</option><option value="0">Ẩn (bản nháp)</option></select></div>
            <div class="lms-field" style="grid-column:1/-1;"><label>Mô tả ngắn</label><input name="description" /></div>
            <div class="lms-field" style="grid-column:1/-1;"><label>Nội dung bài giảng (Markdown)</label><textarea name="contentMd" rows="4" placeholder="Nội dung chi tiết bài giảng..."></textarea></div>
            <div><button type="submit" class="btn-solid-brown">💾 Lưu bài giảng</button></div>
          </form>
        </div>
        <div class="lms-card">
          <div class="lms-card-head"><h3>📚 Danh sách bài giảng (${st.lectures.length})</h3></div>
          <div class="lms-item-list">
            ${st.lectures.map((l) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <div><strong>${escHtml(l.title)}</strong> <span class="lms-badge ${l.isPublished ? "green" : "gray"}">${l.isPublished ? "Công khai" : "Đang ẩn"}</span></div>
                  <div class="lms-actions">
                    ${l.hasFile ? `<button class="btn-outline-brown btn-sm lec-dl-lec" data-id="${escHtml(l.id)}" data-fn="${escHtml(l.fileName)}">⬇️ ${escHtml(l.fileName)}</button>` : ""}
                    <button class="btn-outline-brown btn-sm lec-edit-lec" data-id="${escHtml(l.id)}">Sửa</button>
                    <button class="btn-outline-brown btn-sm lec-del-lec" data-id="${escHtml(l.id)}">🗑️ Xóa</button>
                  </div>
                </div>
                <div>${escHtml(l.description || "")}</div>
                <small>Cập nhật: ${LMS.fmtDate(l.updatedAt)}</small>
              </div>`).join("") || '<div class="lms-empty">Chưa có bài giảng nào trong lớp này.</div>'}
          </div>
        </div>`;
    } else if (st.tab === "roadmaps") {
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>🧭 Tạo lộ trình học cho lớp</h3></div>
          <form id="lecRoadmapForm" class="lms-form-grid">
            <div class="lms-field"><label>Tên lộ trình *</label><input name="title" required placeholder="VD: Lộ trình ôn tập CSDL 6 tuần" /></div>
            <div class="lms-field"><label>Mô tả</label><input name="description" placeholder="Hướng dẫn thứ tự học cho sinh viên" /></div>
            <div class="lms-field" style="grid-column:1/-1;">
              <label>Các chương &amp; bài học (mỗi dòng 1 mục theo định dạng: Tên chương | Tên bài học)</label>
              <textarea name="lines" rows="4" required placeholder="Chương 1: Mô hình ER | Vẽ sơ đồ ER chuẩn&#10;Chương 1: Mô hình ER | Chuyển ER sang Quan hệ&#10;Chương 2: SQL | Thành thạo SELECT, JOIN, GROUP BY"></textarea>
            </div>
            <div><button type="submit" class="btn-solid-brown">💾 Lưu lộ trình</button></div>
          </form>
        </div>
        <div class="lms-card">
          <div class="lms-card-head"><h3>📋 Lộ trình hiện có (${st.roadmaps.length})</h3></div>
          <div class="lms-item-list">
            ${st.roadmaps.map((r) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <strong>${escHtml(r.title)}</strong>
                  <button class="btn-outline-brown btn-sm lec-del-rm" data-id="${escHtml(r.id)}">🗑️ Xóa</button>
                </div>
                <div>${escHtml(r.description || "")}</div>
                <div>${(r.chapters || []).map((c) => `<div><strong>${escHtml(c.title)}</strong>: ${(c.items || []).map((i) => escHtml(i.title)).join(" → ")}</div>`).join("")}</div>
              </div>`).join("") || '<div class="lms-empty">Chưa có lộ trình nào.</div>'}
          </div>
        </div>`;
    } else if (st.tab === "materials") {
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>📄 Tải lên / Soạn đề cương ôn tập</h3></div>
          <form id="lecMaterialForm" class="lms-form-grid">
            <div class="lms-field"><label>Tên đề cương *</label><input name="title" required placeholder="VD: Đề cương ôn tập Cuối kỳ CSDL" /></div>
            <div class="lms-field"><label>Môn học</label><input name="subject" value="Cơ sở dữ liệu" /></div>
            <div class="lms-field"><label>Tệp đính kèm (PDF/DOCX/TXT/MD)</label><input type="file" id="lecMaterialFile" accept=".pdf,.doc,.docx,.txt,.md" /></div>
            <div class="lms-field"><label>Công khai</label><select name="isPublished"><option value="1">Công khai</option><option value="0">Ẩn</option></select></div>
            <div class="lms-field" style="grid-column:1/-1;"><label>Nội dung đề cương trực tuyến</label><textarea name="contentMd" rows="4" placeholder="Nhập nội dung trọng tâm ôn tập..."></textarea></div>
            <div><button type="submit" class="btn-solid-brown">💾 Lưu đề cương</button></div>
          </form>
        </div>
        <div class="lms-card">
          <div class="lms-card-head"><h3>📚 Đề cương của lớp (${st.materials.length})</h3></div>
          <div class="lms-item-list">
            ${st.materials.map((m) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <strong>${escHtml(m.title)}</strong>
                  <div class="lms-actions">
                    ${m.hasFile ? `<button class="btn-outline-brown btn-sm lec-dl-mat" data-id="${escHtml(m.id)}" data-fn="${escHtml(m.fileName)}">⬇️ ${escHtml(m.fileName)}</button>` : ""}
                    <button class="btn-outline-brown btn-sm lec-del-mat" data-id="${escHtml(m.id)}">🗑️ Xóa</button>
                  </div>
                </div>
                <div style="white-space:pre-wrap;">${escHtml(m.contentMd || m.description || "")}</div>
              </div>`).join("") || '<div class="lms-empty">Chưa có đề cương nào.</div>'}
          </div>
        </div>`;
    } else if (st.tab === "assignments") {
      const nowSec = Math.floor(Date.now() / 1000);
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>➕ Giao bài tập mới (có hạn nộp &amp; chính sách nộp trễ)</h3></div>
          <form id="lecAsgForm" class="lms-form-grid">
            <div class="lms-field"><label>Tên bài tập *</label><input name="title" required placeholder="VD: Bài tập 2 - Chuẩn hóa 3NF/BCNF" /></div>
            <div class="lms-field"><label>Thang điểm</label><input name="maxScore" type="number" step="0.5" value="10" min="1" max="100" /></div>
            <div class="lms-field"><label>Thời gian mở</label><input name="startAt" type="datetime-local" value="${LMS.toLocalInput(nowSec)}" /></div>
            <div class="lms-field"><label>Hạn nộp *</label><input name="dueAt" type="datetime-local" value="${LMS.toLocalInput(nowSec + 7 * 86400)}" required /></div>
            <div class="lms-field">
              <label>Chính sách nộp trễ</label>
              <select name="latePolicy">
                <option value="deduct">1. Cho nộp trễ &amp; trừ điểm (%)</option>
                <option value="zero">2. Cho nộp trễ nhưng không tính điểm</option>
                <option value="block">3. Không cho phép nộp sau hạn</option>
              </select>
            </div>
            <div class="lms-field"><label>% trừ nếu nộp trễ</label><input name="latePenaltyPercent" type="number" value="20" min="0" max="100" /></div>
            <div class="lms-field"><label>Tệp đề bài đính kèm</label><input type="file" id="lecAsgFile" /></div>
            <div class="lms-field" style="grid-column:1/-1;"><label>Mô tả &amp; Yêu cầu chi tiết</label><textarea name="description" rows="3" required></textarea></div>
            <div><button type="submit" class="btn-solid-brown">📤 Giao bài tập cho lớp</button></div>
          </form>
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3>📝 Danh sách bài tập (${st.assignments.length})</h3></div>
          <div class="lms-item-list">
            ${st.assignments.map((a) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <div>
                    <strong>${escHtml(a.title)}</strong>
                    <span class="lms-badge blue">Thang ${a.maxScore}</span>
                    <span class="lms-badge amber">Nộp trễ: ${a.latePolicy === "block" ? "Chặn" : a.latePolicy === "zero" ? "Không tính điểm" : `Trừ ${a.latePenaltyPercent}%`}</span>
                  </div>
                  <div class="lms-actions">
                    <button class="btn-solid-brown btn-sm lec-open-grade" data-id="${escHtml(a.id)}">✍️ Chấm bài (${a.gradedCount}/${a.submissionCount})</button>
                    <button class="btn-outline-brown btn-sm lec-edit-asg" data-id="${escHtml(a.id)}">Sửa</button>
                    <button class="btn-outline-brown btn-sm lec-del-asg" data-id="${escHtml(a.id)}">🗑️ Xóa</button>
                  </div>
                </div>
                <div>${escHtml(a.description || "")}</div>
                <small>Hạn nộp: <strong>${LMS.fmtDate(a.dueAt)}</strong></small>
              </div>`).join("") || '<div class="lms-empty">Chưa có bài tập nào.</div>'}
          </div>
        </div>`;

      if (st.gradingAssignmentId && st.gradingSubmissions) {
        const gs = st.gradingSubmissions;
        body += `
          <div class="lms-card" id="lecGradingDesk">
            <div class="lms-card-head">
              <h3>✍️ Bàn chấm bài: ${escHtml(gs.title)}</h3>
              <div class="lms-actions">
                <select id="lecGradeFilterSel">
                  <option value="all" ${st.gradingFilter === "all" ? "selected" : ""}>Tất cả bài nộp</option>
                  <option value="ungraded" ${st.gradingFilter === "ungraded" ? "selected" : ""}>Chưa chấm</option>
                  <option value="graded" ${st.gradingFilter === "graded" ? "selected" : ""}>Đã chấm</option>
                </select>
              </div>
            </div>
            <div class="lms-item-list">
              ${(gs.submissions || []).map((s) => `
                <div class="lms-item-card">
                  <div class="lms-item-top">
                    <div>
                      <strong>${escHtml(s.fullName)} (@${escHtml(s.username)})</strong>
                      <span class="lms-badge ${s.isLate ? "red" : "green"}">${s.isLate ? "Nộp trễ" : "Đúng hạn"}</span>
                      <span class="lms-badge ${s.status === "graded" ? "green" : s.status === "returned" ? "amber" : "blue"}">${escHtml(s.status)}</span>
                    </div>
                    <small>Nộp lúc: ${LMS.fmtDate(s.submittedAt)}</small>
                  </div>
                  ${s.answerText ? `<div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #E5CFA9;white-space:pre-wrap;">${escHtml(s.answerText)}</div>` : ""}
                  ${s.answerUrl ? `<div>🔗 Liên kết: <a href="${escHtml(s.answerUrl)}" target="_blank" rel="noopener">${escHtml(s.answerUrl)}</a></div>` : ""}
                  ${s.hasFile ? `<div><button class="btn-outline-brown btn-sm lec-dl-sub" data-id="${escHtml(s.id)}" data-fn="${escHtml(s.fileName)}">⬇️ Tải bài nộp (${escHtml(s.fileName)})</button></div>` : ""}
                  <form class="lec-grade-form lms-form-grid" data-subid="${escHtml(s.id)}">
                    <div class="lms-field"><label>Điểm gốc (0 - ${gs.maxScore})</label><input name="rawScore" type="number" step="0.25" min="0" max="${gs.maxScore}" value="${s.rawScore ?? ""}" required /></div>
                    <div class="lms-field"><label>Nhận xét chung</label><input name="feedback" value="${escHtml(s.feedback || "")}" placeholder="Nhận xét bài làm..." /></div>
                    <div class="lms-field"><label>Ghi chú lỗi sai</label><input name="errorNotes" value="${escHtml(s.errorNotes || "")}" placeholder="Các lỗi cần khắc phục..." /></div>
                    <div class="lms-field"><label>Lý do cập nhật điểm</label><input name="reason" value="Chấm bài tập" /></div>
                    <div class="lms-actions" style="grid-column:1/-1;">
                      <button type="submit" class="btn-solid-brown btn-sm" data-act="grade">✅ Chấm &amp; Công bố điểm</button>
                      <button type="button" class="btn-outline-brown btn-sm lec-return-sub" data-subid="${escHtml(s.id)}">↩️ Trả bài để SV sửa</button>
                      ${s.finalScore != null ? `<span class="lms-badge green">Điểm sau quy tắc nộp trễ: <strong>${s.finalScore}</strong></span>` : ""}
                    </div>
                  </form>
                </div>`).join("") || '<div class="lms-empty">Chưa có sinh viên nào nộp bài theo bộ lọc này.</div>'}
            </div>
          </div>`;
      }
    } else if (st.tab === "exams") {
      const nowSec = Math.floor(Date.now() / 1000);
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>➕ Tạo bài kiểm tra (Trắc nghiệm 1 đáp án, Nhiều đáp án &amp; Tự luận)</h3></div>
          <form id="lecExamForm" class="lms-form-grid">
            <div class="lms-field"><label>Tên bài kiểm tra *</label><input name="title" required placeholder="VD: Kiểm tra 15 phút SQL" /></div>
            <div class="lms-field"><label>Thời lượng (phút)</label><input name="durationMinutes" type="number" value="20" min="1" max="180" /></div>
            <div class="lms-field"><label>Giờ mở</label><input name="openAt" type="datetime-local" value="${LMS.toLocalInput(nowSec)}" /></div>
            <div class="lms-field"><label>Giờ đóng</label><input name="closeAt" type="datetime-local" value="${LMS.toLocalInput(nowSec + 7 * 86400)}" /></div>
            <div class="lms-field" style="grid-column:1/-1;"><label>Mô tả</label><input name="description" /></div>
            <div class="lms-field" style="grid-column:1/-1;">
              <label>Danh sách câu hỏi (JSON hoặc giữ mẫu mặc định rồi sửa):</label>
              <textarea name="questionsJson" rows="6">[
  {"qType":"single","prompt":"Lệnh SQL nào dùng để lọc nhóm sau GROUP BY?","options":["WHERE","HAVING","ORDER BY","DISTINCT"],"correct":[1],"points":4},
  {"qType":"multi","prompt":"Chọn các ràng buộc toàn vẹn trong SQL:","options":["PRIMARY KEY","FOREIGN KEY","CHECK","PRINTF"],"correct":[0,1,2],"points":3},
  {"qType":"essay","prompt":"Trình bày ngắn gọn định nghĩa dạng chuẩn 3NF.","options":[],"correct":[],"points":3}
]</textarea>
            </div>
            <div><button type="submit" class="btn-solid-brown">💾 Tạo bài kiểm tra</button></div>
          </form>
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3>⏱️ Danh sách bài kiểm tra (${st.exams.length})</h3></div>
          <div class="lms-item-list">
            ${st.exams.map((e) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <div>
                    <strong>${escHtml(e.title)}</strong>
                    <span class="lms-badge blue">${e.durationMinutes} phút · ${e.questionCount} câu</span>
                    ${e.anomalyEventCount > 0 ? `<span class="lms-badge red">⚠️ ${e.anomalyEventCount} sự kiện bất thường</span>` : ""}
                  </div>
                  <div class="lms-actions">
                    <button class="btn-solid-brown btn-sm lec-view-esubs" data-id="${escHtml(e.id)}">📋 Bài làm &amp; Giám sát (${e.submissionCount})</button>
                    <button class="btn-outline-brown btn-sm lec-del-exam" data-id="${escHtml(e.id)}">🗑️ Xóa</button>
                  </div>
                </div>
                <small>Mở: ${LMS.fmtDate(e.openAt)} · Đóng: ${LMS.fmtDate(e.closeAt)}</small>
              </div>`).join("") || '<div class="lms-empty">Chưa có bài kiểm tra nào.</div>'}
          </div>
        </div>`;

      if (st.reviewingExamId) {
        body += `
          <div class="lms-card">
            <div class="lms-card-head"><h3>📋 Bài làm kiểm tra &amp; Nhật ký chống gian lận</h3></div>
            <div class="lms-item-list">
              ${st.examSubmissions.map((s) => `
                <div class="lms-item-card">
                  <div class="lms-item-top">
                    <div>
                      <strong>${escHtml(s.fullName)} (@${escHtml(s.username)})</strong>
                      <span class="lms-badge blue">Trắc nghiệm tự chấm: ${s.autoScore}</span>
                      <span class="lms-badge green">Tổng điểm: ${s.totalScore}</span>
                      ${s.anomalyCount > 0 ? `<span class="lms-badge red">⚠️ ${s.anomalyCount} dấu hiệu bất thường</span>` : '<span class="lms-badge green">Bình thường</span>'}
                    </div>
                    <small>Nộp lúc: ${LMS.fmtDate(s.submittedAt)}</small>
                  </div>
                  <div style="font-size:0.86rem;"><strong>Câu trả lời:</strong> <code>${escHtml(JSON.stringify(s.answers || {}))}</code></div>
                  ${(s.anomalyEvents || []).length ? `
                    <div class="lms-formula-box" style="background:#FFF2ED;border-color:#D65A31;">
                      <strong>⚠️ Lịch sử hành vi cần giảng viên xem xét (không tự động kết luận gian lận):</strong>
                      ${s.anomalyEvents.map((ev) => `<div>• [${LMS.fmtDate(ev.createdAt)}] <strong>${escHtml(ev.eventType)}</strong>: ${escHtml(ev.detail)}</div>`).join("")}
                    </div>` : ""}
                  <form class="lec-grade-exam-form lms-toolbar" data-subid="${escHtml(s.id)}">
                    <input name="manualScore" type="number" step="0.25" min="0" max="10" value="${s.manualScore}" placeholder="Điểm tự luận" style="width:130px;" />
                    <input name="feedback" value="${escHtml(s.feedback || "")}" placeholder="Nhận xét giảng viên..." style="flex:1;" />
                    <button type="submit" class="btn-solid-brown btn-sm">💾 Lưu &amp; Công bố điểm</button>
                  </form>
                </div>`).join("") || '<div class="lms-empty">Chưa có sinh viên nộp bài kiểm tra này.</div>'}
            </div>
          </div>`;
      }
    } else if (st.tab === "grades") {
      const g = st.gradeSummary || { weights: { assignment: 35, theory: 40, progress: 15, participation: 10 }, students: [], history: [] };
      const w = g.weights || {};
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>⚖️ Cấu hình trọng số điểm tổng kết (Thang 10 · Tổng = 100%)</h3></div>
          <form id="lecWeightsForm" class="lms-form-grid">
            <div class="lms-field"><label>Bài tập (%)</label><input name="assignment" type="number" value="${w.assignment ?? 35}" min="0" max="100" required /></div>
            <div class="lms-field"><label>Lý thuyết / Kiểm tra (%)</label><input name="theory" type="number" value="${w.theory ?? 40}" min="0" max="100" required /></div>
            <div class="lms-field"><label>Tiến độ lộ trình (%)</label><input name="progress" type="number" value="${w.progress ?? 15}" min="0" max="100" required /></div>
            <div class="lms-field"><label>Mức độ tham gia (≤ 25%)</label><input name="participation" type="number" value="${w.participation ?? 10}" min="0" max="25" required /></div>
            <div class="lms-field" style="justify-content:flex-end;"><button type="submit" class="btn-solid-brown">💾 Lưu trọng số</button></div>
          </form>
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3>📊 Bảng điểm tổng hợp lớp</h3></div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Sinh viên</th><th>Bài tập</th><th>Lý thuyết</th><th>Tiến độ</th><th>Tham gia</th><th>Tổng kết (10)</th><th>Điều chỉnh</th></tr></thead>
              <tbody>
                ${(g.students || []).map((s) => `
                  <tr>
                    <td><strong>${escHtml(s.fullName)}</strong><br/><small>@${escHtml(s.username)} · Nộp ${s.assignmentStats?.submittedCount ?? 0}/${s.assignmentStats?.totalAssigned ?? 0}</small></td>
                    <td>${s.components?.assignmentScore ?? "—"}</td>
                    <td>${s.components?.theoryScore ?? "—"}</td>
                    <td>${s.components?.progressScore ?? 0} (${s.components?.progressPercent ?? 0}%)</td>
                    <td>${s.components?.participationScore ?? 0}</td>
                    <td>${s.finalScore != null ? `<strong>${s.finalScore}</strong>` : '<span class="lms-badge gray">Chưa đủ ĐK</span>'}</td>
                    <td>
                      <button class="btn-outline-brown btn-sm lec-override-btn" data-u="${escHtml(s.username)}" data-cur="${s.finalScore ?? ""}">✏️ Sửa điểm</button>
                    </td>
                  </tr>`).join("") || '<tr><td colspan="7" class="lms-empty">Chưa có sinh viên trong lớp.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3>📜 Lịch sử chấm &amp; chỉnh sửa điểm</h3></div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Thời gian</th><th>Sinh viên</th><th>Loại</th><th>Điểm cũ → mới</th><th>Lý do</th><th>Người sửa</th></tr></thead>
              <tbody>
                ${(g.history || []).map((h) => `
                  <tr>
                    <td>${LMS.fmtDate(h.changedAt)}</td>
                    <td>@${escHtml(h.studentUsername)}</td>
                    <td><code>${escHtml(h.targetType)}</code></td>
                    <td>${h.oldScore ?? "—"} → <strong>${h.newScore ?? "—"}</strong></td>
                    <td>${escHtml(h.reason)}</td>
                    <td>@${escHtml(h.changedBy)}</td>
                  </tr>`).join("") || '<tr><td colspan="6" class="lms-empty">Chưa có lịch sử cập nhật điểm.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>`;
    }

    root.innerHTML = renderClassSelector() + tabsHtml + body;
    bindLecturerEvents(root);
  }

  function bindLecturerEvents(root) {
    $("#lecClassSel", root)?.addEventListener("change", async (e) => {
      st.activeClassId = e.target.value;
      st.gradingAssignmentId = "";
      st.reviewingExamId = "";
      await loadActiveTab();
      renderLecturerUI();
    });
    $("#lecNewClassToggle", root)?.addEventListener("click", () => {
      st.showCreateForm = !st.showCreateForm;
      renderLecturerUI();
    });
    $("#lecStuSearchInput", root)?.addEventListener("input", (e) => {
      st.studentSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderLecturerUI();
      const inp = $("#lecStuSearchInput", root);
      if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch {} }
    });
    $("#lecStuSelectAll", root)?.addEventListener("click", () => {
      const q = (st.studentSearch || "").toLowerCase();
      (st.platformStudents || []).forEach((u) => {
        if (!q || (`${u.fullName} ${u.username} ${u.email}`).toLowerCase().includes(q)) {
          st.selectedForNewClass.add(u.username);
        }
      });
      renderLecturerUI();
    });
    $("#lecStuClearAll", root)?.addEventListener("click", () => {
      st.selectedForNewClass.clear();
      renderLecturerUI();
    });
    root.querySelectorAll(".lec-stu-pick-chk").forEach((chk) => {
      chk.addEventListener("change", () => {
        if (chk.checked) st.selectedForNewClass.add(chk.value);
        else st.selectedForNewClass.delete(chk.value);
        renderLecturerUI();
      });
    });
    root.querySelectorAll(".lec-req-act").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.act;
        const res = await LMS.api("/api/lms/classes/join-requests/review", "POST", {
          requestId: Number(btn.dataset.id), action: act,
        });
        if (!res.ok) return showToast(res.error || "Không thể xử lý yêu cầu.");
        showToast(act === "approve" ? "Đã chấp nhận và thêm sinh viên vào lớp!" : "Đã từ chối yêu cầu tham gia lớp.");
        await loadActiveTab();
        renderLecturerUI();
      });
    });
    $("#lecCopyRegLinkBtn", root)?.addEventListener("click", async () => {
      const link = `${window.location.origin}/register/student`;
      try {
        await navigator.clipboard.writeText(link);
        showToast(`Đã sao chép link đăng ký Sinh viên: ${link}`);
      } catch {
        prompt("Sao chép đường dẫn đăng ký Sinh viên:", link);
      }
    });
    $("#lecArchiveClassBtn", root)?.addEventListener("click", async () => {
      const cur = st.classes.find((c) => c.id === st.activeClassId);
      const next = cur?.status === "archived" ? "active" : "archived";
      const res = await LMS.api("/api/lms/classes/archive", "POST", { id: st.activeClassId, status: next });
      if (res.ok) { showToast("Đã cập nhật trạng thái lớp học."); await loadActiveTab(); renderLecturerUI(); }
    });
    $("#lecCreateClassForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      payload.allowJoinRequests = e.target.querySelector('input[name="allowJoinRequests"]')?.checked !== false;
      payload.studentUsernames = [...st.selectedForNewClass];
      const res = await LMS.api("/api/lms/classes/create", "POST", payload);
      if (!res.ok) return showToast(res.error || "Không thể tạo lớp.");
      st.activeClassId = res.id;
      st.selectedForNewClass.clear();
      st.showCreateForm = false;
      showToast(`Đã tạo lớp thành công (Mã: ${res.code}, đã thêm ${res.addedStudents || 0} sinh viên)!`);
      await loadActiveTab();
      renderLecturerUI();
    });

    root.querySelectorAll("[data-lectab]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        st.tab = btn.dataset.lectab;
        await loadActiveTab();
        renderLecturerUI();
      });
    });

    $("#lecAddMemberForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await LMS.api("/api/lms/classes/members/add", "POST", {
        classId: st.activeClassId,
        username: fd.get("username"),
        memberRole: fd.get("memberRole"),
      });
      if (!res.ok) return showToast(res.error || "Không thể thêm thành viên.");
      showToast("Đã thêm thành viên vào lớp!");
      await loadActiveTab();
      renderLecturerUI();
    });
    root.querySelectorAll(".lec-rm-mem").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm(`Xóa @${b.dataset.u} khỏi lớp?`)) return;
      await LMS.api("/api/lms/classes/members/remove", "POST", { classId: st.activeClassId, username: b.dataset.u });
      await loadActiveTab(); renderLecturerUI();
    }));

    const lectureForm = $("#lecLectureForm", root);
    root.querySelectorAll(".lec-edit-lec").forEach(button => {
      button.onclick = () => {
        const lecture = st.lectures.find(item => item.id === button.dataset.id);
        lectureForm.reset();
        lectureForm.dataset.id = lecture.id;
        for (const name of ["title", "subject", "description", "contentMd"]) {
          lectureForm.elements[name].value = lecture[name] || "";
        }
        lectureForm.elements.isPublished.value = lecture.isPublished ? "1" : "0";
        lectureForm.querySelector("[type=submit]").textContent = "Lưu thay đổi";
        if (!lectureForm.querySelector(".cancel-edit")) {
          const cancel = document.createElement("button");
          cancel.type = "button";
          cancel.className = "btn-outline-brown cancel-edit";
          cancel.textContent = "Hủy sửa";
          cancel.onclick = () => renderLecturerUI();
          lectureForm.querySelector("[type=submit]").after(cancel);
        }
        lectureForm.elements.title.focus();
      };
    });
    lectureForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      if (!fd.get("title").trim()) return showToast("Hãy nhập tiêu đề bài giảng.");
      const f = $("#lecLectureFile", root)?.files?.[0];
      const fobj = await LMS.readFileBase64(f).catch(error => showToast(error.message));
      if (!fobj) return;
      const res = await LMS.api("/api/lms/lectures/save", "POST", {
        id: lectureForm.dataset.id || "",
        classId: st.activeClassId, title: fd.get("title"), subject: fd.get("subject"),
        description: fd.get("description"), contentMd: fd.get("contentMd"),
        isPublished: fd.get("isPublished") === "1", ...fobj,
      });
      if (!res.ok) return showToast(res.error || "Không thể lưu bài giảng.");
      showToast("Đã lưu bài giảng!"); await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-dl-lec").forEach((b) => b.addEventListener("click", () => LMS.downloadAuthFile(`/api/lms/lectures/download?id=${encodeURIComponent(b.dataset.id)}`, b.dataset.fn)));
    root.querySelectorAll(".lec-del-lec").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa bài giảng này?")) return;
      await LMS.api("/api/lms/lectures/delete", "POST", { id: b.dataset.id, classId: st.activeClassId });
      await loadActiveTab(); renderLecturerUI();
    }));

    $("#lecRoadmapForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const lines = String(fd.get("lines") || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
      const chMap = new Map();
      let idx = 1;
      for (const line of lines) {
        const [ch, item] = line.split("|").map((s) => s.trim());
        const chTitle = ch || "Chương 1";
        if (!chMap.has(chTitle)) chMap.set(chTitle, { id: `ch-${chMap.size + 1}`, title: chTitle, items: [] });
        chMap.get(chTitle).items.push({ id: `it-${idx++}`, title: item || chTitle });
      }
      const res = await LMS.api("/api/lms/roadmaps/save", "POST", {
        classId: st.activeClassId, title: fd.get("title"), description: fd.get("description"),
        chapters: [...chMap.values()], isPublished: true,
      });
      if (!res.ok) return showToast(res.error || "Lỗi lưu lộ trình.");
      showToast("Đã tạo lộ trình học!"); await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-del-rm").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa lộ trình này?")) return;
      await LMS.api("/api/lms/roadmaps/delete", "POST", { id: b.dataset.id, classId: st.activeClassId });
      await loadActiveTab(); renderLecturerUI();
    }));

    $("#lecMaterialForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const f = $("#lecMaterialFile", root)?.files?.[0];
      const fobj = await LMS.readFileBase64(f);
      const res = await LMS.api("/api/lms/materials/save", "POST", {
        classId: st.activeClassId, title: fd.get("title"), subject: fd.get("subject"),
        contentMd: fd.get("contentMd"), isPublished: fd.get("isPublished") === "1", ...fobj,
      });
      if (!res.ok) return showToast(res.error || "Không thể lưu đề cương.");
      showToast("Đã lưu đề cương ôn tập!"); await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-dl-mat").forEach((b) => b.addEventListener("click", () => LMS.downloadAuthFile(`/api/lms/materials/download?id=${encodeURIComponent(b.dataset.id)}`, b.dataset.fn)));
    root.querySelectorAll(".lec-del-mat").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa đề cương này?")) return;
      await LMS.api("/api/lms/materials/delete", "POST", { id: b.dataset.id, classId: st.activeClassId });
      await loadActiveTab(); renderLecturerUI();
    }));

    const assignmentForm = $("#lecAsgForm", root);
    root.querySelectorAll(".lec-edit-asg").forEach(button => {
      button.onclick = () => {
        const assignment = st.assignments.find(item => item.id === button.dataset.id);
        assignmentForm.dataset.id = assignment.id;
        for (const name of ["title", "description", "maxScore", "latePolicy", "latePenaltyPercent"]) {
          assignmentForm.elements[name].value = assignment[name];
        }
        for (const name of ["startAt", "dueAt"]) {
          assignmentForm.elements[name].value = LMS.toLocalInput(assignment[name]);
        }
        $("#lecAsgFile", root).disabled = true;
        assignmentForm.previousElementSibling.querySelector("h3").textContent = "Sửa bài tập · Giữ tệp đã đính kèm";
        const submit = assignmentForm.querySelector("button[type=submit]");
        submit.textContent = "Lưu thay đổi";
        if (!assignmentForm.querySelector("[type=reset]")) {
          submit.insertAdjacentHTML("afterend", '<button type="reset" class="btn-outline-brown">Hủy sửa</button>');
          assignmentForm.onreset = () => renderLecturerUI();
        }
        assignmentForm.elements.title.focus();
      };
    });
    assignmentForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const current = st.assignments.find(item => item.id === assignmentForm.dataset.id);
      if (!fd.get("title").trim() || !fd.get("description").trim()) return showToast("Hãy nhập tên và mô tả bài tập.");
      if (LMS.fromLocalInput(fd.get("dueAt")) <= LMS.fromLocalInput(fd.get("startAt"))) {
        return showToast("Hạn nộp phải sau thời gian mở.");
      }
      const f = current ? null : $("#lecAsgFile", root)?.files?.[0];
      const fobj = await LMS.readFileBase64(f).catch(error => showToast(error.message));
      if (!fobj) return;
      const res = await LMS.api("/api/lms/assignments/save", "POST", {
        id: current?.id || "", rubric: current?.rubric || [],
        classId: st.activeClassId, title: fd.get("title"), description: fd.get("description"),
        startAt: LMS.fromLocalInput(fd.get("startAt")), dueAt: LMS.fromLocalInput(fd.get("dueAt")),
        maxScore: Number(fd.get("maxScore") || 10), latePolicy: fd.get("latePolicy"),
        latePenaltyPercent: Number(fd.get("latePenaltyPercent") || 20),
        attachmentName: fobj.fileName, attachmentBase64: fobj.fileBase64, isPublished: current?.isPublished ?? true,
      });
      if (!res.ok) return showToast(res.error || "Lỗi giao bài tập.");
      showToast(current ? "Đã cập nhật bài tập." : "Đã giao bài tập cho lớp!"); await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-del-asg").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa bài tập này?")) return;
      await LMS.api("/api/lms/assignments/delete", "POST", { id: b.dataset.id, classId: st.activeClassId });
      await loadActiveTab(); renderLecturerUI();
    }));
    root.querySelectorAll(".lec-open-grade").forEach((b) => b.addEventListener("click", async () => {
      st.gradingAssignmentId = b.dataset.id;
      await loadActiveTab(); renderLecturerUI();
      $("#lecGradingDesk", root)?.scrollIntoView({ behavior: "smooth" });
    }));
    $("#lecGradeFilterSel", root)?.addEventListener("change", async (e) => {
      st.gradingFilter = e.target.value;
      await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-dl-sub").forEach((b) => b.addEventListener("click", () => LMS.downloadAuthFile(`/api/lms/assignments/submission-file?id=${encodeURIComponent(b.dataset.id)}`, b.dataset.fn)));
    root.querySelectorAll(".lec-grade-form").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const res = await LMS.api("/api/lms/assignments/grade", "POST", {
        submissionId: f.dataset.subid, action: "grade",
        rawScore: Number(fd.get("rawScore")), feedback: fd.get("feedback"),
        errorNotes: fd.get("errorNotes"), reason: fd.get("reason"), isPublished: true,
      });
      if (!res.ok) return showToast(res.error || "Lỗi chấm điểm.");
      showToast(`Đã chấm và công bố điểm: ${res.finalScore}`);
      await loadActiveTab(); renderLecturerUI();
    }));
    root.querySelectorAll(".lec-return-sub").forEach((b) => b.addEventListener("click", async () => {
      const form = b.closest("form");
      const fd = new FormData(form);
      const res = await LMS.api("/api/lms/assignments/grade", "POST", {
        submissionId: b.dataset.subid, action: "return",
        feedback: fd.get("feedback") || "Vui lòng chỉnh sửa và nộp lại.",
        errorNotes: fd.get("errorNotes") || "", allowResubmit: true, isPublished: false,
      });
      if (res.ok) { showToast("Đã trả bài để sinh viên chỉnh sửa."); await loadActiveTab(); renderLecturerUI(); }
    }));

    $("#lecExamForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      let questions = [];
      try { questions = JSON.parse(String(fd.get("questionsJson") || "[]")); }
      catch { return showToast("JSON câu hỏi không hợp lệ."); }
      const res = await LMS.api("/api/lms/exams/save", "POST", {
        classId: st.activeClassId, title: fd.get("title"), description: fd.get("description"),
        durationMinutes: Number(fd.get("durationMinutes") || 20),
        openAt: LMS.fromLocalInput(fd.get("openAt")), closeAt: LMS.fromLocalInput(fd.get("closeAt")),
        maxScore: 10, questions, isPublished: true,
      });
      if (!res.ok) return showToast(res.error || "Lỗi tạo bài kiểm tra.");
      showToast("Đã tạo bài kiểm tra!"); await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-del-exam").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa bài kiểm tra này?")) return;
      await LMS.api("/api/lms/exams/delete", "POST", { id: b.dataset.id, classId: st.activeClassId });
      await loadActiveTab(); renderLecturerUI();
    }));
    root.querySelectorAll(".lec-view-esubs").forEach((b) => b.addEventListener("click", async () => {
      st.reviewingExamId = b.dataset.id;
      await loadActiveTab(); renderLecturerUI();
    }));
    root.querySelectorAll(".lec-grade-exam-form").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(f);
      const res = await LMS.api("/api/lms/exams/grade", "POST", {
        submissionId: f.dataset.subid, manualScore: Number(fd.get("manualScore") || 0),
        feedback: fd.get("feedback") || "", isPublished: true,
      });
      if (!res.ok) return showToast(res.error || "Lỗi chấm tự luận.");
      showToast(`Đã cập nhật tổng điểm bài kiểm tra: ${res.totalScore}`);
      await loadActiveTab(); renderLecturerUI();
    }));

    $("#lecWeightsForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const res = await LMS.api("/api/lms/grades/config", "POST", {
        classId: st.activeClassId,
        assignment: Number(fd.get("assignment")), theory: Number(fd.get("theory")),
        progress: Number(fd.get("progress")), participation: Number(fd.get("participation")),
      });
      if (!res.ok) return showToast(res.error || "Tổng trọng số phải bằng 100%.");
      showToast("Đã cập nhật trọng số tính điểm!"); await loadActiveTab(); renderLecturerUI();
    });
    root.querySelectorAll(".lec-override-btn").forEach((b) => b.addEventListener("click", async () => {
      const val = prompt(`Nhập điểm tổng kết mới (0 - 10) cho @${b.dataset.u}:`, b.dataset.cur || "");
      if (val === null) return;
      const num = Number(val);
      if (!Number.isFinite(num) || num < 0 || num > 10) return showToast("Điểm phải từ 0 đến 10.");
      const note = prompt("Lý do điều chỉnh điểm:", "Điều chỉnh theo đánh giá giảng viên") || "Điều chỉnh điểm";
      const res = await LMS.api("/api/lms/grades/override", "POST", {
        classId: st.activeClassId, studentUsername: b.dataset.u, finalScore: num, note,
      });
      if (res.ok) { showToast("Đã lưu điểm điều chỉnh vào lịch sử."); await loadActiveTab(); renderLecturerUI(); }
    }));
  }

  LMS.loadLecturerApp = async function () {
    await loadActiveTab();
    renderLecturerUI();
  };
})(window.BNQLms);
