# Hướng dẫn Triển khai Công khai BNQ LMS (Một Domain Duy Nhất + HTTPS)

## 1. Lưu ý quan trọng về kiến trúc triển khai
- **GitHub / GitHub Pages chỉ lưu trữ mã nguồn và tệp tĩnh**, không thể chạy Backend C++ (`static/server.exe`) và cơ sở dữ liệu SQLite (`static/bnq_app.db`).
- Toàn bộ BNQ LMS (Trang học tập `/`, Quản trị `/admin`, Giảng viên `/lecturer`, Sinh viên `/student`, API `/api/*`, SQLite DB) được phục vụ hợp nhất trên **một máy chủ và một domain duy nhất**.

## 2. Biên dịch & Chạy Backend
```bat
cd static
build.bat
set BNQ_HOST=0.0.0.0
set PORT=8080
set BNQ_PUBLIC_BASE_URL=https://tenmien.com
server.exe
```

## 3. Công khai ra Internet với HTTPS (Chọn 1 trong 2 cách)

### Cách A: Cloudflare Tunnel (Nhanh nhất, tự động HTTPS, có thể gắn Domain riêng)
1. Cài đặt `cloudflared` từ Cloudflare.
2. Chạy tạm để kiểm thử công khai ngay:
   ```powershell
   cloudflared tunnel --url http://127.0.0.1:8080
   ```
3. Để gắn domain chính thức (`https://tenmien.com`):
   - Đăng nhập `cloudflared tunnel login`, tạo tunnel và trỏ DNS CNAME của `tenmien.com` tới tunnel, trỏ service về `http://127.0.0.1:8080`.
   - Khi đó:
     - Trang học tập: `https://tenmien.com`
     - Quản trị Admin: `https://tenmien.com/admin`
     - Khu vực Giảng viên: `https://tenmien.com/lecturer`
     - Khu vực Sinh viên: `https://tenmien.com/student`

### Cách B: Máy chủ VPS (Windows Server + Caddy/Nginx Reverse Proxy)
Cấu hình Caddyfile (tự động cấp chứng chỉ HTTPS Let's Encrypt):
```caddy
tenmien.com {
    reverse_proxy 127.0.0.1:8080
}
```

## 4. Biến môi trường
Xem tệp `.env.example`. Tuyệt đối không đưa API Key hoặc Client Secret vào mã nguồn frontend hoặc kho lưu trữ công khai.
