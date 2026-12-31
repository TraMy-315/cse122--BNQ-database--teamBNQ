/* BNQ LMS Student Portal (/student)
   Enrolled Classes, Lectures & Syllabi, Interactive Roadmaps, Server-Time Assignments,
   Timed Exams with Anti-Cheat Telemetry, 10-Point Gradebook, and Study Chatbot */

(function (LMS) {
  const st = {
    tab: "materials",
    classes: [],
    activeClassId: "",
    lectures: [],
    materials: [],
    roadmaps: [],
    assignments: [],
    exams: [],
    grade: null,
    activeExam: null, // { exam, questions, submissionId, deadlineAt, answers, timerId }
    chatSources: [],
    chatHistory: [],
    chatSending: false,
    discoverClasses: [],
    discoverQuery: "",
    lookupCode: "",
    lookupResult: null,
    lookupError: "",
    myJoinRequests: [],
  };

  function cleanupExamMonitors() {
    if (st.activeExam?.timerId) clearInterval(st.activeExam.timerId);
    if (st.activeExam?.visHandler) document.removeEventListener("visibilitychange", st.activeExam.visHandler);
    if (st.activeExam?.blurHandler) window.removeEventListener("blur", st.activeExam.blurHandler);
  }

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
    const cid = encodeURIComponent(st.activeClassId || "");
    if (st.tab === "join") {
      const [dRes, rRes] = await Promise.all([
        LMS.api(`/api/lms/classes/discover?q=${encodeURIComponent(st.discoverQuery || "")}`),
        LMS.api("/api/lms/classes/join-requests"),
      ]);
      if (dRes.ok) st.discoverClasses = dRes.classes || [];
      if (rRes.ok) st.myJoinRequests = rRes.requests || [];
      return;
    }
    if (st.tab === "chatbot") {
      const [sRes, hRes] = await Promise.all([
        LMS.api(`/api/chatbot/sources?classId=${cid}`),
        LMS.api(`/api/chatbot/history?classId=${cid}`),
      ]);
      if (sRes.ok) st.chatSources = sRes.sources || [];
      if (hRes.ok) st.chatHistory = hRes.messages || [];
      return;
    }
    if (!st.activeClassId) return;
    if (st.tab === "materials") {
      const [lRes, mRes] = await Promise.all([
        LMS.api(`/api/lms/lectures?classId=${cid}`),
        LMS.api(`/api/lms/materials?classId=${cid}`),
      ]);
      if (lRes.ok) st.lectures = lRes.lectures || [];
      if (mRes.ok) st.materials = mRes.materials || [];
    } else if (st.tab === "roadmaps") {
      const r = await LMS.api(`/api/lms/roadmaps?classId=${cid}`);
      if (r.ok) st.roadmaps = r.roadmaps || [];
    } else if (st.tab === "assignments") {
      const r = await LMS.api(`/api/lms/assignments?classId=${cid}`);
      if (r.ok) st.assignments = r.assignments || [];
    } else if (st.tab === "exams") {
      const r = await LMS.api(`/api/lms/exams?classId=${cid}`);
      if (r.ok) st.exams = r.exams || [];
    } else if (st.tab === "grades") {
      const r = await LMS.api(`/api/lms/grades/summary?classId=${cid}`);
      if (r.ok) st.grade = r.grade || null;
    }
  }

  function renderStudentUI() {
    const root = $("#lmsStudentRoot");
    if (!root) return;

    const classOpts = st.classes.map((c) =>
      `<option value="${escHtml(c.id)}" ${c.id === st.activeClassId ? "selected" : ""}>[${escHtml(c.code)}] ${escHtml(c.name)} — GV: ${escHtml(c.lecturerName || c.lecturerUsername)}</option>`
    ).join("");

    const selectorHtml = `
      <div class="lms-card">
        <div class="lms-toolbar" style="margin-bottom:0;">
          <strong>🏫 Lớp học của bạn:</strong>
          <select id="stuClassSel" style="min-width:290px;">${classOpts || '<option value="">Bạn chưa được phân công lớp nào</option>'}</select>
          <span class="lms-badge blue">${st.classes.length} lớp đang theo học</span>
        </div>
      </div>`;

    const tabs = [
      ["join", '<i class="bi bi-door-open-fill me-1"></i> Tham gia lớp'],
      ["materials", '<i class="bi bi-journal-bookmark-fill me-1"></i> Bài giảng & Đề cương'],
      ["roadmaps", '<i class="bi bi-compass-fill me-1"></i> Lộ trình học'],
      ["assignments", '<i class="bi bi-clipboard2-check-fill me-1"></i> Bài tập'],
      ["exams", '<i class="bi bi-stopwatch-fill me-1"></i> Bài kiểm tra'],
      ["grades", '<i class="bi bi-bar-chart-fill me-1"></i> Bảng điểm thang 10'],
      ["chatbot", '<i class="bi bi-robot me-1"></i> Chatbot Học tập'],
    ];
    const tabsHtml = `<div class="lms-tabs">${tabs.map(([k, l]) =>
      `<button class="lms-tab-btn ${st.tab === k ? "active" : ""}" data-stutab="${k}">${l}</button>`
    ).join("")}</div>`;

    let body = "";

    if (st.tab === "join") {
      const lr = st.lookupResult;
      const statusBadge = (s) => {
        if (s === "member" || s === "approved") return '<span class="lms-badge green"><i class="bi bi-check-circle-fill me-1"></i> Đã tham gia</span>';
        if (s === "pending") return '<span class="lms-badge amber"><i class="bi bi-hourglass-split me-1"></i> Đang chờ duyệt</span>';
        if (s === "rejected") return '<span class="lms-badge red"><i class="bi bi-x-circle-fill me-1"></i> Đã từ chối</span>';
        return '<span class="lms-badge gray">Chưa tham gia</span>';
      };

      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3><i class="bi bi-key-fill me-1"></i> Phương thức 1: Tham gia lớp bằng mã lớp</h3></div>
          <form id="stuLookupCodeForm" class="lms-toolbar">
            <input name="code" value="${escHtml(st.lookupCode)}" placeholder="Nhập mã lớp giảng viên cung cấp (VD: CSDL-K65-01)..." style="flex:1;min-width:220px;" required />
            <button type="submit" class="btn-solid-brown btn-sm"><i class="bi bi-search me-1"></i> Kiểm tra mã lớp</button>
          </form>
          ${st.lookupError ? `<div class="lms-badge red" style="padding:8px 12px;">${escHtml(st.lookupError)}</div>` : ""}
          ${lr ? `
            <div class="lms-item-card" style="margin-top:10px;">
              <div class="lms-item-top">
                <div><strong>[${escHtml(lr.code)}] ${escHtml(lr.name)}</strong> <span class="lms-badge blue">${escHtml(lr.subject)}</span></div>
                ${lr.alreadyMember ? '<span class="lms-badge green">Bạn đã ở trong lớp này</span>' : `<button class="btn-solid-brown btn-sm" id="stuConfirmJoinCodeBtn" data-code="${escHtml(lr.code)}"><i class="bi bi-check2-circle me-1"></i> Xác nhận tham gia lớp</button>`}
              </div>
              <div>Giảng viên phụ trách: <strong>${escHtml(lr.lecturerName || lr.lecturerUsername)}</strong> · Sĩ số: ${lr.studentCount} SV</div>
              <div>${escHtml(lr.description || "Không có mô tả thêm.")}</div>
            </div>` : ""}
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3><i class="bi bi-send-plus-fill me-1"></i> Phương thức 2: Xin tham gia lớp (khi chưa có mã lớp)</h3></div>
          <form id="stuDiscoverForm" class="lms-toolbar">
            <input name="q" value="${escHtml(st.discoverQuery)}" placeholder="Tìm theo tên lớp, môn học hoặc tên giảng viên..." style="flex:1;min-width:220px;" />
            <button type="submit" class="btn-outline-brown btn-sm"><i class="bi bi-search me-1"></i> Tìm kiếm lớp</button>
          </form>
          <div class="lms-item-list">
            ${(st.discoverClasses || []).map((c) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <div>
                    <strong>${escHtml(c.name)}</strong>
                    <span class="lms-badge blue">${escHtml(c.subject)}</span>
                    ${statusBadge(c.requestStatus)}
                  </div>
                  <div class="lms-actions">
                    ${c.isMember
                      ? '<span class="lms-badge green">Đã thuộc lớp</span>'
                      : c.requestStatus === "pending"
                        ? '<span class="lms-badge amber">Đang chờ giảng viên duyệt</span>'
                        : !c.allowJoinRequests
                          ? '<span class="lms-badge gray">Lớp không nhận yêu cầu</span>'
                          : `<button class="btn-solid-brown btn-sm stu-req-join-btn" data-cid="${escHtml(c.id)}" data-name="${escHtml(c.name)}"><i class="bi bi-person-plus-fill me-1"></i> Xin tham gia</button>`}
                  </div>
                </div>
                <div>Giảng viên: <strong>${escHtml(c.lecturerName || c.lecturerUsername)}</strong> · Học kỳ: ${escHtml(c.semester)} · ${c.studentCount} SV</div>
                <div style="color:#6B4A2D;">${escHtml(c.description || "")}</div>
              </div>`).join("") || '<div class="lms-empty">Hiện chưa có lớp học nào đang mở trên hệ thống. Hãy liên hệ giảng viên để tạo lớp hoặc cung cấp mã lớp.</div>'}
          </div>
        </div>

        <div class="lms-card">
          <div class="lms-card-head"><h3><i class="bi bi-list-check me-1"></i> Theo dõi trạng thái yêu cầu xin tham gia của bạn</h3></div>
          <div class="lms-table-wrap">
            <table class="lms-table">
              <thead><tr><th>Lớp học</th><th>Giảng viên</th><th>Thời gian gửi</th><th>Trạng thái</th></tr></thead>
              <tbody>
                ${(st.myJoinRequests || []).map((r) => `
                  <tr>
                    <td><strong>${escHtml(r.className)}</strong></td>
                    <td>${escHtml(r.lecturerName || r.lecturerUsername)}</td>
                    <td>${LMS.fmtDate(r.createdAt)}</td>
                    <td>${statusBadge(r.status)}</td>
                  </tr>`).join("") || '<tr><td colspan="4" class="lms-empty">Bạn chưa gửi yêu cầu xin tham gia lớp nào.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>`;
    } else if (st.tab === "chatbot") {
      body = `
        <div class="lms-chatbot-wrap">
          <div class="lms-card">
            <div class="lms-card-head"><h3>🌐 Nguồn tài liệu Chatbot</h3></div>
            <p style="font-size:0.84rem;color:#7D5A3C;margin-top:0;">Chatbot tự động ưu tiên bài giảng &amp; đề cương của lớp bạn, giáo trình BNQ và các URL tài liệu công khai được phép (có bảo vệ chống SSRF).</p>
            <form id="stuAddSourceForm" class="lms-form-grid" style="grid-template-columns:1fr;">
              <div class="lms-field"><label>Tiêu đề nguồn</label><input name="title" placeholder="VD: Tài liệu SQL W3Schools" /></div>
              <div class="lms-field"><label>URL công khai (http/https) *</label><input name="url" type="url" required placeholder="https://..." /></div>
              <button type="submit" class="btn-solid-brown btn-sm">➕ Kết nối nguồn URL</button>
            </form>
            <div class="lms-item-list" style="margin-top:12px;">
              ${st.chatSources.map((s) => `
                <div class="lms-item-card" style="padding:10px;">
                  <strong>${escHtml(s.title)}</strong>
                  <small style="word-break:break-all;">${escHtml(s.url)}</small>
                  <small>${s.cachedChars || 0} ký tự đã đồng bộ</small>
                  <button class="btn-outline-brown btn-sm stu-del-src" data-id="${escHtml(s.id)}">Xóa nguồn</button>
                </div>`).join("") || '<div class="lms-empty">Chưa thêm URL ngoài nào (vẫn đang dùng học liệu lớp &amp; BNQ).</div>'}
            </div>
          </div>

          <div class="lms-card" style="display:flex;flex-direction:column;gap:12px;">
            <div class="lms-card-head">
              <h3>🤖 Trợ lý Học tập Riêng tư</h3>
              <span class="lms-badge green">🔒 Hội thoại riêng tư của bạn</span>
            </div>
            <div id="stuChatFeed" class="lms-chat-feed">
              ${st.chatHistory.map((m) => `
                <div class="lms-chat-msg ${m.role === "user" ? "user" : "assistant"}">
                  <div>${escHtml(m.content)}</div>
                  ${(m.sources || []).length ? `<div class="lms-chat-sources"><strong>Nguồn trích dẫn:</strong> ${m.sources.map((s) => escHtml(s.label)).join(" · ")}</div>` : ""}
                </div>`).join("") || '<div class="lms-empty">Hãy đặt câu hỏi về bài giảng, đề cương, SQL, mô hình ER, hoặc dán kèm 1 URL tài liệu để Chatbot tra cứu!</div>'}
            </div>
            <div id="chatReview"></div>
            <form id="stuChatAskForm" style="display:flex;flex-direction:column;gap:8px;">
              <input name="sourceUrl" type="url" class="cream-input" placeholder="(Tùy chọn) Dán trực tiếp 1 URL bài viết/tài liệu để hỏi ngay..." />
              <div style="display:flex;gap:8px;">
                <input name="question" class="cream-input" style="flex:1;" required placeholder="Nhập câu hỏi học tập của bạn..." autocomplete="off" />
                <button type="submit" class="btn-solid-brown" ${st.chatSending ? "disabled" : ""}>${st.chatSending ? "Đang tra cứu..." : "Gửi câu hỏi"}</button>
              </div>
            </form>
          </div>
        </div>`;
    } else if (!st.activeClassId) {
      body = '<div class="lms-empty">Bạn chưa thuộc lớp học nào. Hãy chuyển sang tab <strong>Tham gia lớp</strong> để nhập mã lớp hoặc gửi yêu cầu <strong>Xin tham gia</strong> tới giảng viên!</div>';
    } else if (st.tab === "materials") {
      body = `
        <div class="lms-card">
          <div class="lms-card-head"><h3>📚 Bài giảng của lớp (${st.lectures.length})</h3></div>
          <div class="lms-item-list">
            ${st.lectures.map((l) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <strong>${escHtml(l.title)}</strong>
                  ${l.hasFile ? `<button class="btn-outline-brown btn-sm stu-dl-lec" data-id="${escHtml(l.id)}" data-fn="${escHtml(l.fileName)}">⬇️ ${escHtml(l.fileName)}</button>` : ""}
                </div>
                <div style="color:#6B4A2D;">${escHtml(l.description || "")}</div>
                <div style="white-space:pre-wrap;background:#fff;padding:12px;border-radius:10px;border:1px solid #EFE0C6;">${escHtml(l.contentMd || "")}</div>
              </div>`).join("") || '<div class="lms-empty">Giảng viên chưa đăng bài giảng cho lớp này.</div>'}
          </div>
        </div>
        <div class="lms-card">
          <div class="lms-card-head"><h3>📄 Đề cương ôn tập (${st.materials.length})</h3></div>
          <div class="lms-item-list">
            ${st.materials.map((m) => `
              <div class="lms-item-card">
                <div class="lms-item-top">
                  <strong>${escHtml(m.title)}</strong>
                  ${m.hasFile ? `<button class="btn-outline-brown btn-sm stu-dl-mat" data-id="${escHtml(m.id)}" data-fn="${escHtml(m.fileName)}">⬇️ Tải ${escHtml(m.fileName)}</button>` : ""}
                </div>
                <div style="white-space:pre-wrap;">${escHtml(m.contentMd || m.description || "")}</div>
              </div>`).join("") || '<div class="lms-empty">Chưa có đề cương ôn tập.</div>'}
          </div>
        </div>`;
    } else if (st.tab === "roadmaps") {
      body = st.roadmaps.map((r) => {
        const doneSet = new Set(r.completedItems || []);
        return `
          <div class="lms-card">
            <div class="lms-card-head">
              <h3>🧭 ${escHtml(r.title)}</h3>
              <span class="lms-badge green">Hoàn thành: ${r.progressPercent ?? 0}%</span>
            </div>
            <p style="margin-top:0;color:#7D5A3C;">${escHtml(r.description || "")}</p>
            <div class="lms-item-list">
              ${(r.chapters || []).map((c) => `
                <div class="lms-item-card">
                  <strong>${escHtml(c.title)}</strong>
                  ${(c.items || []).map((it) => `
                    <label style="display:flex;align-items:center;gap:8px;cursor:pointer;">
                      <input type="checkbox" class="stu-rm-chk" data-rm="${escHtml(r.id)}" data-item="${escHtml(it.id)}" ${doneSet.has(it.id) ? "checked" : ""} />
                      <span>${escHtml(it.title)}</span>
                    </label>`).join("")}
                </div>`).join("")}
            </div>
          </div>`;
      }).join("") || '<div class="lms-empty">Giảng viên chưa thiết lập lộ trình cho lớp này.</div>';
    } else if (st.tab === "assignments") {
      body = `
        <div class="lms-item-list">
          ${st.assignments.map((a) => {
            const sub = a.mySubmission;
            const pastDue = a.dueAt > 0 && a.serverTime > a.dueAt;
            const blocked = pastDue && a.latePolicy === "block";
            return `
              <div class="lms-card">
                <div class="lms-card-head">
                  <h3>📝 ${escHtml(a.title)}</h3>
                  <div class="lms-actions">
                    <span class="lms-badge ${pastDue ? "red" : "green"}">Hạn nộp: ${LMS.fmtDate(a.dueAt)}</span>
                    <span class="lms-badge amber">${a.latePolicy === "block" ? "Không nhận sau hạn" : a.latePolicy === "zero" ? "Trễ không tính điểm" : `Trễ trừ ${a.latePenaltyPercent}%`}</span>
                  </div>
                </div>
                <p style="white-space:pre-wrap;">${escHtml(a.description || "")}</p>
                ${a.hasAttachment ? `<button class="btn-outline-brown btn-sm stu-dl-asg" data-id="${escHtml(a.id)}" data-fn="${escHtml(a.attachmentName)}">⬇️ Tải đề bài (${escHtml(a.attachmentName)})</button>` : ""}
                ${sub ? `
                  <div class="lms-formula-box" style="margin-top:10px;">
                    <strong>Trạng thái bài nộp:</strong> ${escHtml(sub.status)} (${sub.isLate ? "Nộp trễ" : "Đúng hạn"} lúc ${LMS.fmtDate(sub.submittedAt)})
                    ${sub.isPublished && sub.finalScore != null ? `<br/><strong>🎯 Điểm chính thức: ${sub.finalScore}/${a.maxScore}</strong>` : ""}
                    ${sub.feedback ? `<br/><strong>Nhận xét GV:</strong> ${escHtml(sub.feedback)}` : ""}
                    ${sub.errorNotes ? `<br/><strong>Ghi chú lỗi sai:</strong> ${escHtml(sub.errorNotes)}` : ""}
                  </div>` : ""}
                ${(!sub || sub.status === "returned" || sub.allowResubmit) && !blocked ? `
                  <form class="stu-sub-form lms-form-grid" data-asgid="${escHtml(a.id)}" style="margin-top:12px;">
                    <div class="lms-field" style="grid-column:1/-1;"><label>Nội dung bài làm</label><textarea name="answerText" rows="3" placeholder="Nhập lời giải SQL hoặc bài làm của bạn...">${escHtml(sub?.answerText || "")}</textarea></div>
                    <div class="lms-field"><label>Liên kết bài làm (tùy chọn)</label><input name="answerUrl" type="url" value="${escHtml(sub?.answerUrl || "")}" placeholder="https://..." /></div>
                    <div class="lms-field"><label>Đính kèm tệp (tối đa 5MB)</label><input type="file" class="stu-sub-file" /></div>
                    <div><button type="submit" class="btn-solid-brown">📤 ${sub ? "Nộp lại bài" : "Nộp bài tập"}</button></div>
                  </form>` : blocked && !sub ? '<div class="lms-badge red" style="margin-top:10px;">⛔ Đã quá hạn nộp (giờ máy chủ) — bài tập này không cho phép nộp trễ.</div>' : ""}
              </div>`;
          }).join("") || '<div class="lms-empty">Chưa có bài tập nào được giao trong lớp này.</div>'}
        </div>`;
    } else if (st.tab === "exams") {
      if (st.activeExam) {
        const ae = st.activeExam;
        body = `
          <div class="lms-card">
            <div class="lms-exam-banner">
              <div><strong>🛡️ Lưu ý tính trung thực:</strong> Hệ thống ghi nhận sự kiện chuyển tab, rời trang hoặc tải lại trang trong quá trình làm bài để giảng viên tham khảo (không truy cập camera/microphone).</div>
              <div style="font-size:1.15rem;font-weight:800;" id="stuExamTimer">⏳ --:--</div>
            </div>
            <h3 style="margin-top:14px;">${escHtml(ae.exam.title)}</h3>
            <form id="stuExamSubmitForm" class="lms-item-list">
              ${(ae.questions || []).map((q, idx) => `
                <div class="lms-item-card">
                  <div><strong>Câu ${idx + 1} (${q.points} điểm):</strong> ${escHtml(q.prompt)}</div>
                  ${q.qType === "single" ? (q.options || []).map((opt, oi) => `
                    <label style="display:flex;gap:8px;align-items:center;"><input type="radio" name="q_${escHtml(q.id)}" value="${oi}" /> ${escHtml(opt)}</label>
                  `).join("") : q.qType === "multi" ? (q.options || []).map((opt, oi) => `
                    <label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" name="q_${escHtml(q.id)}" value="${oi}" /> ${escHtml(opt)}</label>
                  `).join("") : `<textarea name="q_${escHtml(q.id)}" rows="4" class="cream-textarea" placeholder="Nhập câu trả lời tự luận..."></textarea>`}
                </div>`).join("")}
              <div class="lms-actions">
                <button type="submit" class="btn-solid-brown">✅ Nộp bài kiểm tra</button>
              </div>
            </form>
          </div>`;
      } else {
        body = `
          <div class="lms-item-list">
            ${st.exams.map((e) => {
              const sub = e.mySubmission;
              return `
                <div class="lms-card">
                  <div class="lms-card-head">
                    <h3>⏱️ ${escHtml(e.title)}</h3>
                    <span class="lms-badge blue">${e.durationMinutes} phút · ${e.questionCount} câu · Thang ${e.maxScore}</span>
                  </div>
                  <p>${escHtml(e.description || "")}</p>
                  <small>Mở: ${LMS.fmtDate(e.openAt)} · Đóng: ${LMS.fmtDate(e.closeAt)}</small>
                  <div style="margin-top:10px;">
                    ${sub && sub.status !== "in_progress"
                      ? `<div class="lms-formula-box">Trạng thái: <strong>${escHtml(sub.status)}</strong> · ${sub.isPublished ? `Tổng điểm: <strong>${sub.totalScore}/${e.maxScore}</strong> (Trắc nghiệm: ${sub.autoScore}, Tự luận: ${sub.manualScore})` : "Đang chờ giảng viên chấm phần tự luận & công bố điểm."} ${sub.feedback ? `<br/>Nhận xét: ${escHtml(sub.feedback)}` : ""}</div>`
                      : `<button class="btn-solid-brown stu-start-exam" data-id="${escHtml(e.id)}">▶️ ${sub ? "Tiếp tục làm bài" : "Bắt đầu làm bài kiểm tra"}</button>`}
                  </div>
                </div>`;
            }).join("") || '<div class="lms-empty">Chưa có bài kiểm tra nào trong lớp này.</div>'}
          </div>`;
      }
    } else if (st.tab === "grades") {
      const g = st.grade;
      if (!g) {
        body = '<div class="lms-empty">Chưa có dữ liệu điểm cho lớp này.</div>';
      } else {
        const c = g.components || {};
        const aSt = g.assignmentStats || {};
        body = `
          <div class="lms-formula-box">
            <strong>📐 Công thức tính điểm công khai (Thang 10):</strong><br/>
            ${escHtml(g.formulaText)}
          </div>
          <div class="lms-kpi-grid">
            <div class="lms-kpi-card ${g.eligible ? "" : "warn"}">
              <span>Điểm tổng kết</span>
              <strong>${g.finalScore != null ? `${g.finalScore} / 10` : "Chưa đủ ĐK"}</strong>
              <small>${escHtml(g.statusLabel)}</small>
            </div>
            <div class="lms-kpi-card"><span>Điểm bài tập (${g.weights?.assignment}%)</span><strong>${c.assignmentScore ?? "—"}</strong></div>
            <div class="lms-kpi-card"><span>Điểm lý thuyết (${g.weights?.theory}%)</span><strong>${c.theoryScore ?? "—"}</strong></div>
            <div class="lms-kpi-card"><span>Tiến độ lộ trình (${g.weights?.progress}%)</span><strong>${c.progressScore ?? 0}</strong><small>${c.progressPercent ?? 0}% (${c.roadmapDoneItems}/${c.roadmapTotalItems})</small></div>
            <div class="lms-kpi-card"><span>Mức độ tham gia (${g.weights?.participation}%)</span><strong>${c.participationScore ?? 0}</strong><small>${c.activeMinutes30d ?? 0} phút hoạt động (30 ngày)</small></div>
          </div>
          <div class="lms-card">
            <div class="lms-card-head"><h3>📋 Thống kê bài tập</h3></div>
            <div class="lms-actions">
              <span class="lms-badge blue">Tổng giao: ${aSt.totalAssigned ?? 0}</span>
              <span class="lms-badge green">Đã nộp: ${aSt.submittedCount ?? 0}</span>
              <span class="lms-badge gray">Chưa nộp: ${aSt.unsubmittedCount ?? 0}</span>
              <span class="lms-badge green">Đúng hạn: ${aSt.onTimeCount ?? 0}</span>
              <span class="lms-badge amber">Nộp trễ: ${aSt.lateCount ?? 0}</span>
              <span class="lms-badge blue">Đã chấm: ${aSt.gradedCount ?? 0}</span>
            </div>
            <div class="lms-table-wrap" style="margin-top:12px;">
              <table class="lms-table">
                <thead><tr><th>Bài tập</th><th>Trạng thái</th><th>Hạn nộp</th><th>Điểm quy đổi (10)</th></tr></thead>
                <tbody>
                  ${(g.assignments || []).map((a) => `
                    <tr>
                      <td>${escHtml(a.title)}</td>
                      <td><span class="lms-badge ${a.status === "graded" ? "green" : a.submitted ? "blue" : "gray"}">${escHtml(a.status)}</span>${a.lateExcluded ? ' <span class="lms-badge red">Loại do nộp trễ</span>' : ""}</td>
                      <td>${LMS.fmtDate(a.dueAt)}</td>
                      <td>${a.score10 != null ? `<strong>${a.score10}</strong>` : "—"}</td>
                    </tr>`).join("") || '<tr><td colspan="4" class="lms-empty">Chưa có bài tập.</td></tr>'}
                </tbody>
              </table>
            </div>
          </div>`;
      }
    }

    root.innerHTML = selectorHtml + tabsHtml + body;
    bindStudentEvents(root);
  }

  function bindStudentEvents(root) {
    $("#stuClassSel", root)?.addEventListener("change", async (e) => {
      st.activeClassId = e.target.value;
      await loadActiveTab();
      renderStudentUI();
    });
    root.querySelectorAll("[data-stutab]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (st.activeExam && !confirm("Bạn đang làm bài kiểm tra. Chuyển tab sẽ rời trang kiểm tra?")) return;
        st.tab = btn.dataset.stutab;
        await loadActiveTab();
        renderStudentUI();
      });
    });

    $("#stuLookupCodeForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const code = String(new FormData(e.target).get("code") || "").trim();
      st.lookupCode = code;
      st.lookupResult = null;
      st.lookupError = "";
      const res = await LMS.api(`/api/lms/classes/lookup?code=${encodeURIComponent(code)}`);
      if (!res.ok) st.lookupError = res.error || "Mã lớp không hợp lệ.";
      else st.lookupResult = res.class;
      renderStudentUI();
    });
    $("#stuConfirmJoinCodeBtn", root)?.addEventListener("click", async (e) => {
      const code = e.currentTarget.dataset.code;
      const res = await LMS.api("/api/lms/classes/join-by-code", "POST", { code });
      if (!res.ok) return showToast(res.error || "Không thể tham gia lớp.");
      showToast(`Đã tham gia lớp "${res.className}" thành công!`);
      st.lookupResult = null;
      st.lookupCode = "";
      st.activeClassId = res.classId;
      await loadActiveTab();
      renderStudentUI();
    });
    $("#stuDiscoverForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      st.discoverQuery = String(new FormData(e.target).get("q") || "").trim();
      await loadActiveTab();
      renderStudentUI();
    });
    root.querySelectorAll(".stu-req-join-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const msg = prompt(`Gửi lời nhắn xin tham gia lớp "${btn.dataset.name}" (tùy chọn):`, "Em xin phép tham gia lớp học ạ.") ?? "";
        const res = await LMS.api("/api/lms/classes/join-requests/create", "POST", {
          classId: btn.dataset.cid, message: msg,
        });
        if (!res.ok) return showToast(res.error || "Không thể gửi yêu cầu.");
        showToast("Đã gửi yêu cầu xin tham gia lớp tới giảng viên!");
        await loadActiveTab();
        renderStudentUI();
      });
    });

    root.querySelectorAll(".stu-dl-lec").forEach((b) => b.addEventListener("click", () => LMS.downloadAuthFile(`/api/lms/lectures/download?id=${encodeURIComponent(b.dataset.id)}`, b.dataset.fn)));
    root.querySelectorAll(".stu-dl-mat").forEach((b) => b.addEventListener("click", () => LMS.downloadAuthFile(`/api/lms/materials/download?id=${encodeURIComponent(b.dataset.id)}`, b.dataset.fn)));
    root.querySelectorAll(".stu-dl-asg").forEach((b) => b.addEventListener("click", () => LMS.downloadAuthFile(`/api/lms/assignments/attachment?id=${encodeURIComponent(b.dataset.id)}`, b.dataset.fn)));

    root.querySelectorAll(".stu-rm-chk").forEach((chk) => {
      chk.addEventListener("change", async () => {
        const res = await LMS.api("/api/lms/roadmaps/progress", "POST", {
          roadmapId: chk.dataset.rm, itemId: chk.dataset.item,
        });
        if (res.ok) { await loadActiveTab(); renderStudentUI(); }
      });
    });

    root.querySelectorAll(".stu-sub-form").forEach((f) => {
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(f);
        const file = f.querySelector(".stu-sub-file")?.files?.[0];
        const fobj = await LMS.readFileBase64(file);
        const res = await LMS.api("/api/lms/assignments/submit", "POST", {
          assignmentId: f.dataset.asgid,
          answerText: fd.get("answerText"),
          answerUrl: fd.get("answerUrl"),
          fileName: fobj.fileName,
          fileBase64: fobj.fileBase64,
        });
        if (!res.ok) return showToast(res.error || "Không thể nộp bài.");
        showToast(res.message || "Đã nộp bài tập thành công!");
        await loadActiveTab(); renderStudentUI();
      });
    });

    root.querySelectorAll(".stu-start-exam").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const examId = btn.dataset.id;
        const startRes = await LMS.api("/api/lms/exams/start", "POST", { examId });
        if (!startRes.ok) return showToast(startRes.error || "Không thể bắt đầu bài kiểm tra.");
        const detRes = await LMS.api(`/api/lms/exams/detail?examId=${encodeURIComponent(examId)}`);
        if (!detRes.ok) return showToast(detRes.error || "Không tải được đề kiểm tra.");

        cleanupExamMonitors();
        const visHandler = () => {
          if (document.visibilityState === "hidden" && st.activeExam) {
            LMS.api("/api/lms/exams/event", "POST", {
              examId, submissionId: startRes.submissionId,
              eventType: "tab_switch", detail: "Chuyển sang tab hoặc cửa sổ khác trong khi làm bài.",
            });
          }
        };
        const blurHandler = () => {
          if (st.activeExam) {
            LMS.api("/api/lms/exams/event", "POST", {
              examId, submissionId: startRes.submissionId,
              eventType: "page_leave", detail: "Cửa sổ làm bài mất tiêu điểm (blur).",
            });
          }
        };
        document.addEventListener("visibilitychange", visHandler);
        window.addEventListener("blur", blurHandler);

        const offsetSec = Math.floor(Date.now() / 1000) - Number(startRes.serverTime || Math.floor(Date.now() / 1000));
        st.activeExam = {
          exam: detRes.exam, questions: detRes.questions || [],
          submissionId: startRes.submissionId, deadlineAt: startRes.deadlineAt,
          visHandler, blurHandler, timerId: null,
        };
        renderStudentUI();

        st.activeExam.timerId = setInterval(() => {
          const rem = st.activeExam.deadlineAt - (Math.floor(Date.now() / 1000) - offsetSec);
          const el = $("#stuExamTimer");
          if (rem <= 0) {
            if (el) el.textContent = "⏳ 00:00 (Hết giờ)";
            $("#stuExamSubmitForm")?.requestSubmit();
            return;
          }
          const mm = String(Math.floor(rem / 60)).padStart(2, "0");
          const ss = String(rem % 60).padStart(2, "0");
          if (el) el.textContent = `⏳ ${mm}:${ss}`;
        }, 1000);
      });
    });

    $("#stuExamSubmitForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!st.activeExam) return;
      const answers = {};
      for (const q of st.activeExam.questions) {
        if (q.qType === "single") {
          const checked = root.querySelector(`input[name="q_${q.id}"]:checked`);
          if (checked) answers[q.id] = Number(checked.value);
        } else if (q.qType === "multi") {
          answers[q.id] = [...root.querySelectorAll(`input[name="q_${q.id}"]:checked`)].map((i) => Number(i.value));
        } else {
          answers[q.id] = root.querySelector(`textarea[name="q_${q.id}"]`)?.value || "";
        }
      }
      const examId = st.activeExam.exam.id;
      cleanupExamMonitors();
      st.activeExam = null;
      const res = await LMS.api("/api/lms/exams/submit", "POST", { examId, answers });
      if (!res.ok) return showToast(res.error || "Lỗi nộp bài kiểm tra.");
      showToast(res.hasEssay ? `Đã nộp bài! Điểm trắc nghiệm: ${res.autoScore} (chờ GV chấm tự luận).` : `Đã nộp và chấm tự động: ${res.autoScore} điểm!`);
      await loadActiveTab(); renderStudentUI();
    });

    $("#stuAddSourceForm", root)?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      showToast("Đang kiểm tra bảo mật SSRF và tải nội dung từ URL...");
      const res = await LMS.api("/api/chatbot/sources/add", "POST", {
        classId: st.activeClassId || "", title: fd.get("title"), url: fd.get("url"),
      });
      if (!res.ok) return showToast(res.error || "Không thể kết nối nguồn URL.");
      showToast(`Đã kết nối nguồn "${res.title}" (${res.cachedChars} ký tự)!`);
      await loadActiveTab(); renderStudentUI();
    });
    root.querySelectorAll(".stu-del-src").forEach((b) => b.addEventListener("click", async () => {
      if (!confirm("Xóa nguồn học liệu này?")) return;
      await LMS.api("/api/chatbot/sources/delete", "POST", { id: b.dataset.id });
      await loadActiveTab(); renderStudentUI();
    }));

    const form = $("#stuChatAskForm", root);
    if (!form) return;
    const review = $("#chatReview", root);
    const classId = st.activeClassId || "";
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const question = form.elements.question.value.trim();
      const sourceUrl = form.elements.sourceUrl.value.trim();
      if (!question || question.length > 4000) return showToast("Nhập câu hỏi từ 1 đến 4.000 ký tự.");
      if (st.chatSending) return;
      st.chatSending = true;
      const submit = form.querySelector("button");
      submit.disabled = true;
      review.textContent = "Đang tra cứu học liệu…";
      const res = await LMS.api("/api/chatbot/ask", "POST", {
        classId: st.activeClassId || "", question, sourceUrl, preview: true,
      });
      st.chatSending = false;
      submit.disabled = false;
      if (!res.ok || !res.reply?.trim()) {
        review.textContent = res.error || "Trợ giảng chưa có phản hồi. Hãy thử lại.";
        return;
      }
      review.innerHTML = `<strong></strong><p></p>
        <textarea class="cream-input" rows="9" aria-label="Đề xuất và giải thích" readonly></textarea>
        <div class="study-controls"><button>Chấp nhận và lưu</button><button>Chỉnh sửa</button><button>Từ chối</button></div>`;
      review.querySelector("strong").textContent = question;
      review.querySelector("p").textContent = [res.urlError, ...(res.sources || []).map(source => source.label)].filter(Boolean).join(" · ");
      const answer = review.querySelector("textarea");
      answer.value = res.reply;
      const [accept, edit, reject] = review.querySelectorAll("button");
      edit.onclick = () => {
        answer.readOnly = false;
        answer.focus();
        accept.textContent = "Lưu bản sửa";
      };
      reject.onclick = () => review.replaceChildren();
      accept.onclick = async () => {
        const reply = answer.value.trim();
        if (!reply) return showToast("Nội dung đang trống.");
        accept.disabled = edit.disabled = reject.disabled = submit.disabled = true;
        answer.readOnly = true;
        const saved = await LMS.api("/api/chatbot/save", "POST", { classId, question, reply, sources: res.sources });
        accept.disabled = edit.disabled = reject.disabled = submit.disabled = false;
        if (!saved.ok) return showToast(saved.error || "Không thể lưu hội thoại.");
        review.replaceChildren();
        showToast("Đã lưu vào hội thoại riêng tư.");
        if (!form.isConnected) return;
        await loadActiveTab();
        renderStudentUI();
        const feed = $("#stuChatFeed");
        if (feed) feed.scrollTop = feed.scrollHeight;
      };
    });
  }

  LMS.loadStudentApp = async function () {
    await loadActiveTab();
    renderStudentUI();
  };
})(window.BNQLms);
