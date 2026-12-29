function initWalkthrough() {
  const lessons = {
    "Chuẩn hóa đến 3NF": [
      ["Dữ liệu ban đầu", "S1 · An · L1 · CNTT · {SQL: 9, ER: 8}", "Một ô chứa nhiều cặp môn và điểm. Tách từng cặp thành một dòng để mỗi giá trị là nguyên tử."],
      ["1NF", "S1 · An · L1 · CNTT · SQL · 9\nS1 · An · L1 · CNTT · ER  · 8", "Giả sử mỗi sinh viên có một điểm cho mỗi môn. Khóa là (Mã SV, Môn). Họ tên và lớp chỉ phụ thuộc vào Mã SV."],
      ["2NF", "SV(Mã SV, Họ tên, Mã lớp, Tên lớp)\nĐIỂM(Mã SV, Môn, Điểm)", "Tách thông tin sinh viên khỏi bảng điểm để loại phụ thuộc bộ phận. Trong SV vẫn còn Mã SV → Mã lớp → Tên lớp."],
      ["3NF", "SV(S1, An, L1)\nLỚP(L1, CNTT)\nĐIỂM(S1, SQL, 9)\nĐIỂM(S1, ER, 8)", "Mỗi mã lớp xác định một tên lớp. Lưu tên lớp tại một nơi để việc đổi tên chỉ cần cập nhật một dòng."]
    ],
    "Phụ thuộc hàm": [
      ["Xét R(A, B, C, D)", "F = { A → B, B → C, AC → D }\nA⁺ = {A}", "Bắt đầu với A. Có thể thêm vế phải khi toàn bộ vế trái đã thuộc bao đóng."],
      ["Áp dụng A → B", "A⁺ = {A, B}", "Đã biết A nên suy ra B. Chưa thể dùng AC → D vì thiếu C."],
      ["Áp dụng B → C", "A⁺ = {A, B, C}", "B vừa được thêm nên có thể suy ra C."],
      ["Áp dụng AC → D", "A⁺ = {A, B, C, D}", "Bao đóng chứa mọi thuộc tính. A là khóa ứng viên vì tập rỗng không suy ra thuộc tính nào trong F."]
    ],
    "Từ ERD đến bảng": [
      ["Xác định thực thể", "LỚP (1) ── có ── (N) SINHVIÊN", "Một lớp có nhiều sinh viên. Trong ví dụ này mỗi sinh viên thuộc đúng một lớp."],
      ["Chọn khóa chính", "LỚP(MaLop PK, TenLop)\nSINHVIEN(MaSV PK, HoTen)", "Mỗi thực thể trở thành một bảng. Mã định danh phân biệt từng dòng trong bảng."],
      ["Đặt khóa ngoại", "SINHVIEN(MaSV PK, HoTen, MaLop FK NOT NULL)\nMaLop → LỚP.MaLop", "Đặt mã lớp ở phía nhiều. Nhiều sinh viên có thể tham chiếu cùng một lớp, còn mỗi dòng chỉ chứa một mã lớp."]
    ],
    "Thứ tự xử lý SQL": [
      ["Truy vấn mẫu", "SELECT Lop, COUNT(*) AS SoSV FROM SV\nWHERE Diem >= 5 GROUP BY Lop ORDER BY Lop", "Mô phỏng thứ tự xử lý logic. Đếm sinh viên đạt theo từng lớp."],
      ["FROM SV", "An · A · 8\nBình · B · 4\nChi · A · 6\nDung · B · 9", "Đọc bốn dòng của bảng mẫu gồm tên, lớp và điểm."],
      ["WHERE Diem >= 5", "An · A · 8\nChi · A · 6\nDung · B · 9", "Loại Bình vì điểm 4 thấp hơn ngưỡng 5."],
      ["GROUP BY Lop", "A → An, Chi\nB → Dung", "Gom các dòng còn lại theo lớp trước khi tính COUNT(*)."],
      ["SELECT và ORDER BY", "Lop | SoSV\n A  | 2\n B  | 1", "Đếm số dòng trong từng nhóm rồi sắp xếp kết quả theo tên lớp."]
    ]
  };
  const panel = $("#walkthrough");
  const select = panel.querySelector("select");
  Object.keys(lessons).forEach(name => select.add(new Option(name, name)));
  const [previous, next] = panel.querySelectorAll("button");
  let index = 0;
  function render() {
    const steps = lessons[select.value];
    const [title, example, explanation] = steps[index];
    panel.querySelector("strong").textContent = (index + 1) + "/" + steps.length + " · " + title;
    panel.querySelector("pre").textContent = example;
    panel.querySelector("p").textContent = explanation;
    previous.disabled = index === 0;
    next.disabled = index === steps.length - 1;
  }
  select.onchange = () => { index = 0; render(); };
  previous.onclick = () => { index--; render(); };
  next.onclick = () => { index++; render(); };
  render();
}
