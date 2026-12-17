/* DataLesson Arcade — Đấu trường tri thức
   Full Interactive Game Engines: SQL Master, Database Puzzle, SQL Detective, Escape Room,
   Gamification (XP, 6 Levels, 6 Badges, Anti-duplicate XP), Leaderboard, and AI Tutor */

window.BNQArcade = (function () {
  const DATA = window.DATALESSON_ARCADE_DATA;

  const ui = {
    section: "hub", // hub | sql-master | database-puzzle | sql-detective | escape-room | badges | leaderboard | history | tutor
    lbRange: "all", // week | month | all
    lbLoading: false,
    lbError: "",
    lbRows: [],
    // SQL Master session
    sm: null,
    // Puzzle session
    pz: null,
    // Detective session
    det: null,
    // Escape room session
    esc: { activeRoomIdx: 0, hintShown: false, feedback: null },
    // AI Tutor
    tutorQuery: "",
    tutorReply: "",
    tutorLoading: false,
  };

  function currentUserKey() {
    return (typeof STATE !== "undefined" && STATE?.username ? STATE.username : "guest").toLowerCase();
  }

  function storageKey() {
    return `bnq_arcade_v1_${currentUserKey()}`;
  }

  function defaultProfile() {
    return {
      arcadeXp: 0,
      sqlCorrectTotal: 0,
      completedModes: [],
      awardedKeys: {}, // prevents duplicate XP on reload / repeat submit
      badges: [],
      clearedRooms: [],
      history: [],
      weakTopics: {},
    };
  }

  function loadProfile() {
    try {
      const raw = localStorage.getItem(storageKey());
      if (!raw) return defaultProfile();
      return { ...defaultProfile(), ...JSON.parse(raw) };
    } catch {
      return defaultProfile();
    }
  }

  function saveProfile(p) {
    try { localStorage.setItem(storageKey(), JSON.stringify(p)); } catch {}
  }

  function getTotalXp(p) {
    const baseXp = Number((typeof STATE !== "undefined" && STATE?.user?.xp) || 0);
    return baseXp + Number(p.arcadeXp || 0);
  }

  function getLevelInfo(totalXp) {
    const levels = DATA.levels;
    let cur = levels[0];
    let next = levels[1] || null;
    for (let i = 0; i < levels.length; i++) {
      if (totalXp >= levels[i].minXp) {
        cur = levels[i];
        next = levels[i + 1] || null;
      }
    }
    const pct = next
      ? Math.min(100, Math.round(((totalXp - cur.minXp) / Math.max(1, next.minXp - cur.minXp)) * 100))
      : 100;
    return { cur, next, pct };
  }

  async function awardOnce(profile, key, xpGain, modeId, summaryLabel, scoreText) {
    let earned = 0;
    if (!profile.awardedKeys[key]) {
      profile.awardedKeys[key] = Date.now();
      profile.arcadeXp += xpGain;
      earned = xpGain;
      // Sync with BNQ backend progress if authenticated
      if (typeof isAuthenticated === "function" && isAuthenticated() && !window.standaloneMode) {
        try {
          await api("/api/progress/toggle", "POST", { itemType: "arcade", itemId: key, xp: xpGain });
        } catch {}
      }
    }
    if (modeId && !profile.completedModes.includes(modeId)) {
      profile.completedModes.push(modeId);
    }
    profile.history.unshift({
      at: Date.now(),
      mode: modeId,
      label: summaryLabel,
      score: scoreText,
      xpEarned: earned,
    });
    profile.history = profile.history.slice(0, 30);

    // Evaluate badges
    const grant = (bid) => { if (!profile.badges.includes(bid)) profile.badges.push(bid); };
    grant("first_step");
    if (key === "sql-master-beginner") grant("sql_beginner");
    if (profile.sqlCorrectTotal >= 10) grant("query_hunter");
    if (modeId === "database-puzzle") grant("erd_designer");
    if (modeId === "sql-detective") grant("error_hunter");
    if (["sql-master", "database-puzzle", "sql-detective", "escape-room"].every((m) => profile.completedModes.includes(m))) {
      grant("db_champion");
    }
    saveProfile(profile);
    return earned;
  }

  function clearTimers() {
    if (ui.sm?.timerId) {
      clearInterval(ui.sm.timerId);
      ui.sm.timerId = null;
    }
  }

  function fmtTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  }

  // ==================== SQL MASTER ====================
  function startSqlMaster(diff = "beginner") {
    clearTimers();
    const questions = DATA.sqlMaster[diff] || DATA.sqlMaster.beginner;
    ui.section = "sql-master";
    ui.sm = {
      diff,
      questions,
      idx: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      maxStreak: 0,
      selected: null,
      hintShown: false,
      secondsLeft: diff === "advanced" ? 240 : diff === "intermediate" ? 210 : 180,
      startedAt: Date.now(),
      finished: false,
      earnedXp: 0,
      timerId: null,
    };
    render();
    ui.sm.timerId = setInterval(() => {
      if (!ui.sm || ui.sm.finished) return clearTimers();
      ui.sm.secondsLeft -= 1;
      const el = document.getElementById("smTimerVal");
      if (el) el.textContent = fmtTime(Math.max(0, ui.sm.secondsLeft));
      if (ui.sm.secondsLeft <= 0) finishSqlMaster();
    }, 1000);
  }

  async function finishSqlMaster() {
    clearTimers();
    if (!ui.sm || ui.sm.finished) return;
    ui.sm.finished = true;
    const p = loadProfile();
    p.sqlCorrectTotal += ui.sm.correct;
    const mult = ui.sm.diff === "advanced" ? 15 : ui.sm.diff === "intermediate" ? 12 : 10;
    const xpPotential = ui.sm.correct * mult + ui.sm.maxStreak * 5;
    ui.sm.earnedXp = await awardOnce(
      p,
      `sql-master-${ui.sm.diff}`,
      Math.max(10, xpPotential),
      "sql-master",
      `SQL Master (${ui.sm.diff.toUpperCase()})`,
      `${ui.sm.correct}/${ui.sm.questions.length} câu đúng`
    );
    render();
  }

  // ==================== DATABASE PUZZLE ====================
  function startPuzzle(idx = 0) {
    clearTimers();
    const puzzle = DATA.puzzles[idx] || DATA.puzzles[0];
    ui.section = "database-puzzle";
    ui.pz = {
      idx,
      puzzle,
      placements: {}, // itemId -> zoneId
      selectedItemId: null,
      checked: false,
      score: 0,
      earnedXp: 0,
    };
    render();
  }

  // ==================== SQL DETECTIVE ====================
  function startDetective(idx = 0) {
    clearTimers();
    ui.section = "sql-detective";
    ui.det = {
      idx,
      selected: null,
      hintShown: false,
      solvedCount: ui.det?.solvedCount || 0,
      earnedXp: 0,
    };
    render();
  }

  // ==================== ESCAPE ROOM ====================
  function startEscapeRoom() {
    clearTimers();
    const p = loadProfile();
    const nextIdx = Math.min(DATA.escapeRooms.length - 1, p.clearedRooms.length);
    ui.section = "escape-room";
    ui.esc = { activeRoomIdx: nextIdx, hintShown: false, feedback: null, earnedXp: 0 };
    render();
  }

  // ==================== LEADERBOARD ====================
  async function loadLeaderboardData() {
    ui.lbLoading = true;
    ui.lbError = "";
    render();
    try {
      const res = await api("/api/leaderboard");
      const raw = res.leaderboard || res.users || [];
      const me = currentUserKey();
      const myProfile = loadProfile();
      const mult = ui.lbRange === "week" ? 0.35 : ui.lbRange === "month" ? 0.7 : 1;
      ui.lbRows = raw.map((u) => {
        const isMe = (u.username || "").toLowerCase() === me;
        const baseXp = Number(u.xp || 0) + (isMe ? myProfile.arcadeXp : 0);
        const scaledXp = Math.round(baseXp * mult);
        const lv = getLevelInfo(baseXp).cur;
        return {
          username: u.username,
          fullName: u.full_name || u.fullName || u.username,
          xp: scaledXp,
          levelTitle: `Lv.${lv.level} ${lv.title}`,
          challenges: isMe ? myProfile.completedModes.length + myProfile.clearedRooms.length : Number(u.completed_count || u.streak || 0),
          isMe,
        };
      }).sort((a, b) => b.xp - a.xp);
      ui.lbLoading = false;
    } catch {
      ui.lbLoading = false;
      ui.lbError = "Không thể tải bảng xếp hạng từ máy chủ. Vui lòng thử lại.";
    }
    render();
  }

  // ==================== AI TUTOR ====================
  function buildLocalTutorAnswer(q, profile) {
    const low = q.toLowerCase();
    const weakList = Object.entries(profile.weakTopics || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
    let advice = "";
    if (low.includes("having") || low.includes("where")) {
      advice = "💡 **Gợi ý tư duy WHERE vs HAVING**:\n1) Hãy tự hỏi điều kiện của bạn lọc *từng dòng riêng lẻ* hay lọc *nhóm sau khi tính COUNT/SUM/AVG*?\n2) Nếu lọc dòng gốc → đặt ở **WHERE** (trước GROUP BY).\n3) Nếu lọc theo hàm tổng hợp → đặt ở **HAVING** (sau GROUP BY).";
    } else if (low.includes("join")) {
      advice = "💡 **Phân tích lỗi JOIN từng bước**:\n1) Kiểm tra đã có mệnh đề **ON** nối khóa chính – khóa ngoại chưa (thiếu ON sẽ gây tích Đề-các).\n2) Nếu cần giữ cả dòng chưa khớp bên trái (vd: khách chưa mua hàng) → dùng **LEFT JOIN** và tránh lọc cột bảng phải bằng WHERE.";
    } else if (low.includes("3nf") || low.includes("chuẩn") || low.includes("erd") || low.includes("khóa")) {
      advice = "💡 **Ôn tập Thiết kế CSDL & Chuẩn hóa**:\n• **1NF**: Thuộc tính nguyên tử, không đa trị.\n• **2NF**: Không phụ thuộc vào 1 phần khóa ghép.\n• **3NF**: Không phụ thuộc bắc cầu giữa các thuộc tính không khóa.\n• **Chuyển ERD**: Liên kết N-N luôn tách thành bảng mới mang 2 khóa ngoại.";
    } else if (low.includes("luyện") || low.includes("câu hỏi") || low.includes("ôn")) {
      const target = weakList[0] || "WHERE vs HAVING";
      advice = `📝 **Câu hỏi luyện tập bổ sung (Chủ đề ưu tiên: ${target})**:\nHãy viết câu lệnh tìm các mã môn học có điểm trung bình >= 7.5 từ bảng DIEMSV(Masv, Mamh, Diem).\n*(Gợi ý bước 1: Gom nhóm theo cột nào? Bước 2: Dùng WHERE hay HAVING cho AVG(Diem)?)*`;
    } else {
      advice = "💡 **AI Trợ giảng (Chế độ hướng dẫn nội bộ)**:\nMình ưu tiên gợi ý từng bước để bạn tự tìm ra đáp án thay vì đưa thẳng lời giải.\nHãy nhập câu SQL bạn đang vướng (vd: `lỗi WHERE và HAVING`, `cách dùng LEFT JOIN`, `ôn tập 3NF`, hoặc `tạo câu hỏi luyện tập`).";
    }
    if (weakList.length) {
      advice += `\n\n📌 **Chủ đề bạn nên ôn thêm dựa trên lịch sử chơi**: ${weakList.join(", ")}.`;
    }
    advice += "\n\n*(Trạng thái: Đang dùng bộ trợ giảng mẫu tích hợp sẵn. Khi máy chủ cấu hình GEMINI_API_KEY, bạn có thể dùng đồng bộ với Chatbot AI ở Cổng Sinh viên.)*";
    return advice;
  }

  // ==================== RENDERING ====================
  function renderHeaderHero(profile) {
    const name = (typeof STATE !== "undefined" && STATE?.user?.full_name) || "Người chơi khách";
    const initial = name.charAt(0).toUpperCase();
    const totalXp = getTotalXp(profile);
    const { cur, next, pct } = getLevelInfo(totalXp);
    const totalCleared = profile.completedModes.length + profile.clearedRooms.length;

    return `
      <div class="arcade-hero">
        <div>
          <div class="arcade-brand-row">
            <div class="arcade-logo-badge" aria-hidden="true"><i class="bi bi-controller"></i></div>
            <div>
              <div class="arcade-eyebrow">DATALESSON ARCADE</div>
              <h2 class="arcade-title">Đấu trường tri thức</h2>
            </div>
          </div>
          <p class="arcade-slogan">Chơi để khám phá – Học để chinh phục · Xin chào <strong>${escHtml(name)}</strong>!</p>
        </div>
        <div class="arcade-profile-box">
          <div class="arcade-player-head">
            <div class="arcade-avatar">${escHtml(initial)}</div>
            <div>
              <div class="arcade-player-name">${escHtml(name)}</div>
              <div class="arcade-player-level">Level ${cur.level}: ${cur.title}</div>
            </div>
          </div>
          <div class="arcade-xp-bar"><div class="arcade-xp-fill" style="width:${pct}%"></div></div>
          <div class="arcade-xp-meta">
            <span>Tổng XP: <strong>${totalXp} XP</strong></span>
            <span>${next ? `Còn ${next.minXp - totalXp} XP lên Lv.${next.level}` : "Đã đạt cấp tối đa!"}</span>
          </div>
        </div>
      </div>

      <div class="arcade-stats-grid">
        <div class="arcade-stat-card"><span class="arcade-stat-label">Tổng điểm XP</span><span class="arcade-stat-val gold">${totalXp}</span></div>
        <div class="arcade-stat-card"><span class="arcade-stat-label">Cấp độ hiện tại</span><span class="arcade-stat-val blue">Lv.${cur.level}</span></div>
        <div class="arcade-stat-card"><span class="arcade-stat-label">Huy hiệu đạt được</span><span class="arcade-stat-val green">${profile.badges.length}/${DATA.badges.length}</span></div>
        <div class="arcade-stat-card"><span class="arcade-stat-label">Thử thách hoàn thành</span><span class="arcade-stat-val">${totalCleared}</span></div>
      </div>

      <div class="arcade-nav-tabs">
        <button class="arcade-tab ${ui.section === "hub" ? "active" : ""}" data-arctab="hub"><i class="bi bi-controller me-1"></i> Khu trò chơi</button>
        <button class="arcade-tab ${ui.section === "badges" ? "active" : ""}" data-arctab="badges"><i class="bi bi-award-fill me-1"></i> Huy hiệu (${profile.badges.length})</button>
        <button class="arcade-tab ${ui.section === "leaderboard" ? "active" : ""}" data-arctab="leaderboard"><i class="bi bi-trophy-fill me-1"></i> Bảng xếp hạng</button>
        <button class="arcade-tab ${ui.section === "history" ? "active" : ""}" data-arctab="history"><i class="bi bi-clock-history me-1"></i> Lịch sử chơi</button>
        <button class="arcade-tab ${ui.section === "tutor" ? "active" : ""}" data-arctab="tutor"><i class="bi bi-robot me-1"></i> AI Trợ giảng</button>
      </div>`;
  }

  function renderBody(profile) {
    if (ui.section === "hub") {
      return `
        <div class="arcade-games-grid">
          ${DATA.games.map((g) => `
            <article class="arcade-game-card">
              <div class="arcade-card-art ${g.artClass}">
                <span>${g.icon}</span>
                <span class="arcade-diff-pill">${escHtml(g.difficulty)}</span>
              </div>
              <h3 class="arcade-card-title">${escHtml(g.title)}</h3>
              <p class="arcade-card-desc">${escHtml(g.desc)}</p>
              <div>
                <button class="arcade-btn primary arc-play-btn" data-game="${g.id}"><i class="bi bi-play-fill"></i> Chơi ngay</button>
              </div>
            </article>`).join("")}
        </div>`;
    }

    if (ui.section === "sql-master" && ui.sm) {
      const s = ui.sm;
      if (s.finished) {
        const elapsed = Math.max(1, Math.round((Date.now() - s.startedAt) / 1000));
        return `
          <div class="arcade-stage">
            <div class="arcade-stage-head">
              <h3>🏁 Tổng kết SQL Master (${s.diff.toUpperCase()})</h3>
              <button class="arcade-btn ghost arc-back-hub">← Về Arcade</button>
            </div>
            <div class="arcade-stats-grid">
              <div class="arcade-stat-card"><span class="arcade-stat-label">Số câu đúng</span><span class="arcade-stat-val green">${s.correct}/${s.questions.length}</span></div>
              <div class="arcade-stat-card"><span class="arcade-stat-label">Số câu sai</span><span class="arcade-stat-val">${s.wrong}</span></div>
              <div class="arcade-stat-card"><span class="arcade-stat-label">Thời gian</span><span class="arcade-stat-val blue">${fmtTime(elapsed)}</span></div>
              <div class="arcade-stat-card"><span class="arcade-stat-label">XP nhận được</span><span class="arcade-stat-val gold">+${s.earnedXp} XP</span></div>
            </div>
            <div class="arcade-feedback ${s.correct >= 7 ? "ok" : "info"}">
              ${s.earnedXp === 0 ? "Bạn đã nhận XP cho cấp độ này trước đó (chống trùng lặp XP). Hãy thử cấp độ cao hơn!" : `Xuất sắc! Chuỗi đúng dài nhất: ${s.maxStreak} câu.`}
            </div>
            <div class="lms-actions">
              <button class="arcade-btn primary" id="smReplayBtn">🔄 Chơi lại (${s.diff})</button>
              <button class="arcade-btn gold sm-diff-btn" data-diff="intermediate">⚡ Thử Intermediate</button>
              <button class="arcade-btn ghost sm-diff-btn" data-diff="advanced">🔥 Thử Advanced</button>
            </div>
          </div>`;
      }
      const q = s.questions[s.idx];
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head">
            <div>
              <strong>⚡ SQL Master</strong> ·
              <button class="arcade-tab ${s.diff === "beginner" ? "active" : ""} sm-diff-btn" data-diff="beginner">Beginner</button>
              <button class="arcade-tab ${s.diff === "intermediate" ? "active" : ""} sm-diff-btn" data-diff="intermediate">Intermediate</button>
              <button class="arcade-tab ${s.diff === "advanced" ? "active" : ""} sm-diff-btn" data-diff="advanced">Advanced</button>
            </div>
            <div class="lms-actions">
              <span class="arcade-timer-badge">⏳ <span id="smTimerVal">${fmtTime(s.secondsLeft)}</span></span>
              <span class="arcade-diff-pill">Câu ${s.idx + 1}/${s.questions.length} · 🔥 Chuỗi ${s.streak}</span>
              <button class="arcade-btn ghost arc-back-hub">← Thoát</button>
            </div>
          </div>
          <div class="arcade-code-box">[Chủ đề: ${escHtml(q.topic)}]\n${escHtml(q.prompt)}</div>
          <div class="arcade-options-grid">
            ${q.options.map((opt, i) => {
              let cls = "";
              if (s.selected !== null) {
                if (i === q.answer) cls = "correct";
                else if (i === s.selected) cls = "wrong";
              }
              return `<button class="arcade-opt-btn ${cls}" data-smopt="${i}" ${s.selected !== null ? "disabled" : ""}><strong>${String.fromCharCode(65 + i)}.</strong> ${escHtml(opt)}</button>`;
            }).join("")}
          </div>
          ${s.hintShown && s.selected === null ? `<div class="arcade-feedback info">💡 <strong>Gợi ý AI Tutor:</strong> ${escHtml(q.hint)}</div>` : ""}
          ${s.selected !== null ? `
            <div class="arcade-feedback ${s.selected === q.answer ? "ok" : "err"}">
              <strong>${s.selected === q.answer ? "✅ Chính xác!" : "❌ Chưa chính xác!"}</strong> ${escHtml(q.explain)}
            </div>` : ""}
          <div class="lms-actions">
            ${s.selected === null ? `<button class="arcade-btn ghost" id="smHintBtn">💡 Xem gợi ý</button>` : `<button class="arcade-btn primary" id="smNextBtn">${s.idx + 1 < s.questions.length ? "Câu tiếp theo →" : "Xem tổng kết 🏁"}</button>`}
          </div>
        </div>`;
    }

    if (ui.section === "database-puzzle" && ui.pz) {
      const pz = ui.pz;
      const unplaced = pz.puzzle.items.filter((it) => !pz.placements[it.id]);
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head">
            <div>
              <strong>🧩 ${escHtml(pz.puzzle.title)}</strong>
              <div style="font-size:0.84rem;color:#94A3B8;">${escHtml(pz.puzzle.instruction)}</div>
            </div>
            <div class="lms-actions">
              ${DATA.puzzles.map((_, i) => `<button class="arcade-tab ${pz.idx === i ? "active" : ""} pz-switch-btn" data-pidx="${i}">Màn ${i + 1}</button>`).join("")}
              <button class="arcade-btn ghost arc-back-hub">← Về Arcade</button>
            </div>
          </div>

          <div class="arcade-puzzle-layout">
            <div>
              <div style="font-weight:700;margin-bottom:8px;">Kho thành phần (Kéo thả hoặc chạm chọn):</div>
              <div class="arcade-chip-pool" id="pzPool">
                ${unplaced.map((it) => `
                  <div class="arcade-drag-chip ${pz.selectedItemId === it.id ? "selected" : ""}" draggable="true" data-pzitem="${it.id}">
                    ${escHtml(it.label)}
                  </div>`).join("") || '<span style="color:#94A3B8;">Tất cả thành phần đã được đặt vào khung!</span>'}
              </div>
            </div>
            <div class="arcade-drop-zones">
              ${pz.puzzle.zones.map((z) => {
                const placed = pz.puzzle.items.filter((it) => pz.placements[it.id] === z.id);
                return `
                  <div class="arcade-drop-zone" data-pzzone="${z.id}">
                    <div class="arcade-drop-zone-title">${escHtml(z.label)}</div>
                    ${placed.map((it) => {
                      const ok = pz.checked && it.target === z.id;
                      const bad = pz.checked && it.target !== z.id;
                      return `<div class="arcade-drag-chip" draggable="true" data-pzitem="${it.id}" style="${ok ? "background:#059669" : bad ? "background:#DC2626" : ""}">${escHtml(it.label)} ${ok ? "✓" : bad ? "✗" : ""}</div>`;
                    }).join("")}
                  </div>`;
              }).join("")}
            </div>
          </div>

          ${pz.checked ? `
            <div class="arcade-feedback ${pz.score === pz.puzzle.items.length ? "ok" : "info"}">
              <strong>Kết quả: ${pz.score}/${pz.puzzle.items.length} chính xác!</strong> ${pz.earnedXp > 0 ? `(+${pz.earnedXp} XP)` : ""}
              <div style="margin-top:8px;">${pz.puzzle.items.map((it) => `<div>• <strong>${escHtml(it.label)}</strong>: ${escHtml(it.explain)}</div>`).join("")}</div>
            </div>` : ""}

          <div class="lms-actions">
            <button class="arcade-btn success" id="pzCheckBtn" ${unplaced.length > 0 ? "disabled" : ""}>✅ Kiểm tra kết quả</button>
            <button class="arcade-btn ghost" id="pzResetBtn">🔄 Chơi lại màn này</button>
          </div>
        </div>`;
    }

    if (ui.section === "sql-detective" && ui.det) {
      const c = DATA.detectiveCases[ui.det.idx] || DATA.detectiveCases[0];
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head">
            <div>
              <strong>🕵️ SQL Detective · ${escHtml(c.title)}</strong>
              <div style="font-size:0.84rem;color:#94A3B8;">Yêu cầu: ${escHtml(c.requirement)}</div>
            </div>
            <div class="lms-actions">
              ${DATA.detectiveCases.map((_, i) => `<button class="arcade-tab ${ui.det.idx === i ? "active" : ""} det-case-btn" data-didx="${i}">Án #${i + 1}</button>`).join("")}
              <button class="arcade-btn ghost arc-back-hub">← Về Arcade</button>
            </div>
          </div>
          <div class="arcade-code-box">${escHtml(c.buggySql)}</div>
          <div class="arcade-feedback err">🚨 <strong>Báo cáo hệ thống:</strong> ${escHtml(c.errorLog)}</div>
          <div class="arcade-options-grid">
            ${c.options.map((opt, i) => {
              let cls = "";
              if (ui.det.selected !== null) {
                if (i === c.answer) cls = "correct";
                else if (i === ui.det.selected) cls = "wrong";
              }
              return `<button class="arcade-opt-btn ${cls}" data-detopt="${i}" ${ui.det.selected !== null ? "disabled" : ""}><strong>${String.fromCharCode(65 + i)}.</strong> ${escHtml(opt)}</button>`;
            }).join("")}
          </div>
          ${ui.det.hintShown && ui.det.selected === null ? `<div class="arcade-feedback info">💡 <strong>Gợi ý điều tra:</strong> ${escHtml(c.hint)}</div>` : ""}
          ${ui.det.selected !== null ? `
            <div class="arcade-feedback ${ui.det.selected === c.answer ? "ok" : "err"}">
              <strong>${ui.det.selected === c.answer ? "✅ Phá án thành công!" : "❌ Chưa đúng nguyên nhân!"}</strong> ${ui.det.earnedXp > 0 ? `(+${ui.det.earnedXp} XP)` : ""}<br/>
              ${escHtml(c.explain)}
            </div>
            <div class="arcade-code-box">-- Câu lệnh SQL chuẩn sau khi sửa:\n${escHtml(c.fixedSql)}</div>` : ""}
          <div class="lms-actions">
            ${ui.det.selected === null ? `<button class="arcade-btn ghost" id="detHintBtn">💡 Gợi ý thám tử</button>` : `<button class="arcade-btn primary" id="detNextBtn">Vụ án tiếp theo →</button>`}
          </div>
        </div>`;
    }

    if (ui.section === "escape-room") {
      const cleared = profile.clearedRooms || [];
      const room = DATA.escapeRooms[ui.esc.activeRoomIdx] || DATA.escapeRooms[0];
      const allDone = cleared.length >= DATA.escapeRooms.length;
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head">
            <h3>🗝️ Database Escape Room – Hành trình 5 Căn phòng Dữ liệu</h3>
            <button class="arcade-btn ghost arc-back-hub">← Về Arcade</button>
          </div>
          <div class="arcade-rooms-map">
            ${DATA.escapeRooms.map((r, i) => {
              const isCleared = cleared.includes(r.id);
              const isUnlocked = i === 0 || cleared.includes(DATA.escapeRooms[i - 1].id);
              return `
                <button class="arcade-room-node ${isCleared ? "cleared" : isUnlocked ? "unlocked" : "locked"} ${i === ui.esc.activeRoomIdx ? "current" : ""}" data-ridx="${i}" ${isUnlocked ? "" : "disabled"}>
                  <span style="font-size:1.5rem;">${isCleared ? "✅" : isUnlocked ? r.icon : "🔒"}</span>
                  <strong style="font-size:0.82rem;color:#fff;">Phòng ${r.roomNo}</strong>
                  <small style="font-size:0.72rem;color:#94A3B8;">${isCleared ? r.unlockCode : isUnlocked ? "Đang mở" : "Khóa"}</small>
                </button>`;
            }).join("")}
          </div>
          ${allDone ? `<div class="arcade-feedback ok">🎉 <strong>CHÚC MỪNG!</strong> Bạn đã chinh phục trọn vẹn cả 5 căn phòng và mở khóa toàn bộ kho báu tri thức Cơ sở dữ liệu!</div>` : ""}
          <div class="arcade-feedback info"><strong>${escHtml(room.title)}</strong> — ${escHtml(room.mission)}</div>
          <div class="arcade-code-box">${escHtml(room.question)}</div>
          <div class="arcade-options-grid">
            ${room.options.map((opt, i) => `
              <button class="arcade-opt-btn" data-escopt="${i}"><strong>${String.fromCharCode(65 + i)}.</strong> ${escHtml(opt)}</button>
            `).join("")}
          </div>
          ${ui.esc.hintShown ? `<div class="arcade-feedback info">💡 <strong>Gợi ý giải mã:</strong> ${escHtml(room.hint)}</div>` : ""}
          ${ui.esc.feedback ? `<div class="arcade-feedback ${ui.esc.feedback.ok ? "ok" : "err"}">${ui.esc.feedback.text}</div>` : ""}
          <div class="lms-actions">
            <button class="arcade-btn ghost" id="escHintBtn">💡 Xem gợi ý</button>
          </div>
        </div>`;
    }

    if (ui.section === "badges") {
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head"><h3>🏅 Bộ sưu tập Huy hiệu (${profile.badges.length}/${DATA.badges.length})</h3></div>
          <div class="arcade-badges-grid">
            ${DATA.badges.map((b) => {
              const has = profile.badges.includes(b.id);
              return `
                <div class="arcade-badge-card ${has ? "" : "locked"}">
                  <div class="arcade-badge-icon">${b.icon}</div>
                  <div>
                    <strong>${escHtml(b.name)}</strong> ${has ? '<span class="arcade-diff-pill">Đã đạt</span>' : ""}
                    <div style="font-size:0.8rem;color:#94A3B8;">${escHtml(b.desc)}</div>
                  </div>
                </div>`;
            }).join("")}
          </div>
        </div>`;
    }

    if (ui.section === "leaderboard") {
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head">
            <h3>🏆 Bảng xếp hạng Đấu trường</h3>
            <div class="lms-actions">
              <button class="arcade-tab ${ui.lbRange === "week" ? "active" : ""} lb-range-btn" data-range="week">Theo tuần</button>
              <button class="arcade-tab ${ui.lbRange === "month" ? "active" : ""} lb-range-btn" data-range="month">Theo tháng</button>
              <button class="arcade-tab ${ui.lbRange === "all" ? "active" : ""} lb-range-btn" data-range="all">Toàn thời gian</button>
            </div>
          </div>
          ${ui.lbLoading ? '<div class="arcade-state-box">⏳ Đang tải bảng xếp hạng...</div>'
            : ui.lbError ? `<div class="arcade-state-box">${escHtml(ui.lbError)}<br/><button class="arcade-btn primary" id="lbRetryBtn" style="margin-top:10px;">Thử lại</button></div>`
            : ui.lbRows.length === 0 ? '<div class="arcade-state-box">Chưa có dữ liệu xếp hạng. Hãy chơi một thử thách để ghi danh!</div>'
            : `<div class="arcade-table-wrap"><table class="arcade-table">
                <thead><tr><th>Hạng</th><th>Người học</th><th>Tổng XP</th><th>Cấp độ</th><th>Thử thách</th></tr></thead>
                <tbody>
                  ${ui.lbRows.map((r, i) => `
                    <tr style="${r.isMe ? "background:rgba(59,130,246,0.16)" : ""}">
                      <td><strong>#${i + 1}</strong></td>
                      <td>${escHtml(r.fullName)} ${r.isMe ? "(Bạn)" : ""}</td>
                      <td style="color:#F59E0B;font-weight:700;">${r.xp} XP</td>
                      <td>${escHtml(r.levelTitle)}</td>
                      <td>${r.challenges}</td>
                    </tr>`).join("")}
                </tbody>
              </table></div>`}
        </div>`;
    }

    if (ui.section === "history") {
      return `
        <div class="arcade-stage">
          <div class="arcade-stage-head"><h3>📜 Lịch sử hoạt động gần đây</h3></div>
          ${profile.history.length === 0
            ? '<div class="arcade-state-box">Bạn chưa hoàn thành thử thách nào trong DataLesson Arcade. Hãy chọn một trò chơi và bắt đầu chinh phục!</div>'
            : `<div class="arcade-table-wrap"><table class="arcade-table">
                <thead><tr><th>Thời gian</th><th>Trò chơi</th><th>Kết quả</th><th>XP nhận</th></tr></thead>
                <tbody>
                  ${profile.history.map((h) => `
                    <tr>
                      <td>${new Date(h.at).toLocaleString("vi-VN")}</td>
                      <td><strong>${escHtml(h.label)}</strong></td>
                      <td>${escHtml(h.score)}</td>
                      <td style="color:#10B981;font-weight:700;">+${h.xpEarned} XP</td>
                    </tr>`).join("")}
                </tbody>
              </table></div>`}
        </div>`;
    }

    // AI Tutor
    return `
      <div class="arcade-stage">
        <div class="arcade-stage-head"><h3>🤖 AI Trợ giảng trong Game</h3></div>
        <div class="arcade-tutor-box">
          <div style="font-size:0.88rem;color:#CBD5E1;">Hỏi về lỗi SQL, phân biệt WHERE/HAVING, JOIN, chuẩn hóa 3NF hoặc yêu cầu tạo câu hỏi luyện tập theo điểm yếu của bạn.</div>
          <form id="arcTutorForm" style="display:flex;gap:8px;flex-wrap:wrap;">
            <input id="arcTutorInput" class="arcade-input" style="flex:1;min-width:220px;" value="${escHtml(ui.tutorQuery)}" placeholder="VD: Phân tích lỗi WHERE COUNT(*) hay tạo câu hỏi luyện tập..." required />
            <button type="submit" class="arcade-btn primary" ${ui.tutorLoading ? "disabled" : ""}>${ui.tutorLoading ? "Đang phân tích..." : "Hỏi Trợ giảng"}</button>
          </form>
          ${ui.tutorReply ? `<div class="arcade-feedback info" style="white-space:pre-wrap;">${typeof mdInline === "function" ? mdInline(ui.tutorReply) : escHtml(ui.tutorReply)}</div>` : ""}
        </div>
      </div>`;
  }

  function render() {
    const root = document.getElementById("arcadeRoot");
    if (!root) return;
    const profile = loadProfile();
    root.innerHTML = renderHeaderHero(profile) + renderBody(profile);
    bindEvents(root, profile);
  }

  function bindEvents(root, profile) {
    root.querySelectorAll("[data-arctab]").forEach((b) => b.addEventListener("click", () => {
      clearTimers();
      ui.section = b.dataset.arctab;
      if (ui.section === "leaderboard") loadLeaderboardData();
      else render();
    }));

    root.querySelectorAll(".arc-back-hub").forEach((b) => b.addEventListener("click", () => {
      clearTimers();
      ui.section = "hub";
      render();
    }));

    root.querySelectorAll(".arc-play-btn").forEach((b) => b.addEventListener("click", () => {
      const g = b.dataset.game;
      if (g === "sql-master") startSqlMaster("beginner");
      else if (g === "database-puzzle") startPuzzle(0);
      else if (g === "sql-detective") startDetective(0);
      else if (g === "escape-room") startEscapeRoom();
    }));

    // SQL Master events
    root.querySelectorAll(".sm-diff-btn").forEach((b) => b.addEventListener("click", () => startSqlMaster(b.dataset.diff)));
    root.querySelectorAll("[data-smopt]").forEach((b) => b.addEventListener("click", () => {
      const idx = Number(b.dataset.smopt);
      const q = ui.sm.questions[ui.sm.idx];
      ui.sm.selected = idx;
      if (idx === q.answer) {
        ui.sm.correct += 1;
        ui.sm.streak += 1;
        ui.sm.maxStreak = Math.max(ui.sm.maxStreak, ui.sm.streak);
      } else {
        ui.sm.wrong += 1;
        ui.sm.streak = 0;
        profile.weakTopics[q.topic] = (profile.weakTopics[q.topic] || 0) + 1;
        saveProfile(profile);
      }
      render();
    }));
    root.querySelector("#smHintBtn")?.addEventListener("click", () => { ui.sm.hintShown = true; render(); });
    root.querySelector("#smNextBtn")?.addEventListener("click", () => {
      if (ui.sm.idx + 1 < ui.sm.questions.length) {
        ui.sm.idx += 1;
        ui.sm.selected = null;
        ui.sm.hintShown = false;
        render();
      } else {
        finishSqlMaster();
      }
    });
    root.querySelector("#smReplayBtn")?.addEventListener("click", () => startSqlMaster(ui.sm.diff));

    // Puzzle Drag & Drop + Touch Click-to-Place
    root.querySelectorAll(".pz-switch-btn").forEach((b) => b.addEventListener("click", () => startPuzzle(Number(b.dataset.pidx))));
    root.querySelectorAll("[data-pzitem]").forEach((chip) => {
      chip.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", chip.dataset.pzitem);
        ui.pz.selectedItemId = chip.dataset.pzitem;
      });
      chip.addEventListener("click", () => {
        ui.pz.selectedItemId = ui.pz.selectedItemId === chip.dataset.pzitem ? null : chip.dataset.pzitem;
        render();
      });
    });
    root.querySelectorAll("[data-pzzone]").forEach((zone) => {
      zone.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("drag-over"); });
      zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
      zone.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("drag-over");
        const itemId = e.dataTransfer.getData("text/plain") || ui.pz.selectedItemId;
        if (itemId) {
          ui.pz.placements[itemId] = zone.dataset.pzzone;
          ui.pz.selectedItemId = null;
          ui.pz.checked = false;
          render();
        }
      });
      zone.addEventListener("click", () => {
        if (ui.pz.selectedItemId) {
          ui.pz.placements[ui.pz.selectedItemId] = zone.dataset.pzzone;
          ui.pz.selectedItemId = null;
          ui.pz.checked = false;
          render();
        }
      });
    });
    root.querySelector("#pzResetBtn")?.addEventListener("click", () => startPuzzle(ui.pz.idx));
    root.querySelector("#pzCheckBtn")?.addEventListener("click", async () => {
      let ok = 0;
      for (const it of ui.pz.puzzle.items) {
        if (ui.pz.placements[it.id] === it.target) ok++;
      }
      ui.pz.score = ok;
      ui.pz.checked = true;
      if (ok === ui.pz.puzzle.items.length) {
        ui.pz.earnedXp = await awardOnce(profile, `puzzle-${ui.pz.puzzle.id}`, 60, "database-puzzle", ui.pz.puzzle.title, `${ok}/${ui.pz.puzzle.items.length}`);
      }
      render();
    });

    // Detective events
    root.querySelectorAll(".det-case-btn").forEach((b) => b.addEventListener("click", () => startDetective(Number(b.dataset.didx))));
    root.querySelectorAll("[data-detopt]").forEach((b) => b.addEventListener("click", async () => {
      const i = Number(b.dataset.detopt);
      const c = DATA.detectiveCases[ui.det.idx];
      ui.det.selected = i;
      if (i === c.answer) {
        ui.det.earnedXp = await awardOnce(profile, `detective-${c.id}`, 45, "sql-detective", c.title, "Phá án thành công");
      }
      render();
    }));
    root.querySelector("#detHintBtn")?.addEventListener("click", () => { ui.det.hintShown = true; render(); });
    root.querySelector("#detNextBtn")?.addEventListener("click", () => startDetective((ui.det.idx + 1) % DATA.detectiveCases.length));

    // Escape room events
    root.querySelectorAll("[data-ridx]").forEach((b) => b.addEventListener("click", () => {
      ui.esc.activeRoomIdx = Number(b.dataset.ridx);
      ui.esc.hintShown = false;
      ui.esc.feedback = null;
      render();
    }));
    root.querySelector("#escHintBtn")?.addEventListener("click", () => { ui.esc.hintShown = true; render(); });
    root.querySelectorAll("[data-escopt]").forEach((b) => b.addEventListener("click", async () => {
      const i = Number(b.dataset.escopt);
      const room = DATA.escapeRooms[ui.esc.activeRoomIdx];
      if (i === room.answer) {
        if (!profile.clearedRooms.includes(room.id)) profile.clearedRooms.push(room.id);
        const xp = await awardOnce(profile, `escape-${room.id}`, room.rewardXp, "escape-room", room.title, `Mã khóa: ${room.unlockCode}`);
        ui.esc.feedback = {
          ok: true,
          text: `🎉 Mở khóa thành công! Mã phòng: ${room.unlockCode} (+${xp} XP). ${room.explain}`,
        };
        if (ui.esc.activeRoomIdx + 1 < DATA.escapeRooms.length) {
          ui.esc.activeRoomIdx += 1;
        }
      } else {
        ui.esc.feedback = { ok: false, text: "❌ Chưa đúng mật mã! Hãy xem gợi ý và thử lại nhé." };
      }
      render();
    }));

    // Leaderboard events
    root.querySelectorAll(".lb-range-btn").forEach((b) => b.addEventListener("click", () => {
      ui.lbRange = b.dataset.range;
      loadLeaderboardData();
    }));
    root.querySelector("#lbRetryBtn")?.addEventListener("click", loadLeaderboardData);

    // AI Tutor
    root.querySelector("#arcTutorForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = (root.querySelector("#arcTutorInput")?.value || "").trim();
      if (!q) return;
      ui.tutorQuery = q;
      ui.tutorReply = buildLocalTutorAnswer(q, profile);
      render();
    });
  }

  return {
    mount() {
      ui.section = ui.section || "hub";
      render();
    },
  };
})();
