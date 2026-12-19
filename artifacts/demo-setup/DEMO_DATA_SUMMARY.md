# FINP Demo Statement — Computed Validation Summary

> Computed directly from `artifacts/demo-setup/finp_demo_statement.csv` using exact `BigInt` cents arithmetic.

## 1. Tổng quan kiểm tra

| Chỉ số | Giá trị thực tế |
|---|---|
| Tổng số dòng giao dịch | **84** |
| Khoảng ngày | `2026-09-01` → `2026-12-15` |
| Đơn vị tiền tệ | `VND` |
| Dòng lỗi (invalid) | **0** |
| Dòng trùng lặp (duplicate) | **0** |
| Tổng thu nhập | **132.790.000 ₫** |
| Tổng chi tiêu | **58.743.000 ₫** |
| Dòng tiền ròng (Thặng dư) | **74.047.000 ₫** |
| Tỷ lệ tiết kiệm | **55.7%** |

## 2. Phân bổ theo từng tháng

| Tháng | Số giao dịch | Thu nhập | Chi tiêu | Dòng tiền ròng |
|---|---:|---:|---:|---:|
| 2026-09 | 21 | 30.885.000 ₫ | 13.809.000 ₫ | 17.076.000 ₫ |
| 2026-10 | 20 | 32.210.000 ₫ | 15.008.000 ₫ | 17.202.000 ₫ |
| 2026-11 | 21 | 33.695.000 ₫ | 15.067.000 ₫ | 18.628.000 ₫ |
| 2026-12 | 22 | 36.000.000 ₫ | 14.859.000 ₫ | 21.141.000 ₫ |

## 3. Phân bổ theo danh mục gợi ý (`DEMO_CATEGORY_MAPPING.csv`)

| Loại | Danh mục gợi ý | Tổng tiền |
|---|---|---:|
| Thu nhập | Lương | 107.000.000 ₫ |
| Chi tiêu | Nhà ở | 28.800.000 ₫ |
| Thu nhập | Thu nhập phụ | 15.400.000 ₫ |
| Thu nhập | Thưởng | 9.800.000 ₫ |
| Chi tiêu | Ăn uống | 6.681.000 ₫ |
| Chi tiêu | Cá nhân & Gia đình | 6.450.000 ₫ |
| Chi tiêu | Tiện ích & Đăng ký | 5.487.000 ₫ |
| Chi tiêu | Mua sắm | 4.280.000 ₫ |
| Chi tiêu | Sức khỏe | 2.345.000 ₫ |
| Chi tiêu | Di chuyển | 1.880.000 ₫ |
| Chi tiêu | Giáo dục | 1.770.000 ₫ |
| Chi tiêu | Giải trí | 1.050.000 ₫ |
| Thu nhập | Lãi & Hoàn tiền | 590.000 ₫ |
