# Thư mục kết quả kiểm thử (`tests/result/`)

Mỗi lần chạy `pytest` (toàn bộ 4 cấp độ hoặc theo marker), hệ thống tự động sinh đầy đủ báo cáo kèm mốc thời gian vào thư mục này:

- `test-report-latest.md`: Báo cáo Markdown phiên chạy mới nhất (cấu trúc đồng bộ với `docs/test-report.md`: thời gian bắt đầu/kết thúc, tổng thời lượng, bảng tổng hợp theo cấp độ/thư mục, phân bố marker, danh sách ca `PASSED`, bảng lỗi `FAILED`/`ERROR` kèm traceback rút gọn, và ca `SKIPPED`/`DESELECTED`).
- `test-report-<YYYY-MM-DD_HH-MM-SS>.md`: Bản lưu lịch sử báo cáo Markdown theo từng lần chạy.
- `test-summary-latest.json` & `test-summary-<YYYY-MM-DD_HH-MM-SS>.json`: Dữ liệu JSON có cấu trúc phục vụ đối chiếu tự động hoặc công cụ ngoài.
- `junit.xml`: Kết quả chuẩn JUnit XML (cấu hình qua `addopts` trong `pyproject.toml`).
- `pytest.log`: Nhật ký thực thi chi tiết kèm timestamp từng dòng (cấu hình qua `log_file` trong `pyproject.toml`).
