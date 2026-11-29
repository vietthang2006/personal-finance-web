import { api } from "@/shared/api/client";

const PAGE_LIMIT = 100;
const MAX_MONTHLY_PAGES = 5;

/**
 * Tải danh sách giao dịch trong khoảng ngày của tháng hiện tại.
 * Backend giới hạn limit <= 100 mỗi trang; hàm tự động lấy tiếp nếu đầy trang
 * (tối đa 500 bản ghi) và gắn cờ isTruncated nếu vẫn còn trang sau để báo rõ giới hạn dữ liệu.
 */
export async function fetchTransactionsForWindow({ fromDate, toDate }) {
  const items = [];
  let isTruncated = false;

  for (let page = 0; page < MAX_MONTHLY_PAGES; page += 1) {
    const batch = await api.get("/transactions", {
      params: {
        from_date: fromDate,
        to_date: toDate,
        offset: page * PAGE_LIMIT,
        limit: PAGE_LIMIT,
      },
    });

    if (!Array.isArray(batch) || batch.length === 0) {
      break;
    }

    items.push(...batch);

    if (batch.length < PAGE_LIMIT) {
      break;
    }

    if (page === MAX_MONTHLY_PAGES - 1) {
      isTruncated = true;
    }
  }

  return { items, isTruncated };
}
