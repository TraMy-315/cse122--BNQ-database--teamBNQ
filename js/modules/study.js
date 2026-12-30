const Study = (() => {
  function read(key) {
    try {
      const rows = JSON.parse(localStorage.getItem(key));
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }

  function save(key, rows) {
    try {
      localStorage.setItem(key, JSON.stringify(rows));
      return true;
    } catch {
      showToast("Không thể lưu trên trình duyệt này.");
      return false;
    }
  }

  function filter(sidebar) {
    const list = [...sidebar.querySelectorAll(".chapter-nav-item")];
    sidebar.insertAdjacentHTML("afterbegin", `<div class="study-controls">
      <input type="search" class="cream-input" placeholder="Tìm bài…" aria-label="Tìm bài">
      <select class="cream-input" aria-label="Tiến độ">
        <option value="">Tất cả</option><option value="done">Đã học</option><option value="todo">Chưa học</option>
      </select><small hidden>Không có bài phù hợp.</small></div>`);
    const controls = sidebar.firstElementChild;
    const input = controls.querySelector("input");
    const select = controls.querySelector("select");
    input.value = sidebar.dataset.query || "";
    select.value = sidebar.dataset.progress || "";
    function apply() {
      sidebar.dataset.query = input.value;
      sidebar.dataset.progress = select.value;
      for (const item of list) {
        const done = item.dataset.chid ? isDone("chapter", item.dataset.chid) : isDone("custom_lecture", item.dataset.lecid);
        const matches = item.textContent.toLowerCase().includes(input.value.trim().toLowerCase());
        item.hidden = !matches || (select.value && select.value !== (done ? "done" : "todo"));
      }
      controls.querySelector("small").hidden = list.some(item => !item.hidden);
    }
    input.oninput = select.onchange = apply;
    apply();
  }

  function quizHistory(chapter) {
    const key = "bnq:quiz:" + STATE.username + ":" + chapter.id;
    const details = document.createElement("details");
    $("#quizScoreFeedback").after(details);
    function refresh(score) {
      const rows = read(key).filter(row => Number.isFinite(row?.score) && Number.isFinite(row.time));
      if (score !== undefined) {
        rows.unshift({ score, time: Date.now() });
        rows.splice(20);
        if (!save(key, rows)) return;
      }
      details.hidden = !rows.length;
      details.innerHTML = "<summary>Lần làm gần đây trên máy này</summary>" +
        rows.map(row => "<div>" + new Date(row.time).toLocaleString("vi-VN") + " · " + row.score + "%</div>").join("");
    }
    refresh();
    return refresh;
  }

  function cards(reader, lecture) {
    const deck = [...reader.querySelectorAll(".flashcard")];
    const grid = reader.querySelector(".flashcards-grid");
    if (!deck.length) {
      grid.textContent = "Chưa có thẻ ôn tập.";
      return;
    }
    const key = "bnq:cards:" + STATE.username + ":" + lecture.id;
    const ids = lecture.flashcards.map((card, i) => JSON.stringify([i, card.front, card.back]));
    const seen = new Set(read(key).filter(id => ids.includes(id)));
    grid.insertAdjacentHTML("beforebegin", `<div class="study-controls">
      <button type="button">Trước</button><output></output><button type="button">Tiếp</button>
      <button type="button">Xáo trộn</button></div>`);
    const bar = grid.previousElementSibling;
    const [prev, next, shuffle] = bar.querySelectorAll("button");
    let index = 0;
    function display() {
      deck.forEach((card, i) => { card.hidden = i !== index; });
      prev.disabled = index === 0;
      next.disabled = index === deck.length - 1;
      bar.querySelector("output").textContent = "Thẻ " + (index + 1) + "/" + deck.length + " · Đã học " + seen.size;
    }
    deck.forEach((card, i) => {
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.onkeydown = event => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          card.click();
        }
      };
      card.addEventListener("click", () => {
        if (card.dataset.flipped === "1") {
          seen.add(ids[i]);
          save(key, [...seen]);
          display();
        }
      });
    });
    prev.onclick = () => { index--; display(); };
    next.onclick = () => { index++; display(); };
    shuffle.onclick = () => {
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      index = 0;
      display();
    };
    display();
  }

  function editor(deleteButton, lecture) {
    const button = document.createElement("button");
    button.className = deleteButton.className;
    button.textContent = "Sửa bài giảng";
    deleteButton.before(button);
    button.onclick = () => {
      const dialog = document.createElement("dialog");
      dialog.className = "study-editor";
      dialog.innerHTML = `<form>
        <h3>Sửa bài giảng</h3>
        <label>Tiêu đề<input name="heading" required class="cream-input"></label>
        <label>Nội dung học tập<textarea name="content" required maxlength="30000" rows="12" class="cream-input"></textarea></label>
        <small>Hệ thống sẽ tạo lại các phần và thẻ ôn tập. Tệp đính kèm là bản gốc.</small>
        <output role="status"></output>
        <div><button type="submit" class="btn-solid-brown">Lưu</button>
        <button type="button" class="btn-outline-brown">Hủy</button></div>
      </form>`;
      document.body.append(dialog);
      const form = dialog.querySelector("form");
      form.elements.heading.value = lecture.title;
      form.elements.content.value = lecture.rawText;
      dialog.onclose = () => dialog.remove();
      form.querySelector('[type="button"]').onclick = () => dialog.close();
      form.onsubmit = async event => {
        event.preventDefault();
        const title = form.elements.heading.value.trim();
        const rawText = form.elements.content.value.trim();
        const status = form.querySelector("output");
        if (!title || !rawText) {
          status.textContent = "Cần tiêu đề và nội dung.";
          return;
        }
        const submit = form.querySelector("[type=submit]");
        if (submit.disabled) return;
        submit.disabled = true;
        status.textContent = "Đang lưu…";
        const result = await api("/api/lectures/update", "POST", { id: lecture.id, title, rawText });
        submit.disabled = false;
        if (!result.ok) {
          status.textContent = result.error || "Không lưu được bài giảng.";
          return;
        }
        dialog.close();
        showToast("Đã cập nhật bài giảng.");
        await loadBootstrap();
      };
      dialog.showModal();
    };
  }

  return { filter, quizHistory, cards, editor };
})();
