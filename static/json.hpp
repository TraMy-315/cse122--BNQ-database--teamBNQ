#pragma once

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <iomanip>
#include <map>
#include <sstream>
#include <stdexcept>
#include <string>
#include <utility>
#include <vector>

class JsonValue {
public:
    enum class Type { Null, Bool, Int, Double, String, Array, Object };

private:
    Type type_ = Type::Null;
    bool bool_val_ = false;
    int64_t int_val_ = 0;
    double double_val_ = 0.0;
    std::string str_val_;
    std::vector<JsonValue> arr_val_;
    std::vector<std::pair<std::string, JsonValue>> obj_val_;

public:
    JsonValue() : type_(Type::Null) {}
    JsonValue(std::nullptr_t) : type_(Type::Null) {}
    JsonValue(bool b) : type_(Type::Bool), bool_val_(b) {}
    JsonValue(int v) : type_(Type::Int), int_val_(v) {}
    JsonValue(int64_t v) : type_(Type::Int), int_val_(v) {}
    JsonValue(size_t v) : type_(Type::Int), int_val_(static_cast<int64_t>(v)) {}
    JsonValue(double v) : type_(Type::Double), double_val_(v) {}
    JsonValue(const char* s) : type_(Type::String), str_val_(s ? s : "") {}
    JsonValue(std::string s) : type_(Type::String), str_val_(std::move(s)) {}

    static JsonValue array() {
        JsonValue v;
        v.type_ = Type::Array;
        return v;
    }

    static JsonValue object() {
        JsonValue v;
        v.type_ = Type::Object;
        return v;
    }

    static JsonValue object(std::initializer_list<std::pair<std::string, JsonValue>> init) {
        JsonValue v = object();
        for (const auto& kv : init) {
            v.set(kv.first, kv.second);
        }
        return v;
    }

    static JsonValue array(std::initializer_list<JsonValue> init) {
        JsonValue v = array();
        v.arr_val_.assign(init.begin(), init.end());
        return v;
    }

    Type type() const { return type_; }
    bool is_null() const { return type_ == Type::Null; }
    bool is_bool() const { return type_ == Type::Bool; }
    bool is_int() const { return type_ == Type::Int; }
    bool is_double() const { return type_ == Type::Double; }
    bool is_number() const { return type_ == Type::Int || type_ == Type::Double; }
    bool is_string() const { return type_ == Type::String; }
    bool is_array() const { return type_ == Type::Array; }
    bool is_object() const { return type_ == Type::Object; }

    bool as_bool(bool def = false) const {
        if (type_ == Type::Bool) return bool_val_;
        if (type_ == Type::Int) return int_val_ != 0;
        if (type_ == Type::Double) return double_val_ != 0.0;
        if (type_ == Type::String) return !str_val_.empty();
        if (type_ == Type::Array) return !arr_val_.empty();
        if (type_ == Type::Object) return !obj_val_.empty();
        return def;
    }

    int64_t as_int(int64_t def = 0) const {
        if (type_ == Type::Int) return int_val_;
        if (type_ == Type::Double) return static_cast<int64_t>(double_val_);
        if (type_ == Type::Bool) return bool_val_ ? 1 : 0;
        if (type_ == Type::String) {
            try { return std::stoll(str_val_); } catch (...) { return def; }
        }
        return def;
    }

    double as_double(double def = 0.0) const {
        if (type_ == Type::Double) return double_val_;
        if (type_ == Type::Int) return static_cast<double>(int_val_);
        return def;
    }

    const std::string& as_string() const {
        static const std::string empty;
        return type_ == Type::String ? str_val_ : empty;
    }

    std::string to_plain_string() const {
        switch (type_) {
            case Type::String: return str_val_;
            case Type::Int: return std::to_string(int_val_);
            case Type::Double: {
                std::ostringstream oss;
                oss << double_val_;
                return oss.str();
            }
            case Type::Bool: return bool_val_ ? "true" : "false";
            default: return "";
        }
    }

    const std::vector<JsonValue>& as_array() const {
        static const std::vector<JsonValue> empty;
        return type_ == Type::Array ? arr_val_ : empty;
    }

    std::vector<JsonValue>& as_array_mut() {
        if (type_ != Type::Array) {
            type_ = Type::Array;
            arr_val_.clear();
        }
        return arr_val_;
    }

    const std::vector<std::pair<std::string, JsonValue>>& as_object() const {
        static const std::vector<std::pair<std::string, JsonValue>> empty;
        return type_ == Type::Object ? obj_val_ : empty;
    }

    void push_back(JsonValue val) {
        if (type_ != Type::Array) {
            type_ = Type::Array;
            arr_val_.clear();
        }
        arr_val_.push_back(std::move(val));
    }

    void set(const std::string& key, JsonValue val) {
        if (type_ != Type::Object) {
            type_ = Type::Object;
            obj_val_.clear();
        }
        for (auto& kv : obj_val_) {
            if (kv.first == key) {
                kv.second = std::move(val);
                return;
            }
        }
        obj_val_.emplace_back(key, std::move(val));
    }

    bool has(const std::string& key) const {
        if (type_ != Type::Object) return false;
        for (const auto& kv : obj_val_) {
            if (kv.first == key) return true;
        }
        return false;
    }

    const JsonValue& get(const std::string& key) const {
        static const JsonValue null_val;
        if (type_ != Type::Object) return null_val;
        for (const auto& kv : obj_val_) {
            if (kv.first == key) return kv.second;
        }
        return null_val;
    }

    std::string get_string(const std::string& key, const std::string& def = "") const {
        const auto& v = get(key);
        return v.is_string() ? v.as_string() : def;
    }

    int64_t get_int(const std::string& key, int64_t def = 0) const {
        const auto& v = get(key);
        if (v.is_null()) return def;
        return v.as_int(def);
    }

    bool get_bool(const std::string& key, bool def = false) const {
        const auto& v = get(key);
        if (v.is_null()) return def;
        return v.as_bool(def);
    }

    size_t size() const {
        if (type_ == Type::Array) return arr_val_.size();
        if (type_ == Type::Object) return obj_val_.size();
        return 0;
    }

    bool operator==(const JsonValue& o) const {
        if (type_ != o.type_) {
            if (is_number() && o.is_number()) {
                return as_double() == o.as_double();
            }
            return false;
        }
        switch (type_) {
            case Type::Null: return true;
            case Type::Bool: return bool_val_ == o.bool_val_;
            case Type::Int: return int_val_ == o.int_val_;
            case Type::Double: return double_val_ == o.double_val_;
            case Type::String: return str_val_ == o.str_val_;
            case Type::Array: return arr_val_ == o.arr_val_;
            case Type::Object: {
                if (obj_val_.size() != o.obj_val_.size()) return false;
                for (const auto& kv : obj_val_) {
                    if (!o.has(kv.first) || !(o.get(kv.first) == kv.second)) return false;
                }
                return true;
            }
        }
        return false;
    }

    std::string dump(bool ensure_ascii = false) const {
        std::string out;
        dump_to(out, ensure_ascii);
        return out;
    }

private:
    static void escape_string(const std::string& s, std::string& out, bool ensure_ascii) {
        out.push_back('"');
        size_t i = 0;
        while (i < s.size()) {
            unsigned char c = static_cast<unsigned char>(s[i]);
            switch (c) {
                case '"': out += "\\\""; ++i; break;
                case '\\': out += "\\\\"; ++i; break;
                case '\b': out += "\\b"; ++i; break;
                case '\f': out += "\\f"; ++i; break;
                case '\n': out += "\\n"; ++i; break;
                case '\r': out += "\\r"; ++i; break;
                case '\t': out += "\\t"; ++i; break;
                default:
                    if (c < 0x20) {
                        char buf[8];
                        std::snprintf(buf, sizeof(buf), "\\u%04x", c);
                        out += buf;
                        ++i;
                    } else if (!ensure_ascii || c < 0x80) {
                        out.push_back(static_cast<char>(c));
                        ++i;
                    } else {
                        // Decode UTF-8 codepoint for \uXXXX escaping
                        uint32_t cp = 0;
                        size_t len = 1;
                        if ((c & 0xE0) == 0xC0 && i + 1 < s.size()) {
                            cp = ((c & 0x1F) << 6) | (static_cast<unsigned char>(s[i + 1]) & 0x3F);
                            len = 2;
                        } else if ((c & 0xF0) == 0xE0 && i + 2 < s.size()) {
                            cp = ((c & 0x0F) << 12) |
                                 ((static_cast<unsigned char>(s[i + 1]) & 0x3F) << 6) |
                                 (static_cast<unsigned char>(s[i + 2]) & 0x3F);
                            len = 3;
                        } else if ((c & 0xF8) == 0xF0 && i + 3 < s.size()) {
                            cp = ((c & 0x07) << 18) |
                                 ((static_cast<unsigned char>(s[i + 1]) & 0x3F) << 12) |
                                 ((static_cast<unsigned char>(s[i + 2]) & 0x3F) << 6) |
                                 (static_cast<unsigned char>(s[i + 3]) & 0x3F);
                            len = 4;
                        } else {
                            cp = c;
                            len = 1;
                        }
                        if (cp <= 0xFFFF) {
                            char buf[8];
                            std::snprintf(buf, sizeof(buf), "\\u%04x", cp);
                            out += buf;
                        } else {
                            cp -= 0x10000;
                            uint32_t hi = 0xD800 + (cp >> 10);
                            uint32_t lo = 0xDC00 + (cp & 0x3FF);
                            char buf[16];
                            std::snprintf(buf, sizeof(buf), "\\u%04x\\u%04x", hi, lo);
                            out += buf;
                        }
                        i += len;
                    }
                    break;
            }
        }
        out.push_back('"');
    }

    void dump_to(std::string& out, bool ensure_ascii) const {
        switch (type_) {
            case Type::Null: out += "null"; break;
            case Type::Bool: out += (bool_val_ ? "true" : "false"); break;
            case Type::Int: out += std::to_string(int_val_); break;
            case Type::Double: {
                if (std::isnan(double_val_) || std::isinf(double_val_)) {
                    out += "null";
                } else {
                    std::ostringstream oss;
                    oss << std::setprecision(15) << double_val_;
                    std::string s = oss.str();
                    if (s.find('.') == std::string::npos && s.find('e') == std::string::npos && s.find('E') == std::string::npos) {
                        s += ".0";
                    }
                    out += s;
                }
                break;
            }
            case Type::String:
                escape_string(str_val_, out, ensure_ascii);
                break;
            case Type::Array:
                out.push_back('[');
                for (size_t i = 0; i < arr_val_.size(); ++i) {
                    if (i > 0) out.push_back(',');
                    arr_val_[i].dump_to(out, ensure_ascii);
                }
                out.push_back(']');
                break;
            case Type::Object:
                out.push_back('{');
                for (size_t i = 0; i < obj_val_.size(); ++i) {
                    if (i > 0) out.push_back(',');
                    escape_string(obj_val_[i].first, out, ensure_ascii);
                    out.push_back(':');
                    obj_val_[i].second.dump_to(out, ensure_ascii);
                }
                out.push_back('}');
                break;
        }
    }

    class Parser {
        const std::string& src_;
        size_t pos_ = 0;

        void skip_ws() {
            while (pos_ < src_.size() &&
                   (src_[pos_] == ' ' || src_[pos_] == '\t' || src_[pos_] == '\r' || src_[pos_] == '\n')) {
                ++pos_;
            }
        }

        static void append_utf8(std::string& out, uint32_t cp) {
            if (cp <= 0x7F) {
                out.push_back(static_cast<char>(cp));
            } else if (cp <= 0x7FF) {
                out.push_back(static_cast<char>(0xC0 | ((cp >> 6) & 0x1F)));
                out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
            } else if (cp <= 0xFFFF) {
                out.push_back(static_cast<char>(0xE0 | ((cp >> 12) & 0x0F)));
                out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
                out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
            } else if (cp <= 0x10FFFF) {
                out.push_back(static_cast<char>(0xF0 | ((cp >> 18) & 0x07)));
                out.push_back(static_cast<char>(0x80 | ((cp >> 12) & 0x3F)));
                out.push_back(static_cast<char>(0x80 | ((cp >> 6) & 0x3F)));
                out.push_back(static_cast<char>(0x80 | (cp & 0x3F)));
            }
        }

        uint32_t parse_hex4() {
            if (pos_ + 4 > src_.size()) throw std::runtime_error("Invalid unicode escape");
            uint32_t v = 0;
            for (int i = 0; i < 4; ++i) {
                char c = src_[pos_++];
                v <<= 4;
                if (c >= '0' && c <= '9') v |= static_cast<uint32_t>(c - '0');
                else if (c >= 'a' && c <= 'f') v |= static_cast<uint32_t>(c - 'a' + 10);
                else if (c >= 'A' && c <= 'F') v |= static_cast<uint32_t>(c - 'A' + 10);
                else throw std::runtime_error("Invalid hex digit in unicode escape");
            }
            return v;
        }

        std::string parse_string() {
            if (pos_ >= src_.size() || src_[pos_] != '"') throw std::runtime_error("Expected '\"'");
            ++pos_;
            std::string out;
            while (pos_ < src_.size()) {
                char c = src_[pos_++];
                if (c == '"') return out;
                if (c == '\\') {
                    if (pos_ >= src_.size()) throw std::runtime_error("Unterminated escape");
                    char e = src_[pos_++];
                    switch (e) {
                        case '"': out.push_back('"'); break;
                        case '\\': out.push_back('\\'); break;
                        case '/': out.push_back('/'); break;
                        case 'b': out.push_back('\b'); break;
                        case 'f': out.push_back('\f'); break;
                        case 'n': out.push_back('\n'); break;
                        case 'r': out.push_back('\r'); break;
                        case 't': out.push_back('\t'); break;
                        case 'u': {
                            uint32_t cp = parse_hex4();
                            if (cp >= 0xD800 && cp <= 0xDBFF) {
                                if (pos_ + 2 <= src_.size() && src_[pos_] == '\\' && src_[pos_ + 1] == 'u') {
                                    pos_ += 2;
                                    uint32_t lo = parse_hex4();
                                    if (lo >= 0xDC00 && lo <= 0xDFFF) {
                                        cp = 0x10000 + (((cp - 0xD800) << 10) | (lo - 0xDC00));
                                    }
                                }
                            }
                            append_utf8(out, cp);
                            break;
                        }
                        default:
                            throw std::runtime_error("Invalid escape sequence");
                    }
                } else {
                    out.push_back(c);
                }
            }
            throw std::runtime_error("Unterminated string");
        }

        JsonValue parse_number() {
            size_t start = pos_;
            if (src_[pos_] == '-') ++pos_;
            bool is_float = false;
            while (pos_ < src_.size() && src_[pos_] >= '0' && src_[pos_] <= '9') ++pos_;
            if (pos_ < src_.size() && src_[pos_] == '.') {
                is_float = true;
                ++pos_;
                while (pos_ < src_.size() && src_[pos_] >= '0' && src_[pos_] <= '9') ++pos_;
            }
            if (pos_ < src_.size() && (src_[pos_] == 'e' || src_[pos_] == 'E')) {
                is_float = true;
                ++pos_;
                if (pos_ < src_.size() && (src_[pos_] == '+' || src_[pos_] == '-')) ++pos_;
                while (pos_ < src_.size() && src_[pos_] >= '0' && src_[pos_] <= '9') ++pos_;
            }
            std::string num_str = src_.substr(start, pos_ - start);
            if (is_float) {
                return JsonValue(std::stod(num_str));
            }
            try {
                return JsonValue(static_cast<int64_t>(std::stoll(num_str)));
            } catch (...) {
                return JsonValue(std::stod(num_str));
            }
        }

        JsonValue parse_array() {
            ++pos_; // '['
            JsonValue arr = JsonValue::array();
            skip_ws();
            if (pos_ < src_.size() && src_[pos_] == ']') {
                ++pos_;
                return arr;
            }
            while (true) {
                skip_ws();
                arr.push_back(parse_value());
                skip_ws();
                if (pos_ >= src_.size()) throw std::runtime_error("Unterminated array");
                if (src_[pos_] == ']') {
                    ++pos_;
                    return arr;
                }
                if (src_[pos_] != ',') throw std::runtime_error("Expected ',' or ']'");
                ++pos_;
            }
        }

        JsonValue parse_object() {
            ++pos_; // '{'
            JsonValue obj = JsonValue::object();
            skip_ws();
            if (pos_ < src_.size() && src_[pos_] == '}') {
                ++pos_;
                return obj;
            }
            while (true) {
                skip_ws();
                std::string key = parse_string();
                skip_ws();
                if (pos_ >= src_.size() || src_[pos_] != ':') throw std::runtime_error("Expected ':'");
                ++pos_;
                skip_ws();
                JsonValue val = parse_value();
                obj.set(key, std::move(val));
                skip_ws();
                if (pos_ >= src_.size()) throw std::runtime_error("Unterminated object");
                if (src_[pos_] == '}') {
                    ++pos_;
                    return obj;
                }
                if (src_[pos_] != ',') throw std::runtime_error("Expected ',' or '}'");
                ++pos_;
            }
        }

    public:
        explicit Parser(const std::string& src) : src_(src) {}

        JsonValue parse_value() {
            skip_ws();
            if (pos_ >= src_.size()) throw std::runtime_error("Unexpected end of JSON");
            char c = src_[pos_];
            if (c == '"') return JsonValue(parse_string());
            if (c == '[') return parse_array();
            if (c == '{') return parse_object();
            if (c == 't' && src_.compare(pos_, 4, "true") == 0) {
                pos_ += 4;
                return JsonValue(true);
            }
            if (c == 'f' && src_.compare(pos_, 5, "false") == 0) {
                pos_ += 5;
                return JsonValue(false);
            }
            if (c == 'n' && src_.compare(pos_, 4, "null") == 0) {
                pos_ += 4;
                return JsonValue(nullptr);
            }
            if (c == '-' || (c >= '0' && c <= '9')) return parse_number();
            throw std::runtime_error("Unexpected token in JSON");
        }

        void ensure_eof() {
            skip_ws();
            if (pos_ != src_.size()) throw std::runtime_error("Trailing characters in JSON");
        }
    };

public:
    static JsonValue parse(const std::string& text) {
        Parser p(text);
        JsonValue v = p.parse_value();
        p.ensure_eof();
        return v;
    }

    static bool try_parse(const std::string& text, JsonValue& out) {
        try {
            out = parse(text);
            return true;
        } catch (...) {
            return false;
        }
    }
};
