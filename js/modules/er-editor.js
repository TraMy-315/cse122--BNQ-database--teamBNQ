/* Interactive Visual Diagrams & Simulators for BNQ Database */

window.BNQDiagrams = {
  render(type, container, ctx) {
    if (!container) return;
    const fn = this.renderers[type];
    if (fn) {
      fn.call(this, container, ctx || {});
    }
  },

  renderers: {
    file_vs_dbms(el) {
      let mode = "file";
      const draw = () => {
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🖼️ Trực quan: Hệ thống File cổ điển vs Hệ CSDL (DBMS)</span>
              <div class="diagram-controls">
                <button class="diag-btn ${mode === "file" ? "active" : ""}" data-m="file">❌ File rời rạc (Cũ)</button>
                <button class="diag-btn ${mode === "dbms" ? "active" : ""}" data-m="dbms">✅ Hệ CSDL Tập trung (Mới)</button>
              </div>
            </div>
            ${
              mode === "file"
                ? `<svg viewBox="0 0 680 210" style="width:100%;height:auto;">
                    <rect x="16" y="16" width="290" height="178" rx="14" fill="#FEE2E2" stroke="#DC2626" stroke-width="2"/>
                    <text x="161" y="42" text-anchor="middle" font-weight="800" fill="#991B1B" font-size="14">Phòng Kinh Doanh (Sales)</text>
                    <rect x="42" y="62" width="105" height="44" rx="8" fill="#fff" stroke="#DC2626"/>
                    <text x="94" y="88" text-anchor="middle" font-size="12" font-weight="700">SALES.dat</text>
                    <rect x="175" y="62" width="110" height="44" rx="8" fill="#fff" stroke="#DC2626"/>
                    <text x="230" y="88" text-anchor="middle" font-size="12" font-weight="700">CUSTOMER.dat</text>
                    <text x="161" y="142" text-anchor="middle" font-size="12" fill="#7F1D1D">⚠️ Dữ liệu trùng lặp &amp; khó chia sẻ</text>
                    <text x="161" y="162" text-anchor="middle" font-size="11.5" fill="#7F1D1D">Đổi SĐT ở đây, bên Nhân sự vẫn giữ số cũ!</text>

                    <rect x="374" y="16" width="290" height="178" rx="14" fill="#FFEDD5" stroke="#EA580C" stroke-width="2"/>
                    <text x="519" y="42" text-anchor="middle" font-weight="800" fill="#9A3412" font-size="14">Phòng Nhân Sự (Personnel)</text>
                    <rect x="454" y="62" width="130" height="44" rx="8" fill="#fff" stroke="#EA580C"/>
                    <text x="519" y="88" text-anchor="middle" font-size="12" font-weight="700">AGENT.dat</text>
                    <text x="519" y="142" text-anchor="middle" font-size="12" fill="#9A3412">⚠️ Mỗi phòng tự viết code đọc file riêng</text>
                    <text x="519" y="162" text-anchor="middle" font-size="11.5" fill="#9A3412">Bảo mật kém, không truy vấn chéo được</text>
                    <path d="M312 105 L368 105" stroke="#DC2626" stroke-width="3" stroke-dasharray="5,5"/>
                    <text x="340" y="96" text-anchor="middle" font-size="18">🚫</text>
                  </svg>`
                : `<svg viewBox="0 0 680 210" style="width:100%;height:auto;">
                    <rect x="20" y="24" width="150" height="46" rx="10" fill="#fff" stroke="#4E2B15" stroke-width="2"/>
                    <text x="95" y="52" text-anchor="middle" font-weight="700" font-size="13" fill="#4E2B15">Phòng Kinh Doanh</text>
                    <rect x="20" y="84" width="150" height="46" rx="10" fill="#fff" stroke="#4E2B15" stroke-width="2"/>
                    <text x="95" y="112" text-anchor="middle" font-weight="700" font-size="13" fill="#4E2B15">Phòng Nhân Sự</text>
                    <rect x="20" y="144" width="150" height="46" rx="10" fill="#fff" stroke="#4E2B15" stroke-width="2"/>
                    <text x="95" y="172" text-anchor="middle" font-weight="700" font-size="13" fill="#4E2B15">Phòng Kế Toán</text>

                    <path d="M174 47 L256 100 M174 107 L256 107 M174 167 L256 114" stroke="#4E2B15" stroke-width="2.5"/>
                    <rect x="260" y="64" width="150" height="86" rx="16" fill="#4E2B15"/>
                    <text x="335" y="102" text-anchor="middle" fill="#FFE074" font-weight="800" font-size="16">DBMS</text>
                    <text x="335" y="124" text-anchor="middle" fill="#FFFDF8" font-size="11.5">Kiểm soát quyền, Backup</text>
                    <text x="335" y="139" text-anchor="middle" fill="#FFFDF8" font-size="11.5">&amp; Tránh Deadlock</text>
                    <path d="M414 107 L484 107" stroke="#16A34A" stroke-width="3.5"/>

                    <ellipse cx="565" cy="54" rx="68" ry="18" fill="#86EFAC" stroke="#15803D" stroke-width="2.5"/>
                    <path d="M497 54V162C497 172 527 180 565 180C603 180 633 172 633 162V54" fill="#DCFCE7" stroke="#15803D" stroke-width="2.5"/>
                    <text x="565" y="96" text-anchor="middle" font-weight="800" font-size="13" fill="#14532D">CSDL Thống Nhất</text>
                    <text x="565" y="118" text-anchor="middle" font-size="11.5" fill="#166534">Employees · Customers</text>
                    <text x="565" y="136" text-anchor="middle" font-size="11.5" fill="#166534">Sales · Accounts</text>
                    <text x="565" y="158" text-anchor="middle" font-size="11.5" font-weight="700" fill="#15803D">✅ Nhất quán 100%</text>
                  </svg>`
            }
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            mode = b.dataset.m;
            draw();
          })
        );
      };
      draw();
    },

    dbms_architecture(el) {
      const items = [
        { k: "hw", label: "Phần cứng", desc: "Máy chủ, ổ đĩa lưu trữ thứ cấp, mạng truyền tải dữ liệu." },
        { k: "sw", label: "Phần mềm (DBMS)", desc: "Hệ điều hành + Hệ quản trị CSDL (SQL Server, MySQL, PostgreSQL, Oracle) + App." },
        { k: "ppl", label: "Con người", desc: "DBA (Quản trị), Thiết kế CSDL, Lập trình viên & Người dùng cuối." },
        { k: "proc", label: "Thủ tục", desc: "Quy tắc vận hành, backup/restore định kỳ và quy định phân quyền." },
        { k: "data", label: "Dữ liệu + Từ điển DL", desc: "Dữ liệu thực tế + Metadata (Data Dictionary) mô tả cấu trúc các bảng." },
      ];
      let active = 0;
      const draw = () => {
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🏛️ Bấm vào từng mảnh ghép trong Hệ CSDL (5 Thành phần)</span>
              <div class="diagram-controls">
                ${items.map((it, i) => `<button class="diag-btn ${i === active ? "active" : ""}" data-i="${i}">${it.label}</button>`).join("")}
              </div>
            </div>
            <div style="background:#fff;border:1.5px solid #E4D5C1;border-radius:12px;padding:14px;">
              <strong style="color:#4E2B15;font-size:15px;">${items[active].label}</strong>
              <p style="margin:6px 0 0;font-size:13.5px;color:#523828;">${items[active].desc}</p>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            active = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },

    data_models_compare(el) {
      const models = [
        {
          name: "Phân cấp (Tree)",
          svg: `<svg viewBox="0 0 540 140" style="width:100%;max-width:540px;"><rect x="200" y="10" width="140" height="32" rx="8" fill="#4E2B15"/><text x="270" y="30" text-anchor="middle" fill="#fff" font-size="12" font-weight="700">Trường ĐH</text><path d="M270 42 L130 78 M270 42 L410 78" stroke="#4E2B15" stroke-width="2"/><rect x="60" y="78" width="140" height="32" rx="8" fill="#906459"/><text x="130" y="98" text-anchor="middle" fill="#fff" font-size="12">Khoa CNTT</text><rect x="340" y="78" width="140" height="32" rx="8" fill="#906459"/><text x="410" y="98" text-anchor="middle" fill="#fff" font-size="12">Khoa Kinh tế</text></svg>`,
          note: "Cấu trúc cây: 1 con chỉ thuộc đúng 1 cha (1-n).",
        },
        {
          name: "Mạng (Network)",
          svg: `<svg viewBox="0 0 540 140" style="width:100%;max-width:540px;"><rect x="40" y="18" width="120" height="34" rx="6" fill="#fff" stroke="#4E2B15" stroke-width="2"/><text x="100" y="39" text-anchor="middle" font-size="12" font-weight="700">PHONG</text><rect x="210" y="84" width="120" height="34" rx="6" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/><text x="270" y="105" text-anchor="middle" font-size="12" font-weight="700">NHANVIEN</text><rect x="380" y="18" width="120" height="34" rx="6" fill="#fff" stroke="#4E2B15" stroke-width="2"/><text x="440" y="39" text-anchor="middle" font-size="12" font-weight="700">CONGVIEC</text><path d="M100 52 L235 84 M440 52 L305 84" stroke="#4E2B15" stroke-width="2"/></svg>`,
          note: "Đồ thị có hướng: 1 nút có thể liên kết nhiều nút chủ (1-1, 1-n, n-1, đệ quy).",
        },
        {
          name: "Quan hệ (Bảng)",
          svg: `<svg viewBox="0 0 540 140" style="width:100%;max-width:540px;"><rect x="60" y="16" width="420" height="30" fill="#4E2B15"/><text x="130" y="36" fill="#FFE074" font-size="12" font-weight="700">MaSV</text><text x="260" y="36" fill="#FFE074" font-size="12" font-weight="700">TenSV</text><text x="400" y="36" fill="#FFE074" font-size="12" font-weight="700">Que</text><rect x="60" y="46" width="420" height="34" fill="#fff" stroke="#E4D5C1"/><text x="130" y="67" font-size="12">SV1</text><text x="260" y="67" font-size="12">Nguyễn Văn Anh</text><text x="400" y="67" font-size="12">Hà Nội</text><rect x="60" y="80" width="420" height="34" fill="#FAF6EE" stroke="#E4D5C1"/><text x="130" y="101" font-size="12">SV2</text><text x="260" y="101" font-size="12">Phạm Ngọc Bình</text><text x="400" y="101" font-size="12">Hải Phòng</text></svg>`,
          note: "Nền tảng của SQL hiện đại: mọi thứ lưu trong bảng 2 chiều (Hàng x Cột).",
        },
        {
          name: "Thực thể - Liên kết (ER)",
          svg: `<svg viewBox="0 0 540 140" style="width:100%;max-width:540px;"><rect x="40" y="50" width="120" height="40" fill="#fff" stroke="#4E2B15" stroke-width="2.5"/><text x="100" y="75" text-anchor="middle" font-weight="700" font-size="12">SINHVIEN</text><polygon points="270,38 330,70 270,102 210,70" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/><text x="270" y="75" text-anchor="middle" font-weight="700" font-size="12">thi</text><rect x="380" y="50" width="120" height="40" fill="#fff" stroke="#4E2B15" stroke-width="2.5"/><text x="440" y="75" text-anchor="middle" font-weight="700" font-size="12">MONHOC</text><path d="M160 70 L210 70 M330 70 L380 70" stroke="#4E2B15" stroke-width="2"/></svg>`,
          note: "Dùng hình chữ nhật (Thực thể), hình thoi (Liên kết), oval (Thuộc tính) để thiết kế ở mức khái niệm.",
        },
        {
          name: "Hướng đối tượng",
          svg: `<svg viewBox="0 0 540 140" style="width:100%;max-width:540px;"><rect x="170" y="14" width="200" height="110" rx="14" fill="#fff" stroke="#4E2B15" stroke-width="2.5"/><line x1="170" y1="46" x2="370" y2="46" stroke="#4E2B15" stroke-width="2"/><text x="270" y="34" text-anchor="middle" font-weight="800" font-size="13">Class: NHANVIEN</text><text x="186" y="68" font-size="12">+ MaNV, TenNV, Luong</text><text x="186" y="92" font-size="12" fill="#445DE6">+ tinhLuong(), capNhat()</text></svg>`,
          note: "Đóng gói thuộc tính + phương thức thành đối tượng, hỗ trợ kế thừa và đa phương tiện.",
        },
      ];
      let idx = 2;
      const draw = () => {
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🧬 So sánh trực quan 5 Mô hình Dữ liệu</span>
              <div class="diagram-controls">
                ${models.map((m, i) => `<button class="diag-btn ${i === idx ? "active" : ""}" data-i="${i}">${m.name}</button>`).join("")}
              </div>
            </div>
            <div style="text-align:center;background:#fff;border-radius:12px;padding:12px;border:1px solid #E4D5C1;">
              ${models[idx].svg}
              <p style="margin:6px 0 0;font-size:13px;color:#4E2B15;font-weight:600;">${models[idx].note}</p>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            idx = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },

    design_pipeline(el) {
      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header"><span class="diagram-title">📐 4 Giai đoạn Thiết kế Cơ sở Dữ liệu (Slide 4–5 Ch.2)</span></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;">
            <div style="background:#fff;border:2px solid #4E2B15;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:20px;">1️⃣</div><strong style="font-size:13px;">Phân tích Yêu cầu</strong>
              <p style="font-size:11.5px;margin:4px 0 0;color:#725544;">Thu thập quy tắc nghiệp vụ bài toán thực tế</p>
            </div>
            <div style="background:#FEF3C7;border:2px solid #D97706;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:20px;">2️⃣</div><strong style="font-size:13px;">Thiết kế Khái niệm</strong>
              <p style="font-size:11.5px;margin:4px 0 0;color:#78350F;">Vẽ sơ đồ <strong>Mô hình ER</strong> (độc lập DBMS)</p>
            </div>
            <div style="background:#DBEAFE;border:2px solid #2563EB;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:20px;">3️⃣</div><strong style="font-size:13px;">Thiết kế Logic</strong>
              <p style="font-size:11.5px;margin:4px 0 0;color:#1E3A8A;">Chuyển ER sang <strong>Lược đồ Quan hệ</strong> (các bảng)</p>
            </div>
            <div style="background:#DCFCE7;border:2px solid #16A34A;border-radius:12px;padding:12px;text-align:center;">
              <div style="font-size:20px;">4️⃣</div><strong style="font-size:13px;">Thiết kế Vật lý</strong>
              <p style="font-size:11.5px;margin:4px 0 0;color:#14532D;">Cài đặt SQL, Index, lưu trữ trên ổ đĩa</p>
            </div>
          </div>
        </div>`;
    },

    er_notation(el) {
      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header"><span class="diagram-title">🎨 Bảng tra Ký hiệu chuẩn Mô hình ER (Slide 40 Ch.2)</span></div>
          <svg viewBox="0 0 680 215" style="width:100%;height:auto;background:#fff;border-radius:12px;border:1px solid #E4D5C1;">
            <!-- Entity -->
            <rect x="24" y="20" width="110" height="34" fill="#FFF9EE" stroke="#4E2B15" stroke-width="2.5"/>
            <text x="79" y="42" text-anchor="middle" font-size="12" font-weight="700">SINHVIEN</text>
            <text x="79" y="72" text-anchor="middle" font-size="11.5" fill="#725544">Thực thể mạnh</text>

            <!-- Weak Entity -->
            <rect x="174" y="18" width="114" height="38" fill="#FFF9EE" stroke="#4E2B15" stroke-width="2"/>
            <rect x="179" y="23" width="104" height="28" fill="none" stroke="#4E2B15" stroke-width="1.8"/>
            <text x="231" y="41" text-anchor="middle" font-size="11.5" font-weight="700">DEPENDENT</text>
            <text x="231" y="72" text-anchor="middle" font-size="11.5" fill="#725544">Thực thể yếu</text>

            <!-- Relationship -->
            <polygon points="385,14 435,38 385,62 335,38" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/>
            <text x="385" y="42" text-anchor="middle" font-size="12" font-weight="700">Tham gia</text>
            <text x="385" y="72" text-anchor="middle" font-size="11.5" fill="#725544">Liên kết (Động từ)</text>

            <!-- Identifying Relationship -->
            <polygon points="555,12 612,38 555,64 498,38" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/>
            <polygon points="555,18 600,38 555,58 510,38" fill="none" stroke="#4E2B15" stroke-width="1.5"/>
            <text x="555" y="42" text-anchor="middle" font-size="11" font-weight="700">Phụ thuộc</text>
            <text x="555" y="72" text-anchor="middle" font-size="11.5" fill="#725544">Liên kết xác định</text>

            <!-- Key Attribute -->
            <ellipse cx="79" cy="128" rx="52" ry="20" fill="#FEF08A" stroke="#4E2B15" stroke-width="2"/>
            <text x="79" y="132" text-anchor="middle" font-size="12" font-weight="800" text-decoration="underline">MaSV</text>
            <text x="79" y="165" text-anchor="middle" font-size="11.5" fill="#725544">Thuộc tính Khóa</text>

            <!-- Multivalued -->
            <ellipse cx="231" cy="128" rx="55" ry="22" fill="#fff" stroke="#4E2B15" stroke-width="2"/>
            <ellipse cx="231" cy="128" rx="48" ry="16" fill="none" stroke="#4E2B15" stroke-width="1.5"/>
            <text x="231" y="132" text-anchor="middle" font-size="11.5" font-weight="700">DiaDiem</text>
            <text x="231" y="165" text-anchor="middle" font-size="11.5" fill="#725544">Đa trị (Oval kép)</text>

            <!-- Derived -->
            <ellipse cx="385" cy="128" rx="52" ry="20" fill="#fff" stroke="#4E2B15" stroke-width="2" stroke-dasharray="4,3"/>
            <text x="385" y="132" text-anchor="middle" font-size="12" font-weight="700">Tuổi</text>
            <text x="385" y="165" text-anchor="middle" font-size="11.5" fill="#725544">Suy diễn (Nét đứt)</text>

            <!-- Composite -->
            <ellipse cx="555" cy="134" rx="34" ry="15" fill="#fff" stroke="#4E2B15" stroke-width="2"/>
            <text x="555" y="138" text-anchor="middle" font-size="11" font-weight="700">HoTen</text>
            <ellipse cx="508" cy="100" rx="22" ry="11" fill="#fff" stroke="#4E2B15" stroke-width="1.5"/>
            <text x="508" y="104" text-anchor="middle" font-size="9.5">Ho</text>
            <ellipse cx="602" cy="100" rx="22" ry="11" fill="#fff" stroke="#4E2B15" stroke-width="1.5"/>
            <text x="602" y="104" text-anchor="middle" font-size="9.5">Ten</text>
            <line x1="538" y1="122" x2="518" y2="110" stroke="#4E2B15" stroke-width="1.5"/>
            <line x1="572" y1="122" x2="592" y2="110" stroke="#4E2B15" stroke-width="1.5"/>
            <text x="555" y="165" text-anchor="middle" font-size="11.5" fill="#725544">Thuộc tính Tổ hợp</text>

            <text x="340" y="198" text-anchor="middle" font-size="12" font-weight="700" fill="#4E2B15">Nét đơn (min=0: Bộ phận) · Nét kép (min≥1: Toàn bộ tham gia bắt buộc)</text>
          </svg>
        </div>`;
    },

    company_er_explorer(el) {
      const info = {
        EMPLOYEE: "<strong>EMPLOYEE (Thực thể mạnh)</strong>: Khóa <u>Ssn</u>. Thuộc tính tổ hợp Name(Fname, Minit, Lname), Salary, Sex, Birth_date, Address. Tự liên kết đệ quy 1-N (Supervision).",
        DEPARTMENT: "<strong>DEPARTMENT (Thực thể mạnh)</strong>: Khóa <u>Number</u>, <u>Name</u>. Thuộc tính đa trị {Locations}. Liên kết 1-1 MANAGES với EMPLOYEE (tham gia toàn bộ -> nét kép) kèm thuộc tính Start_date.",
        PROJECT: "<strong>PROJECT (Thực thể mạnh)</strong>: Khóa <u>Number</u>, <u>Name</u>. Do DEPARTMENT điều hành (CONTROLS 1-N) và nhiều EMPLOYEE tham gia (WORKS_ON M-N có thuộc tính Hours).",
        DEPENDENT: "<strong>DEPENDENT (Thực thể yếu)</strong>: Khóa cục bộ Dependent_name, phụ thuộc hoàn toàn vào EMPLOYEE qua liên kết xác định DEPENDENTS_OF (1-N).",
      };
      let picked = "EMPLOYEE";
      const draw = () => {
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🏢 Khám phá Sơ đồ ER CSDL COMPANY (Bấm vào từng thực thể)</span>
              <div class="diagram-controls">
                ${Object.keys(info).map((k) => `<button class="diag-btn ${picked === k ? "active" : ""}" data-k="${k}">${k}</button>`).join("")}
              </div>
            </div>
            <svg viewBox="0 0 680 220" style="width:100%;height:auto;background:#fff;border-radius:12px;border:1px solid #E4D5C1;">
              <!-- Lines -->
              <line x1="150" y1="68" x2="290" y2="68" stroke="#4E2B15" stroke-width="2.5"/>
              <line x1="370" y1="68" x2="490" y2="68" stroke="#4E2B15" stroke-width="5"/>
              <line x1="370" y1="68" x2="490" y2="68" stroke="#fff" stroke-width="1.5"/>
              <text x="175" y="60" font-size="11" font-weight="700">1</text>
              <text x="468" y="60" font-size="11" font-weight="700">1</text>

              <line x1="100" y1="95" x2="100" y2="155" stroke="#4E2B15" stroke-width="2.5"/>
              <line x1="150" y1="175" x2="270" y2="175" stroke="#4E2B15" stroke-width="2.5"/>
              <line x1="350" y1="175" x2="490" y2="175" stroke="#4E2B15" stroke-width="2.5"/>
              <text x="165" y="168" font-size="11" font-weight="700">M</text>
              <text x="470" y="168" font-size="11" font-weight="700">N</text>

              <line x1="555" y1="92" x2="555" y2="150" stroke="#4E2B15" stroke-width="2"/>
              <text x="564" y="125" font-size="11" font-weight="700">CONTROLS (1-N)</text>

              <!-- Diamonds -->
              <polygon points="330,44 375,68 330,92 285,68" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/>
              <text x="330" y="72" text-anchor="middle" font-size="10.5" font-weight="700">MANAGES</text>

              <polygon points="310,152 356,175 310,198 264,175" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/>
              <text x="310" y="179" text-anchor="middle" font-size="10" font-weight="700">WORKS_ON</text>

              <!-- Entities -->
              <g style="cursor:pointer" data-k="EMPLOYEE">
                <rect x="30" y="44" width="125" height="48" rx="6" fill="${picked === "EMPLOYEE" ? "#4E2B15" : "#FFF9EE"}" stroke="#4E2B15" stroke-width="2.5"/>
                <text x="92" y="73" text-anchor="middle" font-weight="800" font-size="13" fill="${picked === "EMPLOYEE" ? "#FFE074" : "#4E2B15"}">EMPLOYEE</text>
              </g>
              <g style="cursor:pointer" data-k="DEPARTMENT">
                <rect x="490" y="44" width="145" height="48" rx="6" fill="${picked === "DEPARTMENT" ? "#4E2B15" : "#FFF9EE"}" stroke="#4E2B15" stroke-width="2.5"/>
                <text x="562" y="73" text-anchor="middle" font-weight="800" font-size="13" fill="${picked === "DEPARTMENT" ? "#FFE074" : "#4E2B15"}">DEPARTMENT</text>
              </g>
              <g style="cursor:pointer" data-k="PROJECT">
                <rect x="490" y="150" width="145" height="48" rx="6" fill="${picked === "PROJECT" ? "#4E2B15" : "#FFF9EE"}" stroke="#4E2B15" stroke-width="2.5"/>
                <text x="562" y="179" text-anchor="middle" font-weight="800" font-size="13" fill="${picked === "PROJECT" ? "#FFE074" : "#4E2B15"}">PROJECT</text>
              </g>
              <g style="cursor:pointer" data-k="DEPENDENT">
                <rect x="30" y="150" width="125" height="48" rx="6" fill="${picked === "DEPENDENT" ? "#4E2B15" : "#FFF9EE"}" stroke="#4E2B15" stroke-width="2"/>
                <rect x="35" y="155" width="115" height="38" rx="4" fill="none" stroke="${picked === "DEPENDENT" ? "#FFE074" : "#4E2B15"}" stroke-width="1.5"/>
                <text x="92" y="178" text-anchor="middle" font-weight="800" font-size="12" fill="${picked === "DEPENDENT" ? "#FFE074" : "#4E2B15"}">DEPENDENT</text>
              </g>
            </svg>
            <div style="margin-top:10px;background:#fff;padding:12px 14px;border-radius:10px;border:1px solid #E4D5C1;font-size:13.5px;">
              ${info[picked]}
            </div>
          </div>`;
        el.querySelectorAll("[data-k]").forEach((n) =>
          n.addEventListener("click", () => {
            picked = n.dataset.k;
            draw();
          })
        );
      };
      draw();
    },

    relational_anatomy(el) {
      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header"><span class="diagram-title">📊 Giải phẫu Bảng Quan hệ SINHVIEN(<u>Masv</u>, Tensv, Que, <span style="border-bottom:2px dashed #4E2B15;">Malop</span>)</span></div>
          <table class="data-table">
            <thead><tr><th><u>Masv</u> (Khóa chính PK)</th><th>Tensv (Thuộc tính)</th><th>Que (Miền giá trị: Tỉnh/TP)</th><th>Malop (Khóa ngoại FK)</th></tr></thead>
            <tbody>
              <tr><td><strong>Sv1</strong></td><td>Nguyễn Văn Anh</td><td>Hà Nội</td><td>TH1</td></tr>
              <tr style="background:#FEF3C7;"><td><strong>Sv2</strong></td><td>Phạm Ngọc Bình</td><td>Hải Phòng</td><td>TH1 ← <em>1 Bộ (Tuple / Bản ghi)</em></td></tr>
              <tr><td><strong>Sv3</strong></td><td>Nguyễn Hoa Cúc</td><td>Quảng Ninh</td><td>TH2</td></tr>
            </tbody>
          </table>
          <p style="font-size:12.5px;color:#725544;margin:8px 0 0;">• <strong>Siêu khóa</strong>: {Masv}, {Masv, Tensv}... | • <strong>Khóa dự tuyển</strong>: {Masv} (tối giản) | • <strong>Ngôi của quan hệ</strong>: 4 (có 4 cột).</p>
        </div>`;
    },

    rbtv_types(el) {
      let valid = true;
      const draw = () => {
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🛡️ Mô phỏng Kiểm tra Ràng buộc Toàn vẹn (Ví dụ 4.2: HOADON - CHITIETHD)</span>
              <div class="diagram-controls">
                <button class="diag-btn ${valid ? "active" : ""}" data-v="1">✅ Dữ liệu Hợp lệ</button>
                <button class="diag-btn ${!valid ? "active" : ""}" data-v="0">❌ Thử Vi phạm RBTV</button>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #E4D5C1;font-size:12.5px;">
                <strong>HOADON</strong> (Sohoadon, Soloaihang, Tongtrigia)
                <div><code>HD01</code> | Loại: <strong>1</strong> | Tổng: <strong>100.000</strong></div>
              </div>
              <div style="background:${valid ? "#DCFCE7" : "#FEE2E2"};padding:10px;border-radius:10px;border:1.5px solid ${valid ? "#16A34A" : "#DC2626"};font-size:12.5px;">
                <strong>CHITIETHD</strong> (Sohoadon, Mahang, SL, DonGia, TriGia)
                ${
                  valid
                    ? `<div><code>HD01</code> | <code>H01</code> | SL: 2 | ĐG: 50.000 | TG: <strong>100.000</strong> ✅</div>
                       <div style="margin-top:4px;color:#14532D;">Khớp khóa ngoại H01, TriGia = SL*DG, Tongtrigia = SUM(TriGia)!</div>`
                    : `<div><code>HD01</code> | <code>H999</code> | SL: -1 | ĐG: 50.000 | TG: <strong>999.000</strong> ❌</div>
                       <div style="margin-top:4px;color:#991B1B;">Vi phạm 3 RBTV: (1) H999 không có trong DMHANG (Khóa ngoại), (2) SL &lt; 0 (Miền giá trị), (3) TriGia ≠ SL*DG (Liên thuộc tính)!</div>`
                }
              </div>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            valid = b.dataset.v === "1";
            draw();
          })
        );
      };
      draw();
    },

    relational_algebra_sim(el) {
      const ops = [
        {
          id: "sel",
          label: "σ Chọn (A > 2)",
          expr: "σ_{A > 2}(R1)",
          explain: "Lọc các bộ trong R1 có giá trị cột A > 2.",
          leftTitle: "R1(A, B, C)",
          leftCols: ["A", "B", "C"],
          leftRows: [[1, 2, 3], [4, 5, 6], [7, 8, 9]],
          resCols: ["A", "B", "C"],
          resRows: [[4, 5, 6], [7, 8, 9]],
        },
        {
          id: "proj",
          label: "π Chiếu (Que)",
          expr: "Π_{Que}(SINHVIEN)",
          explain: "Trích cột Que và TỰ ĐỘNG LOẠI BỎ giá trị trùng lặp (Hà Nội chỉ xuất hiện 1 lần!).",
          leftTitle: "SINHVIEN",
          leftCols: ["Masv", "Tensv", "Que"],
          leftRows: [["Sv1", "Anh", "Hà Nội"], ["Sv2", "Bình", "Hải Phòng"], ["Sv3", "Cúc", "Quảng Ninh"], ["Sv4", "Linh", "Hà Nội"]],
          resCols: ["Que"],
          resRows: [["Hà Nội"], ["Hải Phòng"], ["Quảng Ninh"]],
        },
        {
          id: "union",
          label: "∪ Hợp",
          expr: "R1 ∪ R2",
          explain: "Gộp tất cả các bộ thuộc R1 hoặc R2 (bỏ bộ trùng (1,2,3)).",
          leftTitle: "R1 & R2 (Slide 87)",
          leftCols: ["Nguồn", "A", "B", "C"],
          leftRows: [["R1", 1, 2, 3], ["R1", 4, 5, 6], ["R1", 7, 8, 9], ["R2", 3, 1, 4], ["R2", 1, 2, 3], ["R2", 5, 3, 1]],
          resCols: ["A", "B", "C"],
          resRows: [[1, 2, 3], [4, 5, 6], [7, 8, 9], [3, 1, 4], [5, 3, 1]],
        },
        {
          id: "inter",
          label: "∩ Giao",
          expr: "R1 ∩ R2",
          explain: "Chỉ lấy các bộ xuất hiện ĐỒNG THỜI ở cả R1 và R2.",
          leftTitle: "R1 & R2",
          leftCols: ["Nguồn", "A", "B", "C"],
          leftRows: [["R1", 1, 2, 3], ["R1", 4, 5, 6], ["R2", 3, 1, 4], ["R2", 1, 2, 3]],
          resCols: ["A", "B", "C"],
          resRows: [[1, 2, 3]],
        },
        {
          id: "minus",
          label: "− Hiệu",
          expr: "R1 − R2",
          explain: "Lấy các bộ có trong R1 nhưng KHÔNG có trong R2.",
          leftTitle: "R1 & R2",
          leftCols: ["Nguồn", "A", "B", "C"],
          leftRows: [["R1", 1, 2, 3], ["R1", 4, 5, 6], ["R1", 7, 8, 9], ["R2", 1, 2, 3], ["R2", 3, 1, 4]],
          resCols: ["A", "B", "C"],
          resRows: [[4, 5, 6], [7, 8, 9]],
        },
        {
          id: "join",
          label: "⋈ Kết nối & Left Join",
          expr: "Student ⋈_{Id=SID} Enrol",
          explain: "Ghép các sinh viên với khóa học đã đăng ký; Mary (8452) chưa đăng ký nên bị loại ở Inner Join (nhưng được giữ lại với NULL nếu dùng Left Join!).",
          leftTitle: "Student & Enrol (Slide 63)",
          leftCols: ["Id", "Name", "SID / Course"],
          leftRows: [[1108, "Robert", "1108 -> 113"], [3936, "Glen", "3936 -> 101"], [8507, "Norman", "8507 -> 101"], [8452, "Mary", "(Không có trong Enrol)"]],
          resCols: ["Id", "Name", "Course"],
          resRows: [[1108, "Robert", 113], [3936, "Glen", 101], [8507, "Norman", 101]],
        },
        {
          id: "div",
          label: "÷ Phép Chia",
          expr: "PHANCONG ÷ KHOAHOC",
          explain: "Slide 52: Tìm môn học được dạy ở TẤT CẢ các khóa {K60, K61}. Chỉ có 'Tiếng Anh' xuất hiện cùng cả K60 và K61!",
          leftTitle: "PHANCONG ÷ KHOAHOC{k60, k61}",
          leftCols: ["MonHoc", "Khoahoc"],
          leftRows: [["Tiếng Anh", "K60"], ["Kỹ thuật LT", "K61"], ["Tiếng Anh", "K61"], ["CSDL", "K60"], ["HQTCSDL", "K61"]],
          resCols: ["MonHoc"],
          resRows: [["Tiếng Anh"]],
        },
      ];
      let active = 0;
      const draw = () => {
        const op = ops[active];
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🧮 Mô phỏng Đại số Quan hệ: <code>${op.expr}</code></span>
              <div class="diagram-controls">
                ${ops.map((o, i) => `<button class="diag-btn ${i === active ? "active" : ""}" data-i="${i}">${o.label}</button>`).join("")}
              </div>
            </div>
            <p style="margin:0 0 10px;font-size:13px;color:#4E2B15;">${op.explain}</p>
            <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:14px;align-items:start;">
              <div>
                <strong style="font-size:12.5px;">Bảng nguồn (${op.leftTitle})</strong>
                <table class="data-table"><thead><tr>${op.leftCols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
                <tbody>${op.leftRows.map((r) => `<tr>${r.map((v) => `<td>${v}</td>`).join("")}</tr>`).join("")}</tbody></table>
              </div>
              <div>
                <strong style="font-size:12.5px;color:#15803D;">👉 Kết quả</strong>
                <table class="data-table"><thead><tr>${op.resCols.map((c) => `<th>${c}</th>`).join("")}</tr></thead>
                <tbody>${op.resRows.map((r) => `<tr style="background:#DCFCE7;">${r.map((v) => `<td><strong>${v}</strong></td>`).join("")}</tr>`).join("")}</tbody></table>
              </div>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            active = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },

    er_to_relational(el) {
      const rules = [
        { title: "QT1: Thực thể mạnh", er: "[EMPLOYEE] với Name(Fname, Lname), Ssn", rel: "EMPLOYEE(<u>Ssn</u>, Fname, Lname, ...)" },
        { title: "QT2: Thực thể yếu", er: "[EMPLOYEE] —<1:N>— [[DEPENDENT]]", rel: "DEPENDENT(<u><span style='border-bottom:1.5px dashed'>Essn</span>, Dependent_name</u>, Sex, Bdate)" },
        { title: "QT3: Liên kết 1-1", er: "[EMPLOYEE] —1— <MANAGES(StartDate)> ==1== [DEPARTMENT]", rel: "DEPARTMENT(<u>Dnumber</u>, Dname, <span style='border-bottom:1.5px dashed'>Mgr_ssn</span>, Mgr_start_date)" },
        { title: "QT4: Liên kết 1-N", er: "[DEPARTMENT] —1— <WORKS_FOR> —N— [EMPLOYEE]", rel: "EMPLOYEE(..., <span style='border-bottom:1.5px dashed'>Dno</span>)" },
        { title: "QT5: Liên kết M-N", er: "[EMPLOYEE] —M— <WORKS_ON(Hours)> —N— [PROJECT]", rel: "Tạo bảng mới: WORKS_ON(<u>Essn, Pno</u>, Hours)" },
        { title: "QT6: Thuộc tính đa trị", er: "[DEPARTMENT] — ((Locations))", rel: "Tạo bảng mới: DEPT_LOCATIONS(<u>Dnumber, Dlocation</u>)" },
        { title: "QT7: Liên kết bậc > 2", er: "[SUPPLIER] + [PROJECT] + [PART] — <SUPPLY(Qty)>", rel: "SUPPLY(<u>SName, ProjName, PartNo</u>, Quantity)" },
        { title: "QT8: Cha - Con", er: "EMPLOYEE -> (SECRETARY, TECHNICIAN, ENGINEER)", rel: "4 lựa chọn: Tách bảng cha + bảng con cùng khóa Ssn, hoặc gộp 1 bảng kèm cột JobType" },
      ];
      let idx = 4;
      const draw = () => {
        const r = rules[idx];
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🔄 Bộ chuyển đổi 8 Quy tắc ER → Quan hệ (Slide 72–86 Ch.3)</span>
              <div class="diagram-controls">
                ${rules.map((x, i) => `<button class="diag-btn ${i === idx ? "active" : ""}" data-i="${i}">QT${i + 1}</button>`).join("")}
              </div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div style="background:#FFF9EE;border:1.5px solid #D97706;border-radius:12px;padding:12px;">
                <div style="font-size:11.5px;font-weight:700;color:#B45309;">TRÊN SƠ ĐỒ ER (${r.title})</div>
                <div style="margin-top:6px;font-family:'JetBrains Mono',monospace;font-size:13px;">${r.er}</div>
              </div>
              <div style="background:#DCFCE7;border:1.5px solid #16A34A;border-radius:12px;padding:12px;">
                <div style="font-size:11.5px;font-weight:700;color:#15803D;">👉 SANG LƯỢC ĐỒ QUAN HỆ</div>
                <div style="margin-top:6px;font-family:'JetBrains Mono',monospace;font-size:13px;">${r.rel}</div>
              </div>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            idx = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },

    sql_ddl_dml_cheatsheet(el) {
      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header"><span class="diagram-title">🛠️ Sổ tay nhanh DDL &amp; DML (Slide 16–32 Ch.4)</span></div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:12.5px;">
            <div style="background:#1E293B;color:#E2E8F0;padding:12px;border-radius:12px;font-family:'JetBrains Mono',monospace;">
              <div style="color:#FFE074;font-weight:700;margin-bottom:4px;">-- DDL: Tạo bảng có ràng buộc</div>
              CREATE TABLE ChitietHD(<br/>
              &nbsp;&nbsp;Sohd CHAR(5) NOT NULL,<br/>
              &nbsp;&nbsp;Mah CHAR(5) NOT NULL,<br/>
              &nbsp;&nbsp;Slban INT CHECK (Slban &gt;= 0),<br/>
              &nbsp;&nbsp;PRIMARY KEY (Sohd, Mah),<br/>
              &nbsp;&nbsp;FOREIGN KEY (Sohd) REFERENCES HOADON(Sohd)<br/>
              );
            </div>
            <div style="background:#1E293B;color:#E2E8F0;padding:12px;border-radius:12px;font-family:'JetBrains Mono',monospace;">
              <div style="color:#7DD3FC;font-weight:700;margin-bottom:4px;">-- DML: Thêm, Sửa, Xóa</div>
              INSERT INTO KHACH VALUES ('K2000', N'Đinh Gia Linh', N'Hà Nội', '048570581');<br/><br/>
              UPDATE HANG SET SLTon = SLTon - 5 WHERE Mah = 'H01';<br/><br/>
              DELETE FROM KHACH WHERE Diachi LIKE 'Hải Phòng';
            </div>
          </div>
        </div>`;
    },

    sql_execution_order(el) {
      const steps = [
        { k: "1. FROM", d: "Lấy dữ liệu từ các bảng nguồn (và JOIN nếu có)." },
        { k: "2. WHERE", d: "Lọc từng dòng thô thỏa điều kiện (chưa dùng được SUM/COUNT!)." },
        { k: "3. GROUP BY", d: "Gom các dòng có cùng giá trị vào từng nhóm." },
        { k: "4. HAVING", d: "Lọc từng nhóm sau khi đã tính COUNT/SUM/AVG/MAX/MIN." },
        { k: "5. SELECT", d: "Chọn cột hiển thị, đặt bí danh AS, loại trùng DISTINCT." },
        { k: "6. ORDER BY", d: "Sắp xếp tăng (ASC) hoặc giảm (DESC)." },
        { k: "7. TOP / LIMIT", d: "Cắt lấy N dòng đầu tiên." },
      ];
      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header"><span class="diagram-title">⏱️ Thứ tự Máy tính chạy câu lệnh SELECT (Đọc kỹ để không sai WHERE vs HAVING!)</span></div>
          <div style="display:flex;flex-wrap:wrap;gap:8px;">
            ${steps
              .map(
                (s) => `<div style="flex:1 1 165px;background:#fff;border:1.5px solid #E4D5C1;border-radius:12px;padding:10px;">
                  <strong style="color:#4E2B15;font-size:13px;">${s.k}</strong>
                  <p style="margin:4px 0 0;font-size:12px;color:#725544;">${s.d}</p>
                </div>`
              )
              .join("")}
          </div>
        </div>`;
    },

    sql_join_venn(el) {
      const modes = [
        { id: "inner", label: "INNER JOIN", desc: "Chỉ trả về các dòng có khóa khớp nhau ở CẢ hai bảng KHACH và HOADON." },
        { id: "left", label: "LEFT OUTER JOIN", desc: "Trả về TẤT CẢ khách hàng ở bảng trái KHACH; ai chưa mua hàng thì cột HOADON.* sẽ là NULL." },
        { id: "right", label: "RIGHT OUTER JOIN", desc: "Trả về TẤT CẢ dòng của bảng phải HOADON; nếu không khớp bên trái thì cột trái mang NULL." },
      ];
      let cur = 0;
      const draw = () => {
        const m = modes[cur];
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">⭕ Biểu đồ Venn Kết nối Bảng (JOIN Visualizer)</span>
              <div class="diagram-controls">
                ${modes.map((x, i) => `<button class="diag-btn ${i === cur ? "active" : ""}" data-i="${i}">${x.label}</button>`).join("")}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:20px;flex-wrap:wrap;background:#fff;padding:14px;border-radius:12px;border:1px solid #E4D5C1;">
              <svg viewBox="0 0 260 120" style="width:240px;height:auto;flex-shrink:0;">
                <circle cx="95" cy="60" r="46" fill="${cur === 1 ? "#4E2B15" : "#F3E9D8"}" fill-opacity="0.78" stroke="#4E2B15" stroke-width="2.5"/>
                <circle cx="165" cy="60" r="46" fill="${cur === 2 ? "#4E2B15" : "#F3E9D8"}" fill-opacity="0.78" stroke="#4E2B15" stroke-width="2.5"/>
                ${cur === 0 ? `<path d="M130 27 A46 46 0 0 1 130 93 A46 46 0 0 1 130 27 Z" fill="#FFE074" stroke="#4E2B15" stroke-width="2"/>` : ""}
                <text x="68" y="64" font-size="12" font-weight="800" fill="${cur === 1 ? "#FFE074" : "#4E2B15"}">KHACH</text>
                <text x="155" y="64" font-size="12" font-weight="800" fill="${cur === 2 ? "#FFE074" : "#4E2B15"}">HOADON</text>
              </svg>
              <div style="flex:1;min-width:220px;">
                <strong style="color:#4E2B15;font-size:15px;">${m.label}</strong>
                <p style="margin:6px 0 0;font-size:13.5px;color:#523828;">${m.desc}</p>
              </div>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            cur = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },

    anomaly_demo(el) {
      const issues = [
        { k: "dup", label: "Dư thừa", msg: "Hãng S1 bán 2 mặt hàng nên 'Smith, London, 100' bị lặp lại nhiều dòng lãng phí!" },
        { k: "ins", label: "Dị thường Thêm", msg: "Muốn thêm hãng S4 mới ở Đà Nẵng nhưng chưa bán sản phẩm nào -> product & quantity bị NULL (không hợp lệ khóa!)." },
        { k: "del", label: "Dị thường Xóa", msg: "Hãng S3 chỉ cung cấp mỗi Bolt. Nếu xóa giao dịch Bolt -> mất sạch thông tin hãng S3 (Blake, Tokyo)!" },
        { k: "upd", label: "Dị thường Sửa", msg: "S1 chuyển sang Manchester, nếu sửa dòng 1 mà quên sửa dòng 2 -> dữ liệu mâu thuẫn nhau!" },
      ];
      let idx = 0;
      const draw = () => {
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">⚠️ Bảng Suppliers(sid, sname, city, NOE, product, qty) &amp; 4 Dị thường (Slide 2–3 Ch.5)</span>
              <div class="diagram-controls">
                ${issues.map((x, i) => `<button class="diag-btn ${i === idx ? "active" : ""}" data-i="${i}">${x.label}</button>`).join("")}
              </div>
            </div>
            <table class="data-table">
              <thead><tr><th>sid</th><th>sname</th><th>city</th><th>NOE</th><th>product</th><th>quantity</th></tr></thead>
              <tbody>
                <tr style="background:${idx === 0 || idx === 3 ? "#FEF08A" : ""}"><td>S1</td><td>Smith</td><td>${idx === 3 ? "Manchester ⚠️" : "London"}</td><td>100</td><td>Screw</td><td>50</td></tr>
                <tr style="background:${idx === 0 || idx === 3 ? "#FEF08A" : ""}"><td>S1</td><td>Smith</td><td>London</td><td>100</td><td>Nut</td><td>100</td></tr>
                <tr style="background:${idx === 2 ? "#FEE2E2" : ""}"><td>S3</td><td>Blake</td><td>Tokyo</td><td>75</td><td>Bolt</td><td>100</td></tr>
                ${idx === 1 ? `<tr style="background:#FEE2E2;"><td>S4</td><td>VinTech</td><td>Đà Nẵng</td><td>50</td><td><em>NULL ❌</em></td><td><em>NULL ❌</em></td></tr>` : ""}
              </tbody>
            </table>
            <p style="margin:8px 0 0;font-size:13px;color:#991B1B;font-weight:600;">${issues[idx].msg}</p>
            <p style="margin:4px 0 0;font-size:12.5px;color:#15803D;font-weight:600;">✅ Cách chữa: Tách thành 2 bảng Supp(<u>sid</u>, sname, city, NOE) và Supply(<u>sid, product</u>, quantity).</p>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            idx = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },

    closure_key_solver(el) {
      const presets = [
        { name: "VD 4.19 (Tính AG⁺)", u: "ABCDEFGHIK", f: "A->BC, I->K, GB->H, CG->I, B->H", x: "AG" },
        { name: "VD 4.26 (Tìm mọi khóa)", u: "ABCDG", f: "B->C, C->B, A->GD", x: "A" },
        { name: "BT 5.4 Q1 (Slide 50)", u: "ABCDEH", f: "AB->C, CD->E, AH->B, B->D, A->D", x: "AH" },
        { name: "BT 5.5 R (Slide 50)", u: "ABCD", f: "A->BC, B->C, AB->D", x: "A" },
      ];

      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header">
            <span class="diagram-title">🧮 Máy giải Bao đóng X⁺ &amp; Tìm Khóa Từng Bước (Thuật toán Chương 5)</span>
            <div class="diagram-controls">
              ${presets.map((p, i) => `<button class="diag-btn" data-p="${i}">${p.name}</button>`).join("")}
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1.6fr 0.7fr auto;gap:8px;align-items:end;margin-bottom:10px;">
            <div><label class="form-label" style="font-size:11.5px;">Tập thuộc tính U</label><input id="solverU" class="cream-input" value="${presets[2].u}" /></div>
            <div><label class="form-label" style="font-size:11.5px;">Tập PTH F (cách dấu phẩy)</label><input id="solverF" class="cream-input" value="${presets[2].f}" /></div>
            <div><label class="form-label" style="font-size:11.5px;">Tập X cần tính X⁺</label><input id="solverX" class="cream-input" value="${presets[2].x}" /></div>
            <button id="solverRunBtn" class="btn-solid-brown btn-sm" style="height:38px;">Giải ngay</button>
          </div>
          <div id="solverOut" style="background:#fff;border:1.5px solid #E4D5C1;border-radius:12px;padding:12px;font-size:13px;"></div>
        </div>`;

      const parseAttrs = (str) => [...new Set(str.toUpperCase().replace(/[^A-Z0-9]/g, "").split(""))];
      const parseFDs = (str) =>
        str
          .split(/[,;\n]+/)
          .map((s) => s.trim())
          .filter((s) => s.includes("->"))
          .map((s) => {
            const [l, r] = s.split("->");
            return { l: parseAttrs(l), r: parseAttrs(r), raw: `${l.trim().toUpperCase()} → ${r.trim().toUpperCase()}` };
          });

      const closure = (seed, fds) => {
        const res = new Set(seed);
        const trace = [`Khởi tạo: ketqua = {${[...res].join("")}}`];
        let changed = true;
        let round = 1;
        while (changed) {
          changed = false;
          for (const fd of fds) {
            if (fd.l.every((a) => res.has(a))) {
              const added = fd.r.filter((a) => !res.has(a));
              if (added.length > 0) {
                added.forEach((a) => res.add(a));
                changed = true;
                trace.push(`Vòng ${round}: Áp dụng ${fd.raw} ⇒ thêm {${added.join("")}} ⇒ {${[...res].join("")}}`);
              }
            }
          }
          round++;
        }
        return { set: res, trace };
      };

      const solve = () => {
        const u = parseAttrs(el.querySelector("#solverU").value);
        const fds = parseFDs(el.querySelector("#solverF").value);
        const x = parseAttrs(el.querySelector("#solverX").value);
        const out = el.querySelector("#solverOut");
        if (!u.length || !fds.length) {
          out.innerHTML = "Vui lòng nhập đầy đủ tập thuộc tính U và tập phụ thuộc hàm F.";
          return;
        }
        const cl = closure(x, fds);

        // Find intersection X = U - Union(R - L)
        const rightOnly = new Set();
        fds.forEach((fd) => fd.r.forEach((a) => { if (!fd.l.includes(a)) rightOnly.add(a); }));
        const core = u.filter((a) => !rightOnly.has(a));

        // Find all candidate keys starting from core
        const others = u.filter((a) => !core.includes(a));
        const keys = [];
        const queue = [core];
        const visited = new Set([core.slice().sort().join("")]);

        while (queue.length && keys.length < 16) {
          const cur = queue.shift();
          const curStr = cur.slice().sort().join("");
          // skip if superset of an already found key
          if (keys.some((k) => k.every((a) => cur.includes(a)))) continue;
          const cRes = closure(cur, fds).set;
          if (u.every((a) => cRes.has(a))) {
            keys.push(cur);
          } else {
            for (const o of others) {
              if (!cur.includes(o)) {
                const nxt = [...cur, o].sort();
                const nxtStr = nxt.join("");
                if (!visited.has(nxtStr)) {
                  visited.add(nxtStr);
                  queue.push(nxt);
                }
              }
            }
          }
        }

        out.innerHTML = `
          <div><strong>1) Kết quả Bao đóng (${x.join("")})⁺ = </strong><code style="font-size:14px;">{${[...cl.set].join(", ")}}</code>
            ${u.every((a) => cl.set.has(a)) ? '<span class="tag-pill done">Bằng U (Là Siêu khóa!)</span>' : '<span class="tag-pill">Chưa bằng U</span>'}
          </div>
          <ul style="margin:6px 0 10px;padding-left:18px;color:#523828;">${cl.trace.map((t) => `<li>${t}</li>`).join("")}</ul>
          <div style="border-top:1px dashed #E4D5C1;padding-top:8px;">
            <strong>2) Tìm tất cả các Khóa của R(${u.join("")}):</strong>
            <div>• Giao các khóa <code>X = U − ⋃(R − L)</code> = <code>{${core.join(", ") || "∅"}}</code></div>
            <div style="margin-top:4px;">• Tất cả Khóa dự tuyển tìm được: ${keys.map((k) => `<span class="tag-pill done">${k.join("")}</span>`).join(" ")}</div>
          </div>`;
      };

      el.querySelector("#solverRunBtn").addEventListener("click", solve);
      el.querySelectorAll("[data-p]").forEach((b) =>
        b.addEventListener("click", () => {
          const p = presets[Number(b.dataset.p)];
          el.querySelector("#solverU").value = p.u;
          el.querySelector("#solverF").value = p.f;
          el.querySelector("#solverX").value = p.x;
          solve();
        })
      );
      solve();
    },

    minimum_cover_steps(el) {
      el.innerHTML = `
        <div class="diagram-box">
          <div class="diagram-header"><span class="diagram-title">✂️ Minh họa 3 Bước tìm Phủ tối thiểu (Ví dụ Slide 30–31 Ch.5): F = {A→BC, B→C, A→B, AB→C}</span></div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;">
            <div style="background:#fff;border:1.5px solid #E4D5C1;border-radius:12px;padding:12px;">
              <strong>Bước 1: Tách vế phải</strong>
              <p style="font-size:12.5px;margin:6px 0 0;"><code>A→BC</code> tách thành <code>A→B, A→C</code>.<br/>F1 = {A→B, A→C, B→C, AB→C}</p>
            </div>
            <div style="background:#fff;border:1.5px solid #E4D5C1;border-radius:12px;padding:12px;">
              <strong>Bước 2: Bỏ thừa vế trái</strong>
              <p style="font-size:12.5px;margin:6px 0 0;">Xét <code>AB→C</code>: có <code>A⁺=ABC ⊇ B</code> nên B thừa → thay bằng <code>A→C</code>.<br/>F2 = {A→B, A→C, B→C}</p>
            </div>
            <div style="background:#DCFCE7;border:1.5px solid #16A34A;border-radius:12px;padding:12px;">
              <strong>Bước 3: Bỏ PTH thừa</strong>
              <p style="font-size:12.5px;margin:6px 0 0;">Che <code>A→C</code>, vẫn suy ra C qua <code>A→B→C</code>.<br/><strong>👉 Fc = {A→B, B→C}</strong></p>
            </div>
          </div>
        </div>`;
    },

    normalization_stepper(el) {
      const stages = [
        {
          nf: "Chưa chuẩn (0NF/1NF)",
          badge: "Lỗi dư thừa & Đa trị",
          desc: "Bảng đơn hàng gộp tất cả: một hóa đơn chứa danh sách nhiều mặt hàng, tên khách hàng & đơn giá lặp lại.",
          tables: ["DONHANG(<u>SoHD</u>, NgayHD, MaKH, TenKH, {MaH, TenH, SL, DonGia})"],
        },
        {
          nf: "Đạt 1NF",
          badge: "Hết đa trị, nhưng vi phạm 2NF",
          desc: "Tách mỗi dòng hàng thành 1 bộ với khóa ghép (SoHD, MaH). Tuy nhiên TenKH chỉ phụ thuộc SoHD; TenH & DonGia chỉ phụ thuộc MaH!",
          tables: ["CHITIET_CHUACHUAN(<u>SoHD, MaH</u>, NgayHD, MaKH, TenKH, TenH, SL, DonGia)"],
        },
        {
          nf: "Đạt 2NF",
          badge: "Hết phụ thuộc bộ phận, còn bắc cầu (MaKH → TenKH)",
          desc: "Tách riêng thông tin Hóa đơn và Mặt hàng. Trong HOADON vẫn còn phụ thuộc bắc cầu SoHD → MaKH → TenKH!",
          tables: [
            "HOADON(<u>SoHD</u>, NgayHD, MaKH, TenKH)",
            "HANG(<u>MaH</u>, TenH, DonGia)",
            "CHITIETHD(<u>SoHD, MaH</u>, SL)",
          ],
        },
        {
          nf: "Đạt 3NF / BCNF ✅",
          badge: "Sạch hoàn toàn!",
          desc: "Tách KHACH thành bảng riêng. Mọi thuộc tính không khóa chỉ phụ thuộc trực tiếp vào toàn bộ khóa chính!",
          tables: [
            "KHACH(<u>MaKH</u>, TenKH)",
            "HOADON(<u>SoHD</u>, NgayHD, MaKH)",
            "HANG(<u>MaH</u>, TenH, DonGia)",
            "CHITIETHD(<u>SoHD, MaH</u>, SL)",
          ],
        },
      ];
      let step = 0;
      const draw = () => {
        const s = stages[step];
        el.innerHTML = `
          <div class="diagram-box">
            <div class="diagram-header">
              <span class="diagram-title">🪜 Quá trình Chuẩn hóa từng bước: 1NF → 2NF → 3NF / BCNF</span>
              <div class="diagram-controls">
                ${stages.map((st, i) => `<button class="diag-btn ${i === step ? "active" : ""}" data-i="${i}">${st.nf}</button>`).join("")}
              </div>
            </div>
            <div style="background:#fff;border:1.5px solid #E4D5C1;border-radius:12px;padding:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                <strong style="color:#4E2B15;font-size:15px;">${s.nf}</strong>
                <span class="tag-pill ${step === 3 ? "done" : ""}">${s.badge}</span>
              </div>
              <p style="font-size:13.5px;margin:8px 0 10px;color:#523828;">${s.desc}</p>
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${s.tables.map((t) => `<div style="background:#1E293B;color:#FFE074;padding:8px 12px;border-radius:8px;font-family:'JetBrains Mono',monospace;font-size:12.5px;">${t}</div>`).join("")}
              </div>
            </div>
          </div>`;
        el.querySelectorAll(".diag-btn").forEach((b) =>
          b.addEventListener("click", () => {
            step = Number(b.dataset.i);
            draw();
          })
        );
      };
      draw();
    },
  },
};
