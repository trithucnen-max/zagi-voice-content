# Zagi Voice → Content

> **Trạng thái: Beta** — Tính năng đang tiếp tục hoàn thiện. Mọi góp ý hoặc báo lỗi vui lòng gửi về email: **dinhthuyduong86@gmail.com**.

Plugin biến **bản chép lời cuộc gọi CSKH** (từ `Zagi Call Transcriber` hoặc dán trực tiếp) thành tài sản marketing dùng được ngay: **tự ẩn thông tin cá nhân (PII)**, **rút FAQ & Insight khách hàng**, và **soạn kịch bản video ngắn 30–50 giây**.

- **Plugin ID:** `io.github.trithucnen-max.voice-content`
- **Phiên bản:** `v1.1.0`
- **Tương thích:** Zagi `>= 4.0.0`

## 1. Tính năng chính
- **Đồng bộ trực tiếp từ `Zagi Call Transcriber`:** 1 nút bấm tải toàn bộ bản chép lời đã có sang danh sách thả xuống.
- **Ẩn thông tin cá nhân (PII Scrubbing):** tự che SĐT Việt Nam, Email, CCCD/CMND (12 số) và số tài khoản ngân hàng trước khi gửi AI hay xuất nội dung.
- **Rút FAQ & Insight thật:** tách câu hỏi khách hay hỏi, câu trả lời và nỗi đau/rào cản mua hàng bằng AI cục bộ (`agy CLI`, job nền không timeout) hoặc fallback rule-based.
- **Soạn kịch bản video ngắn:** bố cục chuẩn **HOOK (0–3s) → NỘI DUNG CHÍNH (3–40s) → CTA (40–50s)**.
- **Lưu thẳng vào ERP Note:** định dạng HTML sạch cho `ReactQuill`.

## 2. Cài đặt & Cấu hình đồng bộ Call Transcriber
1. Cài và bật **Zagi Voice → Content** (và **Zagi Call Transcriber** nếu muốn đồng bộ tự động).
2. Vào **Cài đặt** của plugin:
   - `Địa chỉ API cục bộ Zagi`: giữ mặc định `http://127.0.0.1:9900`.
   - `Zagi API Key (zgk_...)`: tạo trong **Zagi → Công cụ → Ứng dụng, API & Webhook → API Key**, cấp quyền **`media:read`**, rồi dán vào đây.

## 3. Hướng dẫn sử dụng
1. Mở trang **Voice → Content**.
2. Bấm **Đồng bộ từ Call Transcriber** → chọn cuộc gọi cần dùng (hoặc dán thẳng văn bản vào ô lớn).
3. Giữ tick **Tự ẩn SĐT / Email / CCCD / STK** (có thể bấm **1. Ẩn PII** để xem trước bản đã che).
4. Bấm **2. Rút FAQ & Insight** hoặc **3. Soạn kịch bản video**.
5. Bấm **Copy** hoặc **Lưu ERP Note** để đưa vào kho nội dung marketing.

## 4. Workflow Nodes
| Node Type | Chức năng | Outputs (`{{ $node.<id>.<field> }}`) |
|---|---|---|
| `voice-content.maskPii` | Ẩn SĐT / Email / CCCD / STK | `maskedText`, `redactedCount` |
| `voice-content.extractFaq` | Rút FAQ & insight khách hàng | `faqs`, `insights`, `engine` |
| `voice-content.draftShortScript` | Viết kịch bản video ngắn | `script`, `engine` |

**Ví dụ Workflow:** `Khi có ghi âm cuộc gọi` → `call-transcriber.audioToText` → `voice-content.maskPii` → `voice-content.extractFaq`.

## 5. Public REST API
Base URL: `http://127.0.0.1:9900/api/v1/plugins/io.github.trithucnen-max.voice-content`

| Method | Path | Scope | Mô tả |
|---|---|---|---|
| `GET` | `/status` | `any` | Trạng thái & số job đang chạy |
| `POST` | `/mask-pii` | `chat:read` | Che thông tin cá nhân |
| `POST` | `/extract-faq` | `chat:read` | Trích FAQ & insight |
| `POST` | `/draft-script` | `chat:read` | Soạn kịch bản video ngắn |

## 6. Xử lý lỗi thường gặp
- **Bấm Đồng bộ báo thiếu `Zagi API Key`:** tạo key `zgk_*` có quyền `media:read` rồi dán vào mục **Cài đặt** của plugin.
- **Không thấy cuộc gọi mới:** kiểm tra bản ghi bên `Zagi Call Transcriber` đã bấm **Chép lời** (có text `transcript` hoặc `summary`) chưa.
