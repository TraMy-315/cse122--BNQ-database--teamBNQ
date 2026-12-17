#pragma once

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>
#include <winhttp.h>

#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

#include "crypto_utils.hpp"
#include "json.hpp"

namespace bnq {

struct WinHttpHandle {
    HINTERNET h = nullptr;
    WinHttpHandle() = default;
    explicit WinHttpHandle(HINTERNET handle) : h(handle) {}
    ~WinHttpHandle() {
        if (h) WinHttpCloseHandle(h);
    }
    WinHttpHandle(const WinHttpHandle&) = delete;
    WinHttpHandle& operator=(const WinHttpHandle&) = delete;
    explicit operator bool() const { return h != nullptr; }
};

inline JsonValue oauth_json_request(
    const std::string& url,
    const std::vector<std::pair<std::string, std::string>>* post_form = nullptr,
    const std::vector<std::pair<std::string, std::string>>& extra_headers = {}
) {
    ParsedUrl u = parse_url(url);
    if (!u.valid || (u.scheme != "http" && u.scheme != "https")) {
        throw std::runtime_error("Không thể kết nối tới nhà cung cấp OAuth.");
    }
    bool is_https = (u.scheme == "https");
    INTERNET_PORT port = u.port > 0 ? static_cast<INTERNET_PORT>(u.port)
                                    : (is_https ? INTERNET_DEFAULT_HTTPS_PORT : INTERNET_DEFAULT_HTTP_PORT);
    std::string target = u.path.empty() ? "/" : u.path;
    if (!u.query.empty()) target += "?" + u.query;

    WinHttpHandle session(WinHttpOpen(
        L"BNQ-Database-Web",
        WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
        WINHTTP_NO_PROXY_NAME,
        WINHTTP_NO_PROXY_BYPASS,
        0
    ));
    if (!session) {
        throw std::runtime_error("Không thể kết nối tới nhà cung cấp OAuth.");
    }
    WinHttpSetTimeouts(session.h, 15000, 15000, 15000, 15000);

    std::wstring whost = utf8_to_wide(u.hostname);
    WinHttpHandle connect(WinHttpConnect(session.h, whost.c_str(), port, 0));
    if (!connect) {
        throw std::runtime_error("Không thể kết nối tới nhà cung cấp OAuth.");
    }

    std::wstring wmethod = (post_form != nullptr) ? L"POST" : L"GET";
    std::wstring wtarget = utf8_to_wide(target);
    DWORD flags = is_https ? WINHTTP_FLAG_SECURE : 0;
    WinHttpHandle request(WinHttpOpenRequest(
        connect.h,
        wmethod.c_str(),
        wtarget.c_str(),
        nullptr,
        WINHTTP_NO_REFERER,
        WINHTTP_DEFAULT_ACCEPT_TYPES,
        flags
    ));
    if (!request) {
        throw std::runtime_error("Không thể kết nối tới nhà cung cấp OAuth.");
    }

    std::vector<std::pair<std::string, std::string>> headers = {
        {"Accept", "application/json"},
        {"User-Agent", "BNQ-Database-Web"},
    };
    if (post_form != nullptr) {
        headers.emplace_back("Content-Type", "application/x-www-form-urlencoded");
    }
    for (const auto& kv : extra_headers) {
        bool replaced = false;
        std::string lk = ascii_lower(kv.first);
        for (auto& existing : headers) {
            if (ascii_lower(existing.first) == lk) {
                existing.second = kv.second;
                replaced = true;
                break;
            }
        }
        if (!replaced) headers.push_back(kv);
    }

    std::string header_block;
    for (const auto& kv : headers) {
        header_block += kv.first + ": " + kv.second + "\r\n";
    }
    std::wstring wheaders = utf8_to_wide(header_block);
    if (!wheaders.empty()) {
        WinHttpAddRequestHeaders(
            request.h,
            wheaders.c_str(),
            static_cast<DWORD>(wheaders.size()),
            WINHTTP_ADDREQ_FLAG_ADD | WINHTTP_ADDREQ_FLAG_REPLACE
        );
    }

    std::string body_str = (post_form != nullptr) ? url_encode_form(*post_form) : "";
    BOOL ok = WinHttpSendRequest(
        request.h,
        WINHTTP_NO_ADDITIONAL_HEADERS,
        0,
        body_str.empty() ? WINHTTP_NO_REQUEST_DATA : const_cast<char*>(body_str.data()),
        static_cast<DWORD>(body_str.size()),
        static_cast<DWORD>(body_str.size()),
        0
    );
    if (!ok) {
        DWORD err = GetLastError();
        if (err == ERROR_WINHTTP_TIMEOUT) {
            throw std::runtime_error("Kết nối tới nhà cung cấp OAuth bị gián đoạn.");
        }
        throw std::runtime_error("Không thể kết nối tới nhà cung cấp OAuth.");
    }

    if (!WinHttpReceiveResponse(request.h, nullptr)) {
        DWORD err = GetLastError();
        if (err == ERROR_WINHTTP_TIMEOUT) {
            throw std::runtime_error("Kết nối tới nhà cung cấp OAuth bị gián đoạn.");
        }
        throw std::runtime_error("Kết nối tới nhà cung cấp OAuth bị gián đoạn.");
    }

    DWORD status_code = 0;
    DWORD status_size = sizeof(status_code);
    if (WinHttpQueryHeaders(
            request.h,
            WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
            WINHTTP_HEADER_NAME_BY_INDEX,
            &status_code,
            &status_size,
            WINHTTP_NO_HEADER_INDEX
        )) {
        if (status_code < 200 || status_code >= 300) {
            throw std::runtime_error("Nhà cung cấp OAuth trả về lỗi HTTP " + std::to_string(status_code) + ".");
        }
    }

    constexpr size_t MAX_OAUTH_BODY = 1024 * 1024;
    std::string response_body;
    DWORD avail = 0;
    while (WinHttpQueryDataAvailable(request.h, &avail) && avail > 0) {
        std::string chunk(avail, '\0');
        DWORD read = 0;
        if (!WinHttpReadData(request.h, chunk.data(), avail, &read)) {
            throw std::runtime_error("Kết nối tới nhà cung cấp OAuth bị gián đoạn.");
        }
        chunk.resize(read);
        response_body += chunk;
        if (response_body.size() > MAX_OAUTH_BODY) {
            throw std::runtime_error("Phản hồi OAuth vượt quá giới hạn cho phép.");
        }
    }

    try {
        return JsonValue::parse(response_body);
    } catch (...) {
        throw std::runtime_error("Nhà cung cấp OAuth trả về dữ liệu không hợp lệ.");
    }
}

} // namespace bnq
