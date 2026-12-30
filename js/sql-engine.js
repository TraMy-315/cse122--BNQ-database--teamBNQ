/* Pure-JavaScript In-Browser SQL Engine & LocalStorage Backend for BNQ Database */

(function () {
  const LS_KEY = "bnq_standalone_db_v1";

  function nowSec() {
    return Math.floor(Date.now() / 1000);
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const stored = JSON.parse(raw);
        stored.users = stored.users || {};
        stored.labSubmissions = stored.labSubmissions || {};
        let changed = false;
        const requiredAccounts = {
          giaminh: { username: "giaminh", email: "giaminh@bnq.edu.vn", password: "123456", full_name: "Gia Minh", xp: 420, streak: 6, role: "student" },
          gialinh: { username: "gialinh", email: "linh.dg@bnq.edu.vn", password: "123456", full_name: "TS. Đinh Gia Linh", xp: 620, streak: 12, role: "lecturer" },
          nhienngoc: { username: "nhienngoc", email: "nhienngoc@bnq.edu.vn", password: "123456", full_name: "Nhiên Ngọc", xp: 980, streak: 15, role: "admin" },
        };
        Object.entries(requiredAccounts).forEach(([uname, acc]) => {
          if (!stored.users[uname]) {
            stored.users[uname] = acc;
            changed = true;
          } else if (stored.users[uname].role !== acc.role) {
            stored.users[uname].role = acc.role;
            changed = true;
          }
        });
        Object.values(stored.users).forEach((user) => {
          if (!user.role) {
            user.role = user.username === "guest" ? "guest" : "student";
            changed = true;
          }
          if (typeof user.full_name === "string" && /^Sinh viên \((Google|GitHub|Microsoft)\)$/i.test(user.full_name)) {
            user.full_name = "Sinh viên";
            changed = true;
          }
        });
        if (changed) saveStore(stored);
        return stored;
      }
    } catch (e) {}
    const now = nowSec();
    const initial = {
      users: {
        guest: { username: "guest", email: "guest@bnq.edu.vn", password: "", full_name: "Bạn (Khách học thử)", xp: 180, streak: 4, role: "guest" },
        giaminh: { username: "giaminh", email: "giaminh@bnq.edu.vn", password: "123456", full_name: "Gia Minh", xp: 420, streak: 6, role: "student" },
        gialinh: { username: "gialinh", email: "linh.dg@bnq.edu.vn", password: "123456", full_name: "TS. Đinh Gia Linh", xp: 620, streak: 12, role: "lecturer" },
        nhienngoc: { username: "nhienngoc", email: "nhienngoc@bnq.edu.vn", password: "123456", full_name: "Nhiên Ngọc", xp: 980, streak: 15, role: "admin" },
        vananh: { username: "vananh", email: "anh.nv@bnq.edu.vn", password: "123456", full_name: "Nguyễn Văn Anh", xp: 540, streak: 9, role: "student" },
        hoacuc: { username: "hoacuc", email: "cuc.nh@bnq.edu.vn", password: "123456", full_name: "Nguyễn Hoa Cúc", xp: 470, streak: 7, role: "student" },
        ngocbinh: { username: "ngocbinh", email: "binh.pn@bnq.edu.vn", password: "123456", full_name: "Phạm Ngọc Bình", xp: 390, streak: 5, role: "student" },
      },
      progress: {
        guest: [
          { item_type: "chapter", item_id: "ch1", score: 100, updated_at: now - 7200 },
          { item_type: "quiz", item_id: "ch1", score: 100, updated_at: now - 7000 },
          { item_type: "sql", item_id: "sql-1", score: 100, updated_at: now - 3600 },
        ],
      },
      customRoadmaps: {},
      presetStates: {
        guest: { "rm-standard": { completedSteps: ["s1"], isActive: true } },
      },
      customLectures: [],
      labSubmissions: {},
      chatGroups: [
        { id: "grp-onthi", name: "Nhóm Ôn Thi CSDL K64", topic: "Tổng hợp Ch.1–6", description: "Thảo luận đề cương, vẽ ER và ôn thi vấn đáp cuối kỳ.", invite_code: "BNQ101", member_count: 4 },
        { id: "grp-sql", name: "Team Thực Hành SQL", topic: "SQL & Subquery", description: "Chia sẻ query hay trên QLHangHoa, QLSV và sửa lỗi cú pháp.", invite_code: "SQL202", member_count: 4 },
        { id: "grp-er", name: "Giải Đáp ER & Chuẩn Hóa", topic: "ER · PTH · 3NF", description: "Cùng tìm khóa, phủ tối thiểu và chuẩn hóa bài tập lớn.", invite_code: "ER303", member_count: 4 },
      ],
      chatMessages: {
        "grp-onthi": [
          { id: 1, groupId: "grp-onthi", username: "gialinh", senderName: "Đinh Gia Linh", msgType: "text", content: "Chào cả nhà! Tối nay nhóm mình ôn lại Quy tắc chuyển ER sang Quan hệ (Chương 3) nhé. Nhớ gõ `@bot <câu hỏi>` nếu cần giải thích nhanh nha!", attachment: {} },
          { id: 2, groupId: "grp-onthi", username: "vananh", senderName: "Nguyễn Văn Anh", msgType: "lecture", content: "Mình vừa xem lại phần tóm tắt trực quan Chương 3 rất dễ hiểu, đặc biệt là mô phỏng Phép Chia (÷).", attachment: { chapterId: "ch3", label: "Chương 3: Mô hình Quan hệ & Đại số" } },
        ],
        "grp-sql": [
          { id: 3, groupId: "grp-sql", username: "vananh", senderName: "Nguyễn Văn Anh", msgType: "sql", content: "Mọi người thử câu query tìm mặt hàng chưa từng được bán trên QLHangHoa này xem:", attachment: { db: "QLHangHoa", sql: "SELECT mah, tenh FROM HANG WHERE mah NOT IN (SELECT mah FROM CHITIETHD);" } },
        ],
        "grp-er": [
          { id: 4, groupId: "grp-er", username: "hoacuc", senderName: "Nguyễn Hoa Cúc", msgType: "text", content: "Mẹo tìm khóa cực nhanh: tìm tập giao X = U - ⋃(R - L) trước, nếu X⁺ = U thì đó là khóa duy nhất luôn!", attachment: {} },
        ],
      },
    };
    saveStore(initial);
    return initial;
  }

  function saveStore(st) {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(st));
      return true;
    } catch (e) {}
    return false;
  }

  /* ---------- Lightweight Pure-JS SQL Query Engine ---------- */
  function splitTopLevel(str, sep = ",") {
    const out = [];
    let cur = "";
    let depth = 0;
    let inStr = false;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "'" && str[i - 1] !== "\\") inStr = !inStr;
      if (!inStr) {
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
      }
      if (!inStr && depth === 0 && str.slice(i, i + sep.length).toUpperCase() === sep.toUpperCase()) {
        // Ensure word boundary for word separators like AND/OR
        const isWord = /^[A-Z]+$/i.test(sep);
        const beforeOk = !isWord || i === 0 || /\s|\)/.test(str[i - 1]);
        const afterOk = !isWord || i + sep.length >= str.length || /\s|\(/.test(str[i + sep.length]);
        if (beforeOk && afterOk) {
          out.push(cur.trim());
          cur = "";
          i += sep.length - 1;
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  function resolveVal(row, expr) {
    const e = expr.trim();
    if (/^'.*'$/.test(e)) return e.slice(1, -1);
    if (/^-?\d+(\.\d+)?$/.test(e)) return Number(e);
    if (e.toUpperCase() === "NULL") return null;
    if (e in row) return row[e];
    const low = e.toLowerCase();
    for (const k of Object.keys(row)) {
      if (k.toLowerCase() === low) return row[k];
    }
    if (e.includes(".")) {
      const col = e.split(".")[1];
      if (col in row) return row[col];
      for (const k of Object.keys(row)) {
        if (k.toLowerCase() === col.toLowerCase() || k.toLowerCase().endsWith("." + col.toLowerCase())) {
          return row[k];
        }
      }
    }
    return undefined;
  }

  function evalCond(row, condStr, dbTables) {
    let s = condStr.trim();
    if (!s) return true;
    while (s.startsWith("(") && s.endsWith(")")) {
      // Check matching parens
      let d = 0, ok = true, inStr = false;
      for (let i = 0; i < s.length - 1; i++) {
        if (s[i] === "'") inStr = !inStr;
        if (!inStr) {
          if (s[i] === "(") d++;
          else if (s[i] === ")") d--;
          if (d === 0) { ok = false; break; }
        }
      }
      if (ok) s = s.slice(1, -1).trim();
      else break;
    }

    const orParts = splitTopLevel(s, "OR");
    if (orParts.length > 1) return orParts.some((p) => evalCond(row, p, dbTables));

    const andParts = splitTopLevel(s, "AND");
    if (andParts.length > 1) return andParts.every((p) => evalCond(row, p, dbTables));

    // IS [NOT] NULL
    let m = s.match(/^(.+?)\s+IS\s+(NOT\s+)?NULL$/i);
    if (m) {
      const v = resolveVal(row, m[1]);
      return m[2] ? v !== null && v !== undefined : v === null || v === undefined;
    }

    // [NOT] IN (...)
    m = s.match(/^(.+?)\s+(NOT\s+)?IN\s*\((.+)\)$/is);
    if (m) {
      const left = resolveVal(row, m[1]);
      const isNot = Boolean(m[2]);
      const inner = m[3].trim();
      let listVals = [];
      if (/^SELECT\s+/i.test(inner)) {
        const sub = executeSelect(inner, dbTables);
        listVals = sub.rows.map((r) => r[0]);
      } else {
        listVals = splitTopLevel(inner, ",").map((x) => resolveVal(row, x));
      }
      const found = listVals.some((v) => String(v) === String(left));
      return isNot ? !found : found;
    }

    // LIKE
    m = s.match(/^(.+?)\s+LIKE\s+N?'([^']*)'$/i);
    if (m) {
      const left = String(resolveVal(row, m[1]) ?? "");
      const pat = m[2].replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
      return new RegExp("^" + pat + "$", "i").test(left);
    }

    // Comparison =, !=, <>, >=, <=, >, <
    m = s.match(/^(.+?)\s*(>=|<=|<>|!=|=|>|<)\s*(.+)$/);
    if (m) {
      const l = resolveVal(row, m[1]);
      let r = m[3].trim();
      if (r.startsWith("(") && /^\(\s*SELECT\s+/i.test(r)) {
        const sub = executeSelect(r.slice(1, -1), dbTables);
        r = sub.rows[0] ? sub.rows[0][0] : null;
      } else {
        r = resolveVal(row, r);
      }
      const op = m[2];
      if (op === "=") return l == r;
      if (op === "!=" || op === "<>") return l != r;
      if (op === ">") return Number(l) > Number(r);
      if (op === "<") return Number(l) < Number(r);
      if (op === ">=") return Number(l) >= Number(r);
      if (op === "<=") return Number(l) <= Number(r);
    }
    return true;
  }

  function evalAgg(expr, groupRows) {
    const e = expr.trim();
    const m = e.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*(.+?)\s*\)$/i);
    if (!m) return resolveVal(groupRows[0] || {}, e);
    const fn = m[1].toUpperCase();
    const arg = m[2].trim();
    if (fn === "COUNT" && arg === "*") return groupRows.length;
    const vals = groupRows.map((r) => resolveVal(r, arg)).filter((v) => v !== null && v !== undefined);
    if (fn === "COUNT") return vals.length;
    const nums = vals.map(Number);
    if (!nums.length) return 0;
    if (fn === "SUM") return nums.reduce((a, b) => a + b, 0);
    if (fn === "AVG") return nums.reduce((a, b) => a + b, 0) / nums.length;
    if (fn === "MIN") return Math.min(...nums);
    if (fn === "MAX") return Math.max(...nums);
    return null;
  }

  function prefixRow(row, alias) {
    const out = { ...row };
    for (const [k, v] of Object.entries(row)) {
      out[`${alias}.${k}`] = v;
    }
    return out;
  }

  function findTable(name, dbTables) {
    for (const k of Object.keys(dbTables)) {
      if (k.toLowerCase() === name.toLowerCase()) return { key: k, tbl: dbTables[k] };
    }
    throw new Error(`Không tìm thấy bảng '${name}'`);
  }

  function executeSelect(sql, dbTables) {
    let q = sql.trim().replace(/;+\s*$/, "");
    let topN = null;
    let distinct = false;

    const mHead = q.match(/^SELECT\s+(DISTINCT\s+)?(?:TOP\s+(\d+)\s+)?(.+?)\s+FROM\s+(.+)$/is);
    if (!mHead) throw new Error("Cú pháp SELECT chưa hợp lệ. Ví dụ: SELECT * FROM KHACH;");
    if (mHead[1]) distinct = true;
    if (mHead[2]) topN = Number(mHead[2]);

    const selectPart = mHead[3].trim();
    let rest = mHead[4].trim();

    // Extract LIMIT, ORDER BY, HAVING, GROUP BY, WHERE from tail
    let limitN = topN;
    let orderPart = "";
    let havingPart = "";
    let groupPart = "";
    let wherePart = "";

    const extractClause = (regex) => {
      const m = rest.match(regex);
      if (m) {
        rest = rest.slice(0, m.index).trim();
        return m[1].trim();
      }
      return "";
    };

    const lim = extractClause(/\s+LIMIT\s+(\d+)$/i);
    if (lim) limitN = Number(lim);
    orderPart = extractClause(/\s+ORDER\s+BY\s+(.+)$/is);
    havingPart = extractClause(/\s+HAVING\s+(.+)$/is);
    groupPart = extractClause(/\s+GROUP\s+BY\s+(.+)$/is);
    wherePart = extractClause(/\s+WHERE\s+(.+)$/is);

    // Parse FROM & JOINs
    const joinMatches = [...rest.matchAll(/\b(LEFT\s+(?:OUTER\s+)?JOIN|RIGHT\s+(?:OUTER\s+)?JOIN|INNER\s+JOIN|JOIN)\b/gi)];
    let workingRows = [];
    let allCols = [];

    if (!joinMatches.length) {
      // Comma-separated tables or single table
      const tParts = splitTopLevel(rest, ",");
      tParts.forEach((tp, idx) => {
        const segs = tp.trim().split(/\s+/);
        const tName = segs[0];
        const alias = segs[segs.length - 1];
        const { tbl } = findTable(tName, dbTables);
        if (idx === 0) {
          allCols = tbl.columns.slice();
          workingRows = tbl.rows.map((r) => prefixRow(r, alias));
        } else {
          allCols = [...allCols, ...tbl.columns];
          const next = [];
          for (const lr of workingRows) {
            for (const rr of tbl.rows) {
              next.push({ ...lr, ...prefixRow(rr, alias) });
            }
          }
          workingRows = next;
        }
      });
    } else {
      const firstEnd = joinMatches[0].index;
      const firstSeg = rest.slice(0, firstEnd).trim().split(/\s+/);
      const baseFound = findTable(firstSeg[0], dbTables);
      const baseAlias = firstSeg[firstSeg.length - 1];
      allCols = baseFound.tbl.columns.slice();
      workingRows = baseFound.tbl.rows.map((r) => prefixRow(r, baseAlias));

      for (let i = 0; i < joinMatches.length; i++) {
        const jType = joinMatches[i][1].toUpperCase();
        const start = joinMatches[i].index + joinMatches[i][0].length;
        const end = i + 1 < joinMatches.length ? joinMatches[i + 1].index : rest.length;
        const chunk = rest.slice(start, end).trim();
        const onMatch = chunk.match(/^(.+?)\s+ON\s+(.+)$/is);
        if (!onMatch) throw new Error("Thiếu mệnh đề ON trong JOIN.");
        const tSeg = onMatch[1].trim().split(/\s+/);
        const jFound = findTable(tSeg[0], dbTables);
        const jAlias = tSeg[tSeg.length - 1];
        const onCond = onMatch[2].trim();
        allCols = [...allCols, ...jFound.tbl.columns];

        const next = [];
        const isLeft = jType.includes("LEFT");
        const nullRight = {};
        jFound.tbl.columns.forEach((c) => {
          nullRight[c] = null;
          nullRight[`${jAlias}.${c}`] = null;
        });

        for (const lr of workingRows) {
          let matched = false;
          for (const rr of jFound.tbl.rows) {
            const merged = { ...lr, ...prefixRow(rr, jAlias) };
            if (evalCond(merged, onCond, dbTables)) {
              next.push(merged);
              matched = true;
            }
          }
          if (!matched && isLeft) {
            next.push({ ...lr, ...nullRight });
          }
        }
        workingRows = next;
      }
    }

    // WHERE filter
    if (wherePart) {
      workingRows = workingRows.filter((r) => evalCond(r, wherePart, dbTables));
    }

    // GROUP BY / Aggregation
    const selectItems = splitTopLevel(selectPart, ",");
    const hasAgg = selectItems.some((it) => /\b(COUNT|SUM|AVG|MIN|MAX)\s*\(/i.test(it));

    let resultCols = [];
    let resultObjs = [];

    if (groupPart || hasAgg) {
      const groupCols = groupPart ? splitTopLevel(groupPart, ",") : [];
      const groups = new Map();
      for (const r of workingRows) {
        const key = groupCols.map((gc) => String(resolveVal(r, gc))).join("||");
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      }
      if (!groups.size && !groupCols.length) groups.set("__all__", []);

      for (const [, gRows] of groups.entries()) {
        // HAVING check
        if (havingPart) {
          const hm = havingPart.match(/^(.+?)\s*(>=|<=|<>|!=|=|>|<)\s*(.+)$/);
          if (hm) {
            const lv = evalAgg(hm[1], gRows);
            const rv = Number(resolveVal({}, hm[3]));
            const op = hm[2];
            const ok =
              op === ">=" ? lv >= rv : op === "<=" ? lv <= rv : op === ">" ? lv > rv : op === "<" ? lv < rv : op === "=" ? lv == rv : lv != rv;
            if (!ok) continue;
          }
        }
        const outRow = {};
        selectItems.forEach((rawItem) => {
          const asMatch = rawItem.match(/^(.+?)\s+AS\s+([a-zA-Z0-9_]+)$/i);
          const expr = asMatch ? asMatch[1].trim() : rawItem.trim();
          const colName = asMatch ? asMatch[2].trim() : expr.includes(".") ? expr.split(".")[1] : expr;
          outRow[colName] = evalAgg(expr, gRows);
        });
        resultObjs.push(outRow);
      }
      if (resultObjs.length) resultCols = Object.keys(resultObjs[0]);
      else {
        resultCols = selectItems.map((rawItem) => {
          const asMatch = rawItem.match(/^(.+?)\s+AS\s+([a-zA-Z0-9_]+)$/i);
          const expr = asMatch ? asMatch[1].trim() : rawItem.trim();
          return asMatch ? asMatch[2].trim() : expr.includes(".") ? expr.split(".")[1] : expr;
        });
      }
    } else {
      // Projection
      if (selectPart === "*") {
        const firstRawCols = Object.keys(workingRows[0] || {}).filter((k) => !k.includes("."));
        resultCols = firstRawCols.length ? firstRawCols : [...new Set(allCols)];
        resultObjs = workingRows.map((r) => {
          const o = {};
          resultCols.forEach((c) => { o[c] = r[c]; });
          return o;
        });
      } else {
        resultCols = selectItems.map((rawItem) => {
          const asMatch = rawItem.match(/^(.+?)\s+AS\s+([a-zA-Z0-9_]+)$/i);
          const expr = asMatch ? asMatch[1].trim() : rawItem.trim();
          return asMatch ? asMatch[2].trim() : expr.includes(".") ? expr.split(".")[1] : expr;
        });
        resultObjs = workingRows.map((r) => {
          const o = {};
          selectItems.forEach((rawItem, i) => {
            const asMatch = rawItem.match(/^(.+?)\s+AS\s+([a-zA-Z0-9_]+)$/i);
            const expr = asMatch ? asMatch[1].trim() : rawItem.trim();
            o[resultCols[i]] = resolveVal(r, expr);
          });
          return o;
        });
      }
    }

    if (distinct) {
      const seen = new Set();
      resultObjs = resultObjs.filter((o) => {
        const sig = JSON.stringify(resultCols.map((c) => o[c]));
        if (seen.has(sig)) return false;
        seen.add(sig);
        return true;
      });
    }

    if (orderPart) {
      const ordItems = splitTopLevel(orderPart, ",").map((p) => {
        const segs = p.trim().split(/\s+/);
        const dir = (segs[1] || "ASC").toUpperCase() === "DESC" ? -1 : 1;
        const col = segs[0].includes(".") ? segs[0].split(".")[1] : segs[0];
        return { col, dir };
      });
      resultObjs.sort((a, b) => {
        for (const { col, dir } of ordItems) {
          const va = resolveVal(a, col);
          const vb = resolveVal(b, col);
          if (va == vb) continue;
          if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
          return String(va).localeCompare(String(vb), "vi") * dir;
        }
        return 0;
      });
    }

    if (limitN !== null && !Number.isNaN(limitN)) {
      resultObjs = resultObjs.slice(0, limitN);
    }

    return {
      columns: resultCols,
      rows: resultObjs.map((o) => resultCols.map((c) => o[c])),
    };
  }

  function runSqlLocal(dbName, sqlText, challengeId) {
    const cleaned = (sqlText || "").trim();
    if (!cleaned) return { ok: false, error: "Bạn chưa nhập câu lệnh SQL nào." };

    const t0 = performance.now();
    try {
      const dbClone = JSON.parse(JSON.stringify(window.BNQ_DATA.sampleDbs[dbName] || window.BNQ_DATA.sampleDbs.QLHangHoa));
      const res = executeSelect(cleaned, dbClone);
      const elapsedMs = Number((performance.now() - t0).toFixed(2));
      let note = "";
      if (/\bTOP\s+\d+/i.test(cleaned)) {
        note = "Đã hỗ trợ cú pháp TOP n của SQL Server!";
      }

      let passed = null;
      let gradeMsg = "";
      if (challengeId) {
        const ch = window.BNQ_DATA.sqlChallenges.find((c) => c.id === challengeId);
        if (ch) {
          const solDb = JSON.parse(JSON.stringify(window.BNQ_DATA.sampleDbs[ch.db]));
          const sol = executeSelect(ch.solution, solDb);
          if (/ORDER\s+BY/i.test(ch.solution)) {
            passed = JSON.stringify(res.rows) === JSON.stringify(sol.rows);
          } else {
            const a = res.rows.map((r) => JSON.stringify(r)).sort();
            const b = sol.rows.map((r) => JSON.stringify(r)).sort();
            passed = JSON.stringify(a) === JSON.stringify(b);
          }
          gradeMsg = passed
            ? `Chính xác! Bạn nhận +${ch.xp} XP.`
            : `Kết quả chưa khớp hoàn toàn (cần ${sol.rows.length} dòng, hiện trả về ${res.rows.length} dòng). Thử xem gợi ý nhé!`;
        }
      }

      return {
        ok: true,
        columns: res.columns,
        rows: res.rows,
        rowCount: res.rows.length,
        affected: 0,
        elapsedMs,
        note,
        passed,
        gradeMsg,
      };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  }

  function parseLectureLocally(title, rawText) {
    const lines = (rawText || "").split(/\r?\n/);
    const sections = [];
    let current = { id: "sec-1", title: title || "Nội dung tổng quan", bullets: [], code: [], highlight: "" };
    let secIdx = 1;
    let inCode = false;
    let codeBuf = [];

    const pushCur = () => {
      if (current.bullets.length || current.code.length || current.highlight) sections.push({ ...current });
    };

    for (const ln of lines) {
      const s = ln.trim();
      if (s.startsWith("```")) {
        if (inCode) {
          current.code.push(codeBuf.join("\n"));
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(ln);
        continue;
      }
      if (!s) continue;
      const isHeading =
        s.startsWith("#") ||
        /^(Chương|Phần|Bài|Mục|CHƯƠNG|PHẦN)\s+\d+/i.test(s) ||
        /^\d+(\.\d+)?[.)]\s+[A-ZÀ-Ỹ]/.test(s);
      if (isHeading) {
        pushCur();
        secIdx++;
        current = { id: `sec-${secIdx}`, title: s.replace(/^#+\s*/, ""), bullets: [], code: [], highlight: "" };
      } else {
        const clean = s.replace(/^[-*•+]\s+/, "");
        if (/lưu ý|chú ý|quan trọng|ghi nhớ|định nghĩa:/i.test(clean)) current.highlight = clean;
        else current.bullets.push(clean);
      }
    }
    pushCur();

    if (!sections.length) {
      sections.push({
        id: "sec-1",
        title: title || "Tài liệu cá nhân",
        bullets: ["File đã được tải lên thành công. Bạn có thể xem file PDF gốc trực tiếp ngay phía trên hoặc dán thêm ghi chú tóm tắt!"],
        code: [],
        highlight: "Mẹo: Dùng file .md hoặc .txt có dấu # cho tiêu đề để hệ thống tự động tách mục và sinh Flashcard.",
      });
    }

    const flashcards = [];
    for (const sec of sections) {
      if (sec.bullets.length) {
        flashcards.push({ front: `Ý chính của "${sec.title}" là gì?`, back: sec.bullets.slice(0, 3).join(" • ") });
      }
      for (const b of sec.bullets) {
        if (b.includes(":") && b.length > 10 && b.length < 260) {
          const [l, r] = b.split(":", 2);
          if (l.trim().length > 2 && l.trim().length < 60 && r.trim().length > 4) {
            flashcards.push({ front: `Khái niệm: ${l.trim()}?`, back: r.trim() });
          }
        }
      }
      if (flashcards.length >= 12) break;
    }
    if (!flashcards.length) {
      flashcards.push({ front: `Mục tiêu chính của "${title}"`, back: "Ôn tập kiến thức trọng tâm trong tài liệu bạn đã tải lên." });
    }
    return { sections, flashcards: flashcards.slice(0, 12) };
  }

  function botReply(qText) {
    const q = qText.toLowerCase();
    if (q.includes("3nf") || q.includes("chuẩn") || q.includes("bcnf")) {
      return "🤖 **Trợ lý BNQ**: Nhớ nhanh 4 dạng chuẩn:\n• **1NF**: Giá trị đơn, không đa trị.\n• **2NF**: Không phụ thuộc vào 1 phần khóa ghép.\n• **3NF**: Không phụ thuộc bắc cầu qua thuộc tính không khóa.\n• **BCNF**: Mọi vế trái của PTH không hiển nhiên đều phải là siêu khóa!";
    }
    if (q.includes("join") || q.includes("kết nối")) {
      return "🤖 **Trợ lý BNQ**: Phân biệt nhanh JOIN:\n• `INNER JOIN`: Chỉ lấy dòng khớp ở cả 2 bảng.\n• `LEFT JOIN`: Lấy hết bảng trái, bên phải thiếu thì điền `NULL`.\n• `Natural Join (*)` tự bỏ 1 cột trùng tên!";
    }
    if (q.includes("khóa") || q.includes("bao đóng") || q.includes("pth")) {
      return "🤖 **Trợ lý BNQ**: Mẹo tìm khóa: Tìm X = U − ⋃(R − L), sau đó tính bao đóng X⁺. Nếu X⁺ = U thì X là khóa duy nhất! Bạn vào Chương 5 dùng Máy giải tự động nhé.";
    }
    if (q.includes("er") || q.includes("thực thể")) {
      return "🤖 **Trợ lý BNQ**: Chuyển ER → Quan hệ: 1-N thì đưa khóa chính bên 1 sang làm khóa ngoại bên N; M-N & Đa trị thì tách thành bảng mới!";
    }
    return "🤖 **Trợ lý BNQ**: Thử gõ `@bot 3NF`, `@bot JOIN`, `@bot tìm khóa`, hoặc `@bot ER` để mình giải thích nhanh cho cả nhóm nhé!";
  }

  /* ---------- Public Local Backend API (matches server endpoints) ---------- */
  window.BNQLocalBackend = {
    bootstrap(username) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      const user = st.users[uname];
      return {
        user,
        chapters: window.BNQ_DATA.chapters,
        presetRoadmaps: window.BNQ_DATA.presetRoadmaps,
        sqlChallenges: window.BNQ_DATA.sqlChallenges,
        labExercises: window.BNQ_DATA.labExercises,
        labSubmissions: st.labSubmissions[uname] || [],
        schemas: window.BNQ_DATA.schemas,
        progress: st.progress[uname] || [],
        customRoadmaps: st.customRoadmaps[uname] || [],
        presetStates: st.presetStates[uname] || {},
        customLectures: st.customLectures
          .filter((lecture) => (
            lecture.username === uname
            || lecture.username === "guest"
            || ["lecturer", "admin"].includes(st.users[lecture.username]?.role)
            || user?.role === "admin"
          ))
          .map((lecture) => user?.role === "admin" || (user?.role === "lecturer" && lecture.username === uname)
            ? lecture
            : { ...lecture, rawText: "", fileUrl: "" }),
      };
    },
    login({ username, password, provider }) {
      const st = loadStore();
      if (provider) {
        const uname = `sv_${provider.toLowerCase()}`;
        if (!st.users[uname]) {
          st.users[uname] = { username: uname, email: `${uname}@bnq.edu.vn`, password: "oauth", full_name: "Sinh viên", xp: 150, streak: 2, role: "student" };
          saveStore(st);
        }
        return { ok: true, user: st.users[uname] };
      }
      const u = st.users[(username || "").trim().toLowerCase()];
      if (!u || u.password !== password) {
        return { ok: false, error: "Sai tên đăng nhập hoặc mật khẩu (Gợi ý thử: gialinh / 123456)." };
      }
      return { ok: true, user: u };
    },
    register({ username, email, password, fullName, role = "student" }) {
      const st = loadStore();
      const uname = (username || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (!["guest", "student", "lecturer"].includes(role)) {
        return { ok: false, error: "Vai trò đăng ký không hợp lệ." };
      }
      if (uname.length < 3 || (password || "").length < 3) {
        return { ok: false, error: "Tên tài khoản và mật khẩu tối thiểu 3 ký tự." };
      }
      if (st.users[uname]) {
        return { ok: false, error: "Tên tài khoản đã tồn tại, vui lòng chọn tên khác." };
      }
      st.users[uname] = { username: uname, email: email || `${uname}@bnq.edu.vn`, password, full_name: fullName || uname, xp: 100, streak: 1, role };
      st.progress[uname] = [];
      saveStore(st);
      return { ok: true, user: st.users[uname] };
    },
    updateProfile({ username, fullName, email }) {
      const st = loadStore();
      const user = st.users[username];
      const name = typeof fullName === "string" ? fullName.trim() : "";
      const address = typeof email === "string" ? email.trim() : "";
      if (!user || username === "guest") {
        return { ok: false, error: "Vui lòng đăng nhập để cập nhật thông tin cá nhân." };
      }
      if (!name || name.length > 100) {
        return { ok: false, error: "Họ và tên phải có từ 1 đến 100 ký tự." };
      }
      if (address.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
        return { ok: false, error: "Hãy nhập địa chỉ email hợp lệ." };
      }
      user.full_name = name;
      user.email = address;
      saveStore(st);
      return {
        ok: true,
        user: {
          username: user.username,
          email: user.email,
          full_name: user.full_name,
          xp: user.xp,
          streak: user.streak,
          role: user.role,
        },
      };
    },
    toggleProgress({ username, itemType, itemId, score = 100, completed = true, readToEnd = false, studySeconds = 0, xp = 25 }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      if (completed && ["chapter", "custom_lecture", "quiz"].includes(itemType)
        && (readToEnd !== true || !Number.isInteger(studySeconds) || studySeconds < 420)) {
        return { ok: false, error: "Mỗi bài cần học ít nhất 7 phút và đọc đến cuối bài trước khi nhận XP." };
      }
      st.progress[uname] = st.progress[uname] || [];
      const idx = st.progress[uname].findIndex((p) => p.item_type === itemType && p.item_id === itemId);
      if (completed) {
        if (idx === -1) {
          st.progress[uname].push({ item_type: itemType, item_id: itemId, score, updated_at: nowSec() });
          st.users[uname].xp += xp;
        } else {
          st.progress[uname][idx].score = score;
        }
      } else if (idx !== -1) {
        st.progress[uname].splice(idx, 1);
      }
      saveStore(st);
      return { ok: true, user: st.users[uname], progress: st.progress[uname] };
    },
    submitLab({ username, labId, submissionType = "text", answerText = "", answerUrl = "", fileName = "", fileDataBase64 = "", keepExistingFile = false }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      if (st.users[uname]?.role !== "student") {
        return { ok: false, error: "Chức năng nộp bài dành cho tài khoản sinh viên." };
      }
      if (!window.BNQ_DATA.labExercises.some((exercise) => exercise.id === labId)) {
        return { ok: false, error: "Không tìm thấy bài tập này." };
      }
      if (!["text", "file", "link"].includes(submissionType)) {
        return { ok: false, error: "Hình thức nộp bài không hợp lệ." };
      }
      if (typeof answerText !== "string" || answerText.length > 20000) {
        return { ok: false, error: "Lời giải hoặc ghi chú không được vượt quá 20.000 ký tự." };
      }

      st.labSubmissions[uname] = st.labSubmissions[uname] || [];
      const previous = st.labSubmissions[uname].find((item) => item.lab_id === labId);
      let storedFileName = null;
      let storedFileData = null;
      if (submissionType === "text" && !answerText.trim()) {
        return { ok: false, error: "Hãy nhập nội dung bài làm trước khi nộp." };
      }
      if (submissionType === "link") {
        if (typeof answerUrl !== "string" || answerUrl.length > 2048) {
          return { ok: false, error: "Liên kết bài làm không hợp lệ." };
        }
        try {
          const parsedUrl = new URL(answerUrl);
          if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            return { ok: false, error: "Liên kết bài làm phải bắt đầu bằng http:// hoặc https://." };
          }
        } catch (error) {
          return { ok: false, error: "Hãy nhập liên kết bài làm hợp lệ." };
        }
      }
      if (submissionType === "file") {
        if (fileDataBase64) {
          try {
            const encodedData = fileDataBase64.split(",").pop();
            if (atob(encodedData).length > 2 * 1024 * 1024) {
              return { ok: false, error: "Tệp bài làm không được vượt quá 2 MB." };
            }
          } catch (error) {
            return { ok: false, error: "Dữ liệu tệp bài làm không hợp lệ." };
          }
          if (typeof fileName !== "string" || !fileName.trim()) {
            return { ok: false, error: "Tên tệp bài làm không hợp lệ." };
          }
          storedFileName = fileName.replace(/\\/g, "/").split("/").pop().slice(0, 180);
          storedFileData = fileDataBase64;
        } else if (keepExistingFile && previous?.file_data && previous?.file_name) {
          storedFileName = previous.file_name;
          storedFileData = previous.file_data;
        } else {
          return { ok: false, error: "Hãy chọn tệp bài làm trước khi nộp." };
        }
      }
      const submission = {
        lab_id: labId,
        answer_text: answerText.trim(),
        submission_type: submissionType,
        file_name: storedFileName,
        file_data: storedFileData,
        answer_url: submissionType === "link" ? answerUrl.trim() : null,
        submitted_at: nowSec(),
      };
      st.labSubmissions[uname] = [
        ...st.labSubmissions[uname].filter((item) => item.lab_id !== labId),
        submission,
      ];
      if (!saveStore(st)) {
        return { ok: false, error: "Không đủ dung lượng trình duyệt để lưu bài nộp. Hãy dùng tệp nhỏ hơn hoặc giải phóng dung lượng." };
      }
      return { ok: true, submission };
    },
    saveCustomRoadmap({ username, name, description, targetWeeks, steps }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      st.customRoadmaps[uname] = (st.customRoadmaps[uname] || []).map((r) => ({ ...r, isActive: false }));
      if (st.presetStates[uname]) {
        Object.keys(st.presetStates[uname]).forEach((k) => { st.presetStates[uname][k].isActive = false; });
      }
      const id = `custom-${Date.now()}`;
      st.customRoadmaps[uname].unshift({ id, name, description, targetWeeks, steps, completedSteps: [], isActive: true });
      saveStore(st);
      return { ok: true, id };
    },
    activateRoadmap({ username, roadmapId, isPreset }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      st.customRoadmaps[uname] = (st.customRoadmaps[uname] || []).map((r) => ({ ...r, isActive: !isPreset && r.id === roadmapId }));
      st.presetStates[uname] = st.presetStates[uname] || {};
      Object.keys(st.presetStates[uname]).forEach((k) => { st.presetStates[uname][k].isActive = false; });
      if (isPreset) {
        st.presetStates[uname][roadmapId] = st.presetStates[uname][roadmapId] || { completedSteps: [] };
        st.presetStates[uname][roadmapId].isActive = true;
      }
      saveStore(st);
      return { ok: true };
    },
    toggleRoadmapStep({ username, roadmapId, stepId, isPreset }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      if (isPreset) {
        st.presetStates[uname] = st.presetStates[uname] || {};
        st.presetStates[uname][roadmapId] = st.presetStates[uname][roadmapId] || { completedSteps: [], isActive: true };
        const arr = st.presetStates[uname][roadmapId].completedSteps;
        const idx = arr.indexOf(stepId);
        if (idx === -1) arr.push(stepId); else arr.splice(idx, 1);
      } else {
        const rm = (st.customRoadmaps[uname] || []).find((r) => r.id === roadmapId);
        if (rm) {
          const idx = rm.completedSteps.indexOf(stepId);
          if (idx === -1) rm.completedSteps.push(stepId); else rm.completedSteps.splice(idx, 1);
        }
      }
      saveStore(st);
      return { ok: true };
    },
    deleteRoadmap({ username, roadmapId }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      st.customRoadmaps[uname] = (st.customRoadmaps[uname] || []).filter((r) => r.id !== roadmapId);
      saveStore(st);
      return { ok: true };
    },
    uploadLecture({ username, title, description, fileName, fileDataBase64, plainText }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      if (!["lecturer", "admin"].includes(st.users[uname]?.role)) {
        return { ok: false, error: "Chỉ giảng viên và quản trị viên được tải bài giảng lên." };
      }
      const ext = (fileName.split(".").pop() || "md").toLowerCase();
      let rawText = (plainText || "").trim();
      let fileUrl = "";
      if (fileDataBase64) {
        if (ext === "pdf") {
          fileUrl = fileDataBase64;
        } else if (!rawText) {
          try {
            const b64 = fileDataBase64.includes(",") ? fileDataBase64.split(",")[1] : fileDataBase64;
            rawText = decodeURIComponent(escape(atob(b64)));
          } catch (e) {
            rawText = "";
          }
        }
      }
      const cleanTitle = (title || fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")).trim();
      const { sections, flashcards } = parseLectureLocally(cleanTitle, rawText);
      const lec = {
        id: `lec-${Date.now()}`,
        username: uname,
        title: cleanTitle,
        description: description || `Bài giảng cá nhân (${fileName})`,
        fileName,
        fileType: ext,
        rawText: rawText.slice(0, 20000),
        sections,
        flashcards,
        fileUrl,
        createdAt: nowSec(),
      };
      st.customLectures.unshift(lec);
      st.users[uname].xp += 30;
      saveStore(st);
      return { ok: true, lecture: lec };
    },
    updateLecture({ username, id, title, rawText }) {
      const st = loadStore();
      const lecture = st.customLectures.find(item => item.id === id && item.username === username);
      if (!lecture || st.users[username]?.role !== "lecturer") {
        return { ok: false, error: "Không tìm thấy bài giảng của bạn." };
      }
      if (!title?.trim() || !rawText?.trim() || rawText.length > 30000) {
        return { ok: false, error: "Kiểm tra tiêu đề và nội dung bài giảng." };
      }
      Object.assign(lecture, { title, rawText }, parseLectureLocally(title, rawText));
      saveStore(st);
      return { ok: true };
    },
    deleteLecture({ username, id }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      const user = st.users[uname];
      if (!["lecturer", "admin"].includes(user?.role)) {
        return { ok: false, error: "Chỉ giảng viên và quản trị viên được quản lý bài giảng." };
      }
      const lecture = st.customLectures.find((item) => item.id === id);
      if (!lecture || (user.role !== "admin" && lecture.username !== uname)) {
        return { ok: false, error: "Không tìm thấy bài giảng hoặc bạn không có quyền xóa." };
      }
      st.customLectures = st.customLectures.filter((item) => item.id !== id);
      saveStore(st);
      return { ok: true };
    },
    runSql({ username, db, sql, challengeId }) {
      const res = runSqlLocal(db, sql, challengeId);
      if (res.ok && res.passed && challengeId) {
        const ch = window.BNQ_DATA.sqlChallenges.find((c) => c.id === challengeId);
        this.toggleProgress({ username, itemType: "sql", itemId: challengeId, score: 100, completed: true, xp: ch ? ch.xp : 30 });
      }
      return res;
    },
    getChatGroups() {
      return { groups: loadStore().chatGroups };
    },
    getChatMessages(groupId) {
      const st = loadStore();
      return { messages: st.chatMessages[groupId] || [] };
    },
    getLecturerOverview() {
      const st = loadStore();
      const learners = Object.values(st.users)
        .filter((user) => ["guest", "student"].includes(user.role))
        .map((user) => {
          const progress = st.progress[user.username] || [];
          return {
            username: user.username,
            full_name: user.full_name,
            role: user.role,
            xp: user.xp,
            chapters_done: progress.filter((item) => item.item_type === "chapter").length,
            sql_done: progress.filter((item) => item.item_type === "sql").length,
          };
        });
      return {
        ok: true,
        totalLearners: learners.length,
        activeLearners: learners.filter((learner) => learner.chapters_done || learner.sql_done).length,
        completedSql: learners.reduce((sum, learner) => sum + learner.sql_done, 0),
        learners,
      };
    },
    getAdminUsers() {
      const st = loadStore();
      const users = Object.values(st.users || {}).map((u) => ({
        username: u.username,
        email: u.email,
        full_name: u.full_name,
        role: u.role,
        xp: u.xp || 0,
        streak: u.streak || 0,
      }));
      return { ok: true, users };
    },
    updateUserRole({ targetUsername, role }) {
      const st = loadStore();
      const target = st.users[(targetUsername || "").trim().toLowerCase()];
      if (!target) return { ok: false, error: "Không tìm thấy tài khoản cần cập nhật." };
      if (!["guest", "student", "lecturer", "admin"].includes(role)) {
        return { ok: false, error: "Vai trò không hợp lệ." };
      }
      target.role = role;
      saveStore(st);
      return { ok: true, user: target };
    },
    createGroup({ username, name, topic, description }) {
      const st = loadStore();
      const code = "BNQ" + Math.floor(100 + Math.random() * 900);
      const id = `grp-${Date.now()}`;
      st.chatGroups.unshift({ id, name, topic: topic || "Học nhóm CSDL", description: description || "Nhóm học tập Cơ sở Dữ liệu", invite_code: code, member_count: 1 });
      st.chatMessages[id] = [
        { id: Date.now(), groupId: id, username: "bnq-bot", senderName: "BNQ Study Bot", msgType: "bot", content: `🎉 Nhóm **${name}** đã được tạo! Chia sẻ mã mời **${code}** cho bạn học nhé.`, attachment: {} },
      ];
      saveStore(st);
      return { ok: true, groupId: id, inviteCode: code };
    },
    joinGroup({ inviteCode }) {
      const st = loadStore();
      const grp = st.chatGroups.find((g) => g.invite_code.toUpperCase() === (inviteCode || "").trim().toUpperCase());
      if (!grp) return { ok: false, error: "Không tìm thấy mã mời nhóm." };
      grp.member_count = (grp.member_count || 1) + 1;
      saveStore(st);
      return { ok: true, groupId: grp.id, name: grp.name };
    },
    sendChat({ username, groupId, msgType = "text", content = "", attachment = {} }) {
      const st = loadStore();
      const uname = st.users[username] ? username : "guest";
      st.chatMessages[groupId] = st.chatMessages[groupId] || [];
      st.chatMessages[groupId].push({
        id: Date.now(),
        groupId,
        username: uname,
        senderName: st.users[uname].full_name,
        msgType,
        content,
        attachment,
      });
      if (content.toLowerCase().includes("@bot")) {
        st.chatMessages[groupId].push({
          id: Date.now() + 1,
          groupId,
          username: "bnq-bot",
          senderName: "BNQ Study Bot",
          msgType: "bot",
          content: botReply(content),
          attachment: {},
        });
      }
      saveStore(st);
      return { ok: true };
    },
    getLeaderboard() {
      const st = loadStore();
      const rows = Object.values(st.users)
        .map((u) => {
          const p = st.progress[u.username] || [];
          return {
            username: u.username,
            full_name: u.full_name,
            xp: u.xp,
            streak: u.streak,
            chapters_done: p.filter((x) => x.item_type === "chapter").length,
            sql_done: p.filter((x) => x.item_type === "sql").length,
          };
        })
        .sort((a, b) => b.xp - a.xp);
      return { leaderboard: rows };
    },
  };
})();
