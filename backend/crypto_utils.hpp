#pragma once

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#include <bcrypt.h>

#include <algorithm>
#include <array>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <filesystem>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>

namespace bnq {

// ---------------------------------------------------------------------------
// UTF-8 <-> UTF-16 & Unicode case conversion (Windows native for Vietnamese!)
// ---------------------------------------------------------------------------
inline std::wstring utf8_to_wide(const std::string& s) {
    if (s.empty()) return {};
    int needed = MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), nullptr, 0);
    if (needed <= 0) return {};
    std::wstring out(static_cast<size_t>(needed), L'\0');
    MultiByteToWideChar(CP_UTF8, 0, s.data(), static_cast<int>(s.size()), out.data(), needed);
    return out;
}

inline std::string wide_to_utf8(const std::wstring& w) {
    if (w.empty()) return {};
    int needed = WideCharToMultiByte(CP_UTF8, 0, w.data(), static_cast<int>(w.size()), nullptr, 0, nullptr, nullptr);
    if (needed <= 0) return {};
    std::string out(static_cast<size_t>(needed), '\0');
    WideCharToMultiByte(CP_UTF8, 0, w.data(), static_cast<int>(w.size()), out.data(), needed, nullptr, nullptr);
    return out;
}

inline std::filesystem::path utf8_path(const std::string& s) {
    return std::filesystem::path(utf8_to_wide(s));
}

inline std::string path_to_utf8(const std::filesystem::path& p) {
    return wide_to_utf8(p.wstring());
}

inline std::string utf8_lower(const std::string& s) {
    std::wstring w = utf8_to_wide(s);
    if (w.empty()) return {};
    int len = LCMapStringEx(LOCALE_NAME_INVARIANT, LCMAP_LOWERCASE, w.data(), static_cast<int>(w.size()), nullptr, 0, nullptr, nullptr, 0);
    if (len <= 0) return s;
    std::wstring out(static_cast<size_t>(len), L'\0');
    LCMapStringEx(LOCALE_NAME_INVARIANT, LCMAP_LOWERCASE, w.data(), static_cast<int>(w.size()), out.data(), len, nullptr, nullptr, 0);
    return wide_to_utf8(out);
}

inline std::string utf8_upper(const std::string& s) {
    std::wstring w = utf8_to_wide(s);
    if (w.empty()) return {};
    int len = LCMapStringEx(LOCALE_NAME_INVARIANT, LCMAP_UPPERCASE, w.data(), static_cast<int>(w.size()), nullptr, 0, nullptr, nullptr, 0);
    if (len <= 0) return s;
    std::wstring out(static_cast<size_t>(len), L'\0');
    LCMapStringEx(LOCALE_NAME_INVARIANT, LCMAP_UPPERCASE, w.data(), static_cast<int>(w.size()), out.data(), len, nullptr, nullptr, 0);
    return wide_to_utf8(out);
}

inline std::string ascii_lower(std::string s) {
    for (char& c : s) {
        if (c >= 'A' && c <= 'Z') c = static_cast<char>(c - 'A' + 'a');
    }
    return s;
}

inline std::string ascii_upper(std::string s) {
    for (char& c : s) {
        if (c >= 'a' && c <= 'z') c = static_cast<char>(c - 'a' + 'A');
    }
    return s;
}

inline std::string trim(const std::string& s) {
    size_t start = 0;
    while (start < s.size() && (s[start] == ' ' || s[start] == '\t' || s[start] == '\r' || s[start] == '\n')) ++start;
    size_t end = s.size();
    while (end > start && (s[end - 1] == ' ' || s[end - 1] == '\t' || s[end - 1] == '\r' || s[end - 1] == '\n')) --end;
    return s.substr(start, end - start);
}

inline std::string rtrim(const std::string& s) {
    size_t end = s.size();
    while (end > 0 && (s[end - 1] == ' ' || s[end - 1] == '\t' || s[end - 1] == '\r' || s[end - 1] == '\n')) --end;
    return s.substr(0, end);
}

inline std::string get_env_utf8(const std::string& name) {
    std::wstring wname = utf8_to_wide(name);
    DWORD len = GetEnvironmentVariableW(wname.c_str(), nullptr, 0);
    if (len == 0) return "";
    std::wstring buf(len, L'\0');
    DWORD actual = GetEnvironmentVariableW(wname.c_str(), buf.data(), len);
    buf.resize(actual);
    return wide_to_utf8(buf);
}

inline size_t utf8_codepoint_len(const std::string& s) {
    return utf8_to_wide(s).size();
}

inline std::string utf8_prefix_chars(const std::string& s, size_t max_chars) {
    std::wstring w = utf8_to_wide(s);
    if (w.size() <= max_chars) return s;
    return wide_to_utf8(w.substr(0, max_chars));
}

// ---------------------------------------------------------------------------
// RFC 6234 SHA-256
// ---------------------------------------------------------------------------
inline std::array<uint8_t, 32> sha256_bytes(const uint8_t* data, size_t len) {
    static constexpr uint32_t K[64] = {
        0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
        0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
        0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
        0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
        0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
        0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
        0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
        0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    };
    auto rotr = [](uint32_t x, uint32_t n) { return (x >> n) | (x << (32 - n)); };

    uint32_t h[8] = {
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
        0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    };

    uint64_t bit_len = static_cast<uint64_t>(len) * 8;
    std::vector<uint8_t> msg(data, data + len);
    msg.push_back(0x80);
    while ((msg.size() % 64) != 56) msg.push_back(0x00);
    for (int i = 7; i >= 0; --i) {
        msg.push_back(static_cast<uint8_t>((bit_len >> (i * 8)) & 0xFF));
    }

    for (size_t chunk = 0; chunk < msg.size(); chunk += 64) {
        uint32_t w[64];
        for (size_t i = 0; i < 16; ++i) {
            w[i] = (static_cast<uint32_t>(msg[chunk + i * 4]) << 24) |
                   (static_cast<uint32_t>(msg[chunk + i * 4 + 1]) << 16) |
                   (static_cast<uint32_t>(msg[chunk + i * 4 + 2]) << 8) |
                   (static_cast<uint32_t>(msg[chunk + i * 4 + 3]));
        }
        for (int i = 16; i < 64; ++i) {
            uint32_t s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
            uint32_t s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16] + s0 + w[i - 7] + s1;
        }
        uint32_t a = h[0], b = h[1], c = h[2], d = h[3];
        uint32_t e = h[4], f = h[5], g = h[6], hh = h[7];
        for (int i = 0; i < 64; ++i) {
            uint32_t S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
            uint32_t ch = (e & f) ^ ((~e) & g);
            uint32_t temp1 = hh + S1 + ch + K[i] + w[i];
            uint32_t S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
            uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
            uint32_t temp2 = S0 + maj;

            hh = g; g = f; f = e; e = d + temp1;
            d = c; c = b; b = a; a = temp1 + temp2;
        }
        h[0] += a; h[1] += b; h[2] += c; h[3] += d;
        h[4] += e; h[5] += f; h[6] += g; h[7] += hh;
    }

    std::array<uint8_t, 32> digest{};
    for (size_t i = 0; i < 8; ++i) {
        digest[i * 4] = static_cast<uint8_t>((h[i] >> 24) & 0xFF);
        digest[i * 4 + 1] = static_cast<uint8_t>((h[i] >> 16) & 0xFF);
        digest[i * 4 + 2] = static_cast<uint8_t>((h[i] >> 8) & 0xFF);
        digest[i * 4 + 3] = static_cast<uint8_t>(h[i] & 0xFF);
    }
    return digest;
}

inline std::string sha256_hex(const std::string& input) {
    auto d = sha256_bytes(reinterpret_cast<const uint8_t*>(input.data()), input.size());
    static const char* hex = "0123456789abcdef";
    std::string out;
    out.reserve(64);
    for (uint8_t b : d) {
        out.push_back(hex[b >> 4]);
        out.push_back(hex[b & 0x0F]);
    }
    return out;
}

inline bool constant_time_equals(const std::string& a, const std::string& b) {
    if (a.size() != b.size()) return false;
    unsigned char diff = 0;
    for (size_t i = 0; i < a.size(); ++i) {
        diff |= static_cast<unsigned char>(a[i] ^ b[i]);
    }
    return diff == 0;
}

// ---------------------------------------------------------------------------
// Base64 & Base64URL & Cryptographically Secure Random
// ---------------------------------------------------------------------------
inline std::string base64url_encode(const uint8_t* data, size_t len, bool strip_padding = true) {
    static const char* tbl = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    std::string out;
    out.reserve(((len + 2) / 3) * 4);
    size_t i = 0;
    while (i + 3 <= len) {
        uint32_t n = (static_cast<uint32_t>(data[i]) << 16) |
                     (static_cast<uint32_t>(data[i + 1]) << 8) |
                     static_cast<uint32_t>(data[i + 2]);
        out.push_back(tbl[(n >> 18) & 63]);
        out.push_back(tbl[(n >> 12) & 63]);
        out.push_back(tbl[(n >> 6) & 63]);
        out.push_back(tbl[n & 63]);
        i += 3;
    }
    if (i < len) {
        uint32_t n = static_cast<uint32_t>(data[i]) << 16;
        if (i + 1 < len) n |= static_cast<uint32_t>(data[i + 1]) << 8;
        out.push_back(tbl[(n >> 18) & 63]);
        out.push_back(tbl[(n >> 12) & 63]);
        if (i + 1 < len) {
            out.push_back(tbl[(n >> 6) & 63]);
            if (!strip_padding) out.push_back('=');
        } else {
            if (!strip_padding) {
                out.push_back('=');
                out.push_back('=');
            }
        }
    }
    return out;
}

inline std::vector<uint8_t> random_bytes(size_t n) {
    std::vector<uint8_t> buf(n);
    if (n > 0) {
        NTSTATUS st = BCryptGenRandom(nullptr, buf.data(), static_cast<ULONG>(n), BCRYPT_USE_SYSTEM_PREFERRED_RNG);
        if (st != 0) {
            throw std::runtime_error("BCryptGenRandom failed");
        }
    }
    return buf;
}

inline std::string token_urlsafe(size_t nbytes) {
    auto bytes = random_bytes(nbytes);
    return base64url_encode(bytes.data(), bytes.size(), true);
}

inline bool base64_decode(const std::string& input, std::vector<uint8_t>& out, bool strict = false) {
    out.clear();
    static const int8_t rev[256] = {
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,62,-1,-1,-1,63,
        52,53,54,55,56,57,58,59,60,61,-1,-1,-1,-2,-1,-1,
        -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,
        15,16,17,18,19,20,21,22,23,24,25,-1,-1,-1,-1,-1,
        -1,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,
        41,42,43,44,45,46,47,48,49,50,51,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1
    };

    std::string clean;
    clean.reserve(input.size());
    for (char ch : input) {
        unsigned char c = static_cast<unsigned char>(ch);
        if (strict) {
            if (rev[c] == -1) return false;
            clean.push_back(ch);
        } else {
            if (rev[c] != -1) clean.push_back(ch);
        }
    }
    if (clean.empty()) return true;
    if (clean.size() % 4 != 0) {
        if (strict) return false;
        while (clean.size() % 4 != 0) clean.push_back('=');
    }

    out.reserve((clean.size() / 4) * 3);
    for (size_t i = 0; i < clean.size(); i += 4) {
        int a = rev[static_cast<unsigned char>(clean[i])];
        int b = rev[static_cast<unsigned char>(clean[i + 1])];
        int c = rev[static_cast<unsigned char>(clean[i + 2])];
        int d = rev[static_cast<unsigned char>(clean[i + 3])];
        if (a < 0 || b < 0) return false;
        if (c == -2 && d != -2) return false;
        if ((c == -2 || d == -2) && i + 4 != clean.size()) return false;

        out.push_back(static_cast<uint8_t>((a << 2) | (b >> 4)));
        if (c >= 0) {
            out.push_back(static_cast<uint8_t>(((b & 0x0F) << 4) | (c >> 2)));
            if (d >= 0) {
                out.push_back(static_cast<uint8_t>(((c & 0x03) << 6) | d));
            }
        }
    }
    return true;
}

// ---------------------------------------------------------------------------
// URL Encode / Decode & Query / Cookie Parsing
// ---------------------------------------------------------------------------
inline std::string url_encode(const std::string& s, bool plus_for_space = false) {
    static const char* hex = "0123456789ABCDEF";
    std::string out;
    out.reserve(s.size() * 2);
    for (char ch : s) {
        unsigned char c = static_cast<unsigned char>(ch);
        if ((c >= 'A' && c <= 'Z') || (c >= 'a' && c <= 'z') || (c >= '0' && c <= '9') ||
            c == '-' || c == '_' || c == '.' || c == '~') {
            out.push_back(static_cast<char>(c));
        } else if (plus_for_space && c == ' ') {
            out.push_back('+');
        } else {
            out.push_back('%');
            out.push_back(hex[c >> 4]);
            out.push_back(hex[c & 0x0F]);
        }
    }
    return out;
}

inline std::string url_decode(const std::string& s, bool plus_as_space = false) {
    auto hex_val = [](char c) -> int {
        if (c >= '0' && c <= '9') return c - '0';
        if (c >= 'a' && c <= 'f') return c - 'a' + 10;
        if (c >= 'A' && c <= 'F') return c - 'A' + 10;
        return -1;
    };
    std::string out;
    out.reserve(s.size());
    for (size_t i = 0; i < s.size(); ++i) {
        if (s[i] == '%' && i + 2 < s.size()) {
            int hi = hex_val(s[i + 1]);
            int lo = hex_val(s[i + 2]);
            if (hi >= 0 && lo >= 0) {
                out.push_back(static_cast<char>((hi << 4) | lo));
                i += 2;
                continue;
            }
        }
        if (plus_as_space && s[i] == '+') {
            out.push_back(' ');
        } else {
            out.push_back(s[i]);
        }
    }
    return out;
}

inline std::string url_encode_form(const std::vector<std::pair<std::string, std::string>>& params) {
    std::string out;
    for (size_t i = 0; i < params.size(); ++i) {
        if (i > 0) out.push_back('&');
        out += url_encode(params[i].first, true);
        out.push_back('=');
        out += url_encode(params[i].second, true);
    }
    return out;
}

inline std::unordered_map<std::string, std::string> parse_query_string(const std::string& qs) {
    std::unordered_map<std::string, std::string> res;
    size_t pos = 0;
    while (pos < qs.size()) {
        size_t amp = qs.find('&', pos);
        if (amp == std::string::npos) amp = qs.size();
        std::string part = qs.substr(pos, amp - pos);
        if (!part.empty()) {
            size_t eq = part.find('=');
            std::string k = url_decode(eq == std::string::npos ? part : part.substr(0, eq), true);
            std::string v = eq == std::string::npos ? "" : url_decode(part.substr(eq + 1), true);
            if (res.find(k) == res.end()) {
                res[k] = v;
            }
        }
        pos = amp + 1;
    }
    return res;
}

inline std::unordered_map<std::string, std::string> parse_cookies(const std::string& header) {
    std::unordered_map<std::string, std::string> res;
    size_t pos = 0;
    while (pos < header.size()) {
        size_t semi = header.find(';', pos);
        if (semi == std::string::npos) semi = header.size();
        std::string item = trim(header.substr(pos, semi - pos));
        size_t eq = item.find('=');
        if (eq != std::string::npos && eq > 0) {
            std::string k = trim(item.substr(0, eq));
            std::string v = trim(item.substr(eq + 1));
            if (v.size() >= 2 && v.front() == '"' && v.back() == '"') {
                v = v.substr(1, v.size() - 2);
            }
            res[k] = v;
        }
        pos = semi + 1;
    }
    return res;
}

struct ParsedUrl {
    std::string scheme;
    std::string username;
    std::string password;
    std::string hostname;
    int port = 0;
    std::string path;
    std::string query;
    std::string fragment;
    bool valid = false;
};

inline ParsedUrl parse_url(const std::string& url) {
    ParsedUrl u;
    size_t scheme_end = url.find("://");
    if (scheme_end == std::string::npos) return u;
    u.scheme = ascii_lower(url.substr(0, scheme_end));
    size_t rest_start = scheme_end + 3;

    size_t frag_pos = url.find('#', rest_start);
    std::string before_frag = (frag_pos == std::string::npos) ? url.substr(rest_start) : url.substr(rest_start, frag_pos - rest_start);
    if (frag_pos != std::string::npos) u.fragment = url.substr(frag_pos + 1);

    size_t query_pos = before_frag.find('?');
    std::string before_query = (query_pos == std::string::npos) ? before_frag : before_frag.substr(0, query_pos);
    if (query_pos != std::string::npos) u.query = before_frag.substr(query_pos + 1);

    size_t path_pos = before_query.find('/');
    std::string authority = (path_pos == std::string::npos) ? before_query : before_query.substr(0, path_pos);
    u.path = (path_pos == std::string::npos) ? "" : before_query.substr(path_pos);

    if (authority.empty()) return u;

    size_t at_pos = authority.rfind('@');
    std::string hostport = authority;
    if (at_pos != std::string::npos) {
        std::string userinfo = authority.substr(0, at_pos);
        hostport = authority.substr(at_pos + 1);
        size_t colon = userinfo.find(':');
        if (colon != std::string::npos) {
            u.username = userinfo.substr(0, colon);
            u.password = userinfo.substr(colon + 1);
        } else {
            u.username = userinfo;
        }
    }

    if (hostport.empty()) return u;
    if (hostport.front() == '[') {
        size_t rb = hostport.find(']');
        if (rb == std::string::npos) return u;
        u.hostname = ascii_lower(hostport.substr(1, rb - 1));
        if (rb + 1 < hostport.size()) {
            if (hostport[rb + 1] != ':') return u;
            try { u.port = std::stoi(hostport.substr(rb + 2)); } catch (...) { return u; }
        }
    } else {
        size_t colon = hostport.rfind(':');
        if (colon != std::string::npos) {
            u.hostname = ascii_lower(hostport.substr(0, colon));
            try { u.port = std::stoi(hostport.substr(colon + 1)); } catch (...) { return u; }
        } else {
            u.hostname = ascii_lower(hostport);
        }
    }
    if (u.hostname.empty()) return u;
    u.valid = true;
    return u;
}

} // namespace bnq
