import * as XLSX from "xlsx";

/**
 * Bộ phân tích sao kê theo mẫu phía Frontend (không can thiệp Backend).
 * Hỗ trợ đọc trực tiếp file Excel (.xlsx/.xls) và CSV, chuẩn hóa thành CSV chuẩn hệ thống
 * (`transaction_date,kind,amount,merchant,description`) trước khi gửi lên `/imports/preview`.
 */

export const STATEMENT_TEMPLATES = [
  {
    id: "vietcombank",
    name: "Ngân hàng Vietcombank (VCB)",
    shortLabel: "Vietcombank",
    accept: ".xlsx,.xls,.csv",
    hint: "Hỗ trợ trực tiếp tệp Excel (.xlsx) và .csv từ Vietcombank · Tự động lọc Ngày/TNX Date, Ghi nợ, Ghi có và Nội dung chi tiết.",
  },
  {
    id: "standard",
    name: "Mẫu chuẩn hệ thống (CSV / XLSX)",
    shortLabel: "Mẫu chuẩn",
    accept: ".csv,.xlsx",
    hint: "Tệp có sẵn các cột transaction_date, kind, amount (hỗ trợ .csv UTF-8 và .xlsx).",
  },
];

export function getStatementTemplate(templateId) {
  return (
    STATEMENT_TEMPLATES.find((tpl) => tpl.id === templateId) ||
    STATEMENT_TEMPLATES[0]
  );
}

/**
 * Parser CSV chuẩn RFC-4180 hỗ trợ ô nhiều dòng trong dấu ngoặc kép (như header VCB)
 * và dấu ngoặc kép escape `""`.
 */
export function parseCsvRows(text) {
  const cleanText = String(text ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const ch = cleanText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (cleanText[i + 1] === "\n") {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function normalizeHeaderCell(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function findVcbColumnMap(rows) {
  for (let r = 0; r < rows.length; r += 1) {
    const cells = rows[r];
    if (!cells || cells.length < 4) continue;

    let dateIdx = -1;
    let debitIdx = -1;
    let creditIdx = -1;
    let detailIdx = -1;

    for (let c = 0; c < cells.length; c += 1) {
      const norm = normalizeHeaderCell(cells[c]);
      if (!norm) continue;

      if (
        dateIdx === -1 &&
        (norm.includes("tnx date") ||
          norm.includes("doc no") ||
          norm.includes("so ct") ||
          norm.startsWith("ngay/"))
      ) {
        dateIdx = c;
      } else if (
        debitIdx === -1 &&
        (norm.includes("ghi no") || norm.includes("debit"))
      ) {
        debitIdx = c;
      } else if (
        creditIdx === -1 &&
        (norm.includes("ghi co") || norm.includes("credit"))
      ) {
        creditIdx = c;
      } else if (
        detailIdx === -1 &&
        (norm.includes("noi dung chi tiet") ||
          norm.includes("transactions in detail"))
      ) {
        detailIdx = c;
      }
    }

    if (dateIdx !== -1 && debitIdx !== -1 && creditIdx !== -1 && detailIdx !== -1) {
      return { headerRowIndex: r, dateIdx, debitIdx, creditIdx, detailIdx };
    }
  }
  return null;
}

/**
 * Trích xuất ngày giao dịch `YYYY-MM-DD` từ ô "Ngày/ TNX Date/ Số CT/ Doc No"
 * (hỗ trợ trường hợp ô chứa cả ngày và số chứng từ trên 2 dòng hoặc cách nhau khoảng trắng).
 */
export function extractIsoDate(cell) {
  if (cell instanceof Date && !Number.isNaN(cell.getTime())) {
    const year = cell.getFullYear();
    const month = cell.getMonth() + 1;
    const day = cell.getDate();
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const raw = String(cell ?? "").trim();
  if (!raw) return null;

  // Dạng YYYY-MM-DD hoặc YYYY/MM/DD
  const ymd = raw.match(/\b(\d{4})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  // Dạng DD/MM/YYYY hoặc DD-MM-YYYY (chuẩn sao kê VCB)
  const dmy = raw.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (isValidCalendarDate(year, month, day)) {
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  return null;
}

function isValidCalendarDate(year, month, day) {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const d = new Date(year, month - 1, day);
  return (
    d.getFullYear() === year &&
    d.getMonth() === month - 1 &&
    d.getDate() === day
  );
}

/**
 * Chuẩn hóa chuỗi tiền tệ ngân hàng ("91,419 VND", "1.250.000", "250,000.50")
 * sang chuỗi decimal chuẩn không dấu phân cách hàng nghìn. Trả null nếu rỗng hoặc <= 0.
 */
export function parseBankAmount(cell) {
  if (typeof cell === "number") {
    if (!Number.isFinite(cell) || cell <= 0) return null;
    const fixed = cell.toFixed(2);
    return fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed;
  }

  const cleaned = String(cell ?? "")
    .replace(/[^\d.,-]/g, "")
    .trim();
  if (!cleaned || cleaned === "-" || cleaned === "." || cleaned === ",") {
    return null;
  }

  let normalized = cleaned;
  const hasComma = normalized.includes(",");
  const hasDot = normalized.includes(".");

  if (hasComma && hasDot) {
    // Dấu xuất hiện sau cùng là dấu thập phân
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  } else if (hasComma) {
    // Nếu dạng "91,419" hoặc "1,200,000" -> dấu phẩy là phân cách hàng nghìn
    if (/^-?\d{1,3}(,\d{3})+$/.test(normalized)) {
      normalized = normalized.replace(/,/g, "");
    } else {
      normalized = normalized.replace(",", ".");
    }
  } else if (hasDot) {
    // Nếu dạng "1.200.000" -> dấu chấm là phân cách hàng nghìn
    if (/^-?\d{1,3}(\.\d{3})+$/.test(normalized)) {
      normalized = normalized.replace(/\./g, "");
    }
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return null;

  // Giữ tối đa 2 chữ số thập phân khớp numeric(18,2) ở backend
  const fixed = num.toFixed(2);
  return fixed.endsWith(".00") ? fixed.slice(0, -3) : fixed;
}

function cleanDescription(cell) {
  return String(cell ?? "")
    .replace(/\r?\n+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isSummaryOrFooterRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return true;
  return (
    joined.startsWith("tong so") ||
    joined.startsWith("total") ||
    joined.startsWith("so du cuoi ky") ||
    joined.startsWith("closing balance") ||
    joined.startsWith("tran trong cam on") ||
    joined.startsWith("vietcombank") ||
    joined.startsWith("ghi chu:") ||
    joined.startsWith("note:")
  );
}

/**
 * Lọc và chuyển đổi bảng 2 chiều (từ CSV hoặc sheet XLSX) theo mẫu Vietcombank.
 */
export function parseVietcombankRows(rows) {
  const colMap = findVcbColumnMap(rows);

  if (!colMap) {
    throw new Error(
      'Không tìm thấy tiêu đề bảng sao kê Vietcombank ("Ngày/ TNX Date/ Số CT/ Doc No", "Số tiền ghi nợ/ Debit", "Số tiền ghi có/ Credit", "Nội dung chi tiết/ Transactions in detail"). Vui lòng kiểm tra lại đúng tệp sao kê VCB.'
    );
  }

  const transactions = [];
  let incomeCount = 0;
  let expenseCount = 0;
  let skippedRows = 0;

  for (let i = colMap.headerRowIndex + 1; i < rows.length; i += 1) {
    const cells = rows[i];
    if (!cells || cells.every((c) => !String(c ?? "").trim())) {
      continue;
    }

    if (isSummaryOrFooterRow(cells)) {
      break;
    }

    const txDate = extractIsoDate(cells[colMap.dateIdx]);
    const debitAmount = parseBankAmount(cells[colMap.debitIdx]);
    const creditAmount = parseBankAmount(cells[colMap.creditIdx]);
    const description = cleanDescription(cells[colMap.detailIdx]);

    if (!txDate || (!debitAmount && !creditAmount)) {
      skippedRows += 1;
      continue;
    }

    if (creditAmount) {
      transactions.push({
        transaction_date: txDate,
        kind: "income",
        amount: creditAmount,
        merchant: "",
        description,
      });
      incomeCount += 1;
    }

    if (debitAmount) {
      transactions.push({
        transaction_date: txDate,
        kind: "expense",
        amount: debitAmount,
        merchant: "",
        description,
      });
      expenseCount += 1;
    }
  }

  if (transactions.length === 0) {
    throw new Error(
      "Tệp sao kê Vietcombank không có dòng giao dịch hợp lệ nào (cần có Ngày giao dịch và Số tiền ghi nợ hoặc Số tiền ghi có)."
    );
  }

  return {
    transactions,
    summary: {
      totalRows: transactions.length,
      incomeCount,
      expenseCount,
      skippedRows,
    },
  };
}

export function parseVietcombankCsv(csvText) {
  return parseVietcombankRows(parseCsvRows(csvText));
}

export function parseVietcombankWorkbookBuffer(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, {
    type: "array",
    cellDates: true,
  });

  if (!workbook.SheetNames.length) {
    throw new Error("Tệp Excel không chứa trang tính (sheet) nào.");
  }

  for (let i = 0; i < workbook.SheetNames.length; i += 1) {
    const sheet = workbook.Sheets[workbook.SheetNames[i]];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: true,
      defval: "",
    });
    if (findVcbColumnMap(rows)) {
      return parseVietcombankRows(rows);
    }
  }

  throw new Error(
    'Không tìm thấy bảng sao kê Vietcombank trong tệp Excel ("Ngày/ TNX Date/ Số CT/ Doc No", "Số tiền ghi nợ/ Debit", "Số tiền ghi có/ Credit", "Nội dung chi tiết/ Transactions in detail").'
  );
}

/**
 * Đọc trực tiếp tệp .xlsx / .xls / .csv sao kê Vietcombank trên trình duyệt.
 */
export async function parseVietcombankFile(file) {
  const lower = String(file?.name ?? "").toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    return parseVietcombankWorkbookBuffer(buffer);
  }
  const text = await file.text();
  return parseVietcombankCsv(text);
}

/**
 * Tạo tệp mẫu Excel (.xlsx) theo đúng cấu trúc sao kê Vietcombank để người dùng tải thử.
 */
export function buildVietcombankSampleXlsxBlob() {
  const aoa = [
    ["", "", "", "SAO KÊ TÀI KHOẢN\nSTATEMENT OF ACCOUNT", "", ""],
    ["", "", "", "", "", ""],
    [
      "STT\nNo.",
      "Ngày/\nTNX Date/ Số CT/ Doc No",
      "Số tiền ghi nợ/\nDebit",
      "Số tiền ghi có/\nCredit",
      "Số dư/\nBalance",
      "Nội dung chi tiết/\nTransactions in detail",
    ],
    [1, "25/11/2026\n5219.10234", 65000, "", 1435000, "Thanh toan Highlands Coffee"],
    [2, "26/11/2026\n5219.10511", 185000, "", 1250000, "Grab di chuyen cong tac"],
    [3, "27/11/2026\n5219.10890", "", 15000000, 16250000, "Cong ty ABC chuyen luong thang 11"],
    ["Tổng số/ Total:", "", "", "", "", ""],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, "SaoKeVCB");
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

function escapeCsvField(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Tạo tệp CSV UTF-8 chuẩn hệ thống từ danh sách giao dịch đã lọc để gửi về backend.
 */
export function buildNormalizedImportFile(transactions, originalName = "sao-ke.csv") {
  const header = "transaction_date,kind,amount,merchant,description";
  const lines = transactions.map((tx) =>
    [
      escapeCsvField(tx.transaction_date),
      escapeCsvField(tx.kind),
      escapeCsvField(tx.amount),
      escapeCsvField(tx.merchant),
      escapeCsvField(tx.description),
    ].join(",")
  );

  const csvContent = `\uFEFF${[header, ...lines].join("\n")}`;
  const baseName = originalName.replace(/\.[^.]+$/, "");
  return new File([csvContent], `vcb-${baseName}.csv`, {
    type: "text/csv;charset=utf-8",
  });
}
