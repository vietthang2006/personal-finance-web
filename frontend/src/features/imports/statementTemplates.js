import * as XLSX from "xlsx";
import { getCurrentLang } from "@/shared/i18n/i18nContext";

/**
 * Bộ phân tích sao kê theo mẫu phía Frontend (không can thiệp Backend).
 * Hỗ trợ đọc trực tiếp file Excel (.xlsx/.xls) và CSV, chuẩn hóa thành CSV chuẩn hệ thống
 * (`transaction_date,kind,amount,merchant,description`) trước khi gửi lên `/imports/preview`.
 */

export const STATEMENT_TEMPLATES = [
  {
    id: "vietcombank",
    name: "Ngân hàng Vietcombank (VCB)",
    enName: "Vietcombank (VCB)",
    shortLabel: "Vietcombank",
    enShortLabel: "Vietcombank",
    filePrefix: "vcb",
    accept: ".xlsx,.xls,.csv",
    hint: "Hỗ trợ trực tiếp tệp Excel (.xlsx) và .csv từ Vietcombank · Tự động lọc Ngày/TNX Date, Ghi nợ, Ghi có và Nội dung chi tiết.",
    enHint:
      "Supports Vietcombank Excel (.xlsx) & .csv directly · Auto-parses TNX Date, Debit, Credit, and Details.",
  },
  {
    id: "techcombank",
    name: "Ngân hàng Techcombank (TCB)",
    enName: "Techcombank (TCB)",
    shortLabel: "Techcombank",
    enShortLabel: "Techcombank",
    filePrefix: "tcb",
    accept: ".xlsx,.xls,.csv",
    hint: "Hỗ trợ trực tiếp tệp Excel (.xlsx/.xls) và .csv từ Techcombank · Tự động lọc Ngày giao dịch, NH Đối tác, Diễn giải, Nợ TKTT và Có TKTT.",
    enHint:
      "Supports Techcombank Excel (.xlsx/.xls) & .csv directly · Auto-parses Transaction Date, Remitter Bank, Details, Debit, and Credit.",
  },
  {
    id: "bidv",
    name: "Ngân hàng BIDV",
    enName: "BIDV Bank",
    shortLabel: "BIDV",
    enShortLabel: "BIDV",
    filePrefix: "bidv",
    accept: ".xlsx,.xls,.csv",
    hint: "Hỗ trợ trực tiếp tệp Excel (.xlsx/.xls) và .csv từ BIDV · Tự động lọc Ngày giao dịch, Phát sinh nợ và Phát sinh có (để trống đối tác & ghi chú).",
    enHint:
      "Supports BIDV Excel (.xlsx/.xls) & .csv directly · Auto-parses Transaction Date, Debit amount, and Credit amount (leaving merchant & notes blank).",
  },
  {
    id: "vietinbank",
    name: "Ngân hàng VietinBank (CTG)",
    enName: "VietinBank (CTG)",
    shortLabel: "VietinBank",
    enShortLabel: "VietinBank",
    filePrefix: "ctg",
    accept: ".xlsx,.xls,.csv",
    hint: "Hỗ trợ trực tiếp tệp Excel (.xlsx/.xls) và .csv từ VietinBank · Tự động lọc Ngày giao dịch, Ngân hàng đối ứng, Nội dung giao dịch, Ghi Nợ và Ghi Có.",
    enHint:
      "Supports VietinBank Excel (.xlsx/.xls) & .csv directly · Auto-parses Transaction date, Corresponsive bank, Transaction details, Debit, and Credit.",
  },
  {
    id: "standard",
    name: "Mẫu chuẩn hệ thống (CSV / XLSX)",
    enName: "Standard System Template (CSV / XLSX)",
    shortLabel: "Mẫu chuẩn",
    enShortLabel: "Standard",
    filePrefix: "std",
    accept: ".csv,.xlsx",
    hint: "Tệp có sẵn các cột transaction_date, kind, amount (hỗ trợ .csv UTF-8 và .xlsx).",
    enHint:
      "File with transaction_date, kind, amount columns (supports UTF-8 .csv and .xlsx).",
  },
];

export function isBankTemplate(templateId) {
  return (
    templateId === "vietcombank" ||
    templateId === "techcombank" ||
    templateId === "bidv" ||
    templateId === "vietinbank"
  );
}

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
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? 'Vietcombank statement headers not found ("Ngày/ TNX Date/ Số CT/ Doc No", "Số tiền ghi nợ/ Debit", "Số tiền ghi có/ Credit", "Nội dung chi tiết/ Transactions in detail"). Please verify that you uploaded a valid VCB statement file.'
        : 'Không tìm thấy tiêu đề bảng sao kê Vietcombank ("Ngày/ TNX Date/ Số CT/ Doc No", "Số tiền ghi nợ/ Debit", "Số tiền ghi có/ Credit", "Nội dung chi tiết/ Transactions in detail"). Vui lòng kiểm tra lại đúng tệp sao kê VCB.'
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
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "No valid transaction rows found in this Vietcombank statement (requires a transaction date and either a Debit or Credit amount)."
        : "Tệp sao kê Vietcombank không có dòng giao dịch hợp lệ nào (cần có Ngày giao dịch và Số tiền ghi nợ hoặc Số tiền ghi có)."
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
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "This Excel file does not contain any worksheets."
        : "Tệp Excel không chứa trang tính (sheet) nào."
    );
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

  const isEn = getCurrentLang() === "en";
  throw new Error(
    isEn
      ? 'Vietcombank statement table not found in this Excel file ("Ngày/ TNX Date/ Số CT/ Doc No", "Số tiền ghi nợ/ Debit", "Số tiền ghi có/ Credit", "Nội dung chi tiết/ Transactions in detail").'
      : 'Không tìm thấy bảng sao kê Vietcombank trong tệp Excel ("Ngày/ TNX Date/ Số CT/ Doc No", "Số tiền ghi nợ/ Debit", "Số tiền ghi có/ Credit", "Nội dung chi tiết/ Transactions in detail").'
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
 * Tìm dòng tiêu đề bảng sao kê Techcombank:
 * "Ngày giao dịch (1) / Transaction Date", "NH Đối tác / Remitter Bank",
 * "Diễn giải / Details", "Nợ TKTT / Debit", "Có TKTT / Credit".
 */
function findTcbColumnMap(rows) {
  for (let r = 0; r < rows.length; r += 1) {
    const cells = rows[r];
    if (!cells || cells.length < 4) continue;

    let dateIdx = -1;
    let remitterBankIdx = -1;
    let detailIdx = -1;
    let debitIdx = -1;
    let creditIdx = -1;

    for (let c = 0; c < cells.length; c += 1) {
      const norm = normalizeHeaderCell(cells[c]);
      if (!norm) continue;

      if (
        dateIdx === -1 &&
        (norm.includes("ngay giao dich") || norm.includes("transaction date"))
      ) {
        dateIdx = c;
      } else if (
        remitterBankIdx === -1 &&
        (norm.includes("nh doi tac") || norm.includes("remitter bank"))
      ) {
        remitterBankIdx = c;
      } else if (
        detailIdx === -1 &&
        (norm.includes("dien giai") || norm.includes("details"))
      ) {
        detailIdx = c;
      } else if (
        debitIdx === -1 &&
        (norm.includes("no tktt") ||
          (norm.includes("debit") && !norm.includes("credit")))
      ) {
        debitIdx = c;
      } else if (
        creditIdx === -1 &&
        (norm.includes("co tktt") ||
          (norm.includes("credit") && !norm.includes("debit")))
      ) {
        creditIdx = c;
      }
    }

    if (
      dateIdx !== -1 &&
      debitIdx !== -1 &&
      creditIdx !== -1 &&
      detailIdx !== -1
    ) {
      return {
        headerRowIndex: r,
        dateIdx,
        remitterBankIdx,
        detailIdx,
        debitIdx,
        creditIdx,
      };
    }
  }
  return null;
}

function isTcbEndSummaryRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return false;
  return (
    joined.includes("cong doanh so") ||
    joined.includes("total volume") ||
    joined.includes("so du cuoi ky") ||
    joined.includes("ending balance")
  );
}

function isTcbSkippableRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return true;
  return (
    joined.includes("so du dau ky") ||
    joined.includes("opening balance") ||
    joined.includes("phieu nay duoc in tu dich vu ngan hang dien tu") ||
    joined.includes("this document was generated from techcombank") ||
    (joined.includes("ngay giao dich") && joined.includes("no tktt"))
  );
}

/**
 * Lọc và chuyển đổi bảng 2 chiều (từ CSV hoặc sheet XLSX) theo mẫu Techcombank.
 * - Ngày giao dịch -> transaction_date
 * - NH Đối tác -> merchant (Đối tác / Cửa hàng)
 * - Diễn giải -> description (Ghi chú)
 * - Nợ TKTT (Debit) -> kind = "expense"
 * - Có TKTT (Credit) -> kind = "income"
 */
export function parseTechcombankRows(rows) {
  const colMap = findTcbColumnMap(rows);

  if (!colMap) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? 'Techcombank statement headers not found ("Ngày giao dịch / Transaction Date", "NH Đối tác / Remitter Bank", "Diễn giải / Details", "Nợ TKTT / Debit", "Có TKTT / Credit"). Please verify that you uploaded a valid Techcombank statement file.'
        : 'Không tìm thấy tiêu đề bảng sao kê Techcombank ("Ngày giao dịch / Transaction Date", "NH Đối tác / Remitter Bank", "Diễn giải / Details", "Nợ TKTT / Debit", "Có TKTT / Credit"). Vui lòng kiểm tra lại đúng tệp sao kê Techcombank.'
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

    if (isTcbEndSummaryRow(cells)) {
      break;
    }

    if (isTcbSkippableRow(cells)) {
      continue;
    }

    const txDate = extractIsoDate(cells[colMap.dateIdx]);
    const debitAmount = parseBankAmount(cells[colMap.debitIdx]);
    const creditAmount = parseBankAmount(cells[colMap.creditIdx]);
    const merchant =
      colMap.remitterBankIdx !== -1
        ? cleanDescription(cells[colMap.remitterBankIdx]).slice(0, 150)
        : "";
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
        merchant,
        description,
      });
      incomeCount += 1;
    }

    if (debitAmount) {
      transactions.push({
        transaction_date: txDate,
        kind: "expense",
        amount: debitAmount,
        merchant,
        description,
      });
      expenseCount += 1;
    }
  }

  if (transactions.length === 0) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "No valid transaction rows found in this Techcombank statement (requires a Transaction Date and either a Debit or Credit amount)."
        : "Tệp sao kê Techcombank không có dòng giao dịch hợp lệ nào (cần có Ngày giao dịch và Nợ TKTT hoặc Có TKTT)."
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

export function parseTechcombankCsv(csvText) {
  return parseTechcombankRows(parseCsvRows(csvText));
}

export function parseTechcombankWorkbookBuffer(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, {
    type: "array",
    cellDates: true,
  });

  if (!workbook.SheetNames.length) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "This Excel file does not contain any worksheets."
        : "Tệp Excel không chứa trang tính (sheet) nào."
    );
  }

  for (let i = 0; i < workbook.SheetNames.length; i += 1) {
    const sheet = workbook.Sheets[workbook.SheetNames[i]];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: true,
      defval: "",
    });
    if (findTcbColumnMap(rows)) {
      return parseTechcombankRows(rows);
    }
  }

  const isEn = getCurrentLang() === "en";
  throw new Error(
    isEn
      ? 'Techcombank statement table not found in this Excel file ("Ngày giao dịch / Transaction Date", "NH Đối tác / Remitter Bank", "Diễn giải / Details", "Nợ TKTT / Debit", "Có TKTT / Credit").'
      : 'Không tìm thấy bảng sao kê Techcombank trong tệp Excel ("Ngày giao dịch / Transaction Date", "NH Đối tác / Remitter Bank", "Diễn giải / Details", "Nợ TKTT / Debit", "Có TKTT / Credit").'
  );
}

/**
 * Đọc trực tiếp tệp .xlsx / .xls / .csv sao kê Techcombank trên trình duyệt.
 */
export async function parseTechcombankFile(file) {
  const lower = String(file?.name ?? "").toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    return parseTechcombankWorkbookBuffer(buffer);
  }
  const text = await file.text();
  return parseTechcombankCsv(text);
}

/**
 * Tạo tệp mẫu Excel (.xlsx) theo đúng cấu trúc sao kê Techcombank để người dùng tải thử.
 */
export function buildTechcombankSampleXlsxBlob() {
  const aoa = [
    ["", "NGÂN HÀNG TMCP KỸ THƯƠNG VIỆT NAM", "", "", "", "", "", ""],
    ["", "SỔ PHỤ KIÊM PHIẾU BÁO NỢ/ CÓ", "", "", "", "", "", ""],
    ["", "BANK STATEMENT/ DEBIT - CREDIT TRANSACTION", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", ""],
    [
      "Ngày giao dịch (1)\nTransaction Date",
      "Đối tác\nRemitter",
      "NH Đối tác\nRemitter Bank",
      "Diễn giải\nDetails",
      "Số bút toán\nTransaction No",
      "Nợ TKTT\nDebit",
      "Có TKTT\nCredit",
      "Số dư (2)\nBalance",
    ],
    ["Số dư đầu kỳ/ Opening balance", "", "", "", "", "", "", "452,072"],
    [
      "28/11/2026",
      "NGUYEN THI LAN HUONG",
      "NGAN HANG TMCP CONG THUONG VIET NAM (VIETINBANK)",
      "Chuyen khoan thanh toan",
      "FT26332465807080",
      "25,000",
      "",
      "427,072",
    ],
    [
      "28/11/2026",
      "",
      "TECHCOMBANK",
      "Tra lai so du tren tai khoan - thang 11/2026",
      "",
      "",
      "10",
      "427,082",
    ],
    ["Cộng doanh số/Total volume", "", "", "", "", "25,000", "10", ""],
    ["Số dư cuối kỳ/ Ending balance", "", "", "", "", "427,082", "", ""],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, "SaoKeTCB");
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/**
 * Tìm dòng tiêu đề bảng sao kê BIDV:
 * "Ngày giao dịch / (Trans.Date)", "Phát sinh nợ / (Debit amount)", "Phát sinh có / (Credit amount)".
 */
function findBidvColumnMap(rows) {
  for (let r = 0; r < rows.length; r += 1) {
    const cells = rows[r];
    if (!cells || cells.length < 4) continue;

    let dateIdx = -1;
    let debitIdx = -1;
    let creditIdx = -1;

    for (let c = 0; c < cells.length; c += 1) {
      const norm = normalizeHeaderCell(cells[c]);
      if (!norm) continue;

      if (
        dateIdx === -1 &&
        (norm.includes("ngay giao dich") ||
          norm.includes("trans.date") ||
          norm.includes("trans date"))
      ) {
        dateIdx = c;
      } else if (
        debitIdx === -1 &&
        (norm.includes("phat sinh no") || norm.includes("debit amount"))
      ) {
        debitIdx = c;
      } else if (
        creditIdx === -1 &&
        (norm.includes("phat sinh co") || norm.includes("credit amount"))
      ) {
        creditIdx = c;
      }
    }

    if (dateIdx !== -1 && debitIdx !== -1 && creditIdx !== -1) {
      return {
        headerRowIndex: r,
        dateIdx,
        debitIdx,
        creditIdx,
      };
    }
  }
  return null;
}

function isBidvEndSummaryRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return false;
  return (
    joined.includes("cong phat sinh") ||
    joined.includes("total amount") ||
    joined.includes("so du cuoi ky") ||
    joined.includes("closing balance")
  );
}

function isBidvSkippableRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return true;
  return (
    joined.includes("so du dau ky") ||
    joined.includes("opening balance") ||
    (joined.includes("trans.date") && joined.includes("debit amount")) ||
    (joined.includes("ngay giao dich") && joined.includes("phat sinh no"))
  );
}

/**
 * Lọc và chuyển đổi bảng 2 chiều (từ CSV hoặc sheet XLSX) theo mẫu BIDV.
 * - Ngày giao dịch -> transaction_date
 * - Phát sinh nợ -> kind = "expense"
 * - Phát sinh có -> kind = "income"
 * - Đối tác / cửa hàng (merchant) -> ""
 * - Ghi chú (description) -> ""
 */
export function parseBidvRows(rows) {
  const colMap = findBidvColumnMap(rows);

  if (!colMap) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? 'BIDV statement headers not found ("Ngày giao dịch / (Trans.Date)", "Phát sinh nợ / (Debit amount)", "Phát sinh có / (Credit amount)"). Please verify that you uploaded a valid BIDV statement file.'
        : 'Không tìm thấy tiêu đề bảng sao kê BIDV ("Ngày giao dịch / (Trans.Date)", "Phát sinh nợ / (Debit amount)", "Phát sinh có / (Credit amount)"). Vui lòng kiểm tra lại đúng tệp sao kê BIDV.'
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

    if (isBidvEndSummaryRow(cells)) {
      break;
    }

    if (isBidvSkippableRow(cells)) {
      continue;
    }

    const txDate = extractIsoDate(cells[colMap.dateIdx]);
    const debitAmount = parseBankAmount(cells[colMap.debitIdx]);
    const creditAmount = parseBankAmount(cells[colMap.creditIdx]);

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
        description: "",
      });
      incomeCount += 1;
    }

    if (debitAmount) {
      transactions.push({
        transaction_date: txDate,
        kind: "expense",
        amount: debitAmount,
        merchant: "",
        description: "",
      });
      expenseCount += 1;
    }
  }

  if (transactions.length === 0) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "No valid transaction rows found in this BIDV statement (requires a Transaction Date and either a Debit amount or Credit amount)."
        : "Tệp sao kê BIDV không có dòng giao dịch hợp lệ nào (cần có Ngày giao dịch và Phát sinh nợ hoặc Phát sinh có)."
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

export function parseBidvCsv(csvText) {
  return parseBidvRows(parseCsvRows(csvText));
}

export function parseBidvWorkbookBuffer(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, {
    type: "array",
    cellDates: true,
  });

  if (!workbook.SheetNames.length) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "This Excel file does not contain any worksheets."
        : "Tệp Excel không chứa trang tính (sheet) nào."
    );
  }

  for (let i = 0; i < workbook.SheetNames.length; i += 1) {
    const sheet = workbook.Sheets[workbook.SheetNames[i]];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: true,
      defval: "",
    });
    if (findBidvColumnMap(rows)) {
      return parseBidvRows(rows);
    }
  }

  const isEn = getCurrentLang() === "en";
  throw new Error(
    isEn
      ? 'BIDV statement table not found in this Excel file ("Ngày giao dịch / (Trans.Date)", "Phát sinh nợ / (Debit amount)", "Phát sinh có / (Credit amount)").'
      : 'Không tìm thấy bảng sao kê BIDV trong tệp Excel ("Ngày giao dịch / (Trans.Date)", "Phát sinh nợ / (Debit amount)", "Phát sinh có / (Credit amount)").'
  );
}

/**
 * Đọc trực tiếp tệp .xlsx / .xls / .csv sao kê BIDV trên trình duyệt.
 */
export async function parseBidvFile(file) {
  const lower = String(file?.name ?? "").toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    return parseBidvWorkbookBuffer(buffer);
  }
  const text = await file.text();
  return parseBidvCsv(text);
}

/**
 * Tạo tệp mẫu Excel (.xlsx) theo đúng cấu trúc sao kê BIDV để người dùng tải thử.
 */
export function buildBidvSampleXlsxBlob() {
  const aoa = [
    ["NGÂN HÀNG TMCP ĐẦU TƯ VÀ PHÁT TRIỂN VIỆT NAM", "", "", "", "", "", ""],
    ["SAO KÊ TÀI KHOẢN TIỀN GỬI KHÁCH HÀNG/ACCOUNT STATEMENT", "", "", "", "", "", ""],
    ["", "", "", "", "", "", ""],
    [
      "STT",
      "Ngày giao dịch",
      "Ngày hiệu lực",
      "Mã giao dịch",
      "Phát sinh nợ",
      "Phát sinh có",
      "Số dư",
    ],
    [
      "(No)",
      "(Trans.Date)",
      "(EFD.Date)",
      "(Trans.Code)",
      "(Debit amount)",
      "(Credit amount)",
      "(Balance)",
    ],
    ["Số dư đầu kỳ", "", "", "", "", "", "2,118,033.00"],
    [1, "2026-11-23 11:58:57", "2026-11-23", "DWATMCSHONUS", "400,000.00", "0.00", "1,718,033.00"],
    [2, "2026-11-23 11:58:57", "2026-11-23", "DDM", "1,100.00", "0.00", "1,716,933.00"],
    [3, "2026-11-28 01:23:15", "2026-11-28", "IIPD", "0.00", "171.00", "1,717,104.00"],
    ["Cộng phát sinh", "", "", "", "401,100.00", "171.00", ""],
    ["Số dư cuối kỳ", "", "", "", "", "", "1,717,104.00"],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, "SaoKeBIDV");
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/**
 * Tìm dòng tiêu đề bảng sao kê VietinBank:
 * "Ngày giao dịch / Transaction date", "Nội dung giao dịch / Transaction details",
 * "Ghi Nợ / Debit", "Ghi Có / Credit", "Ngân hàng đối ứng / Corresponsive bank".
 */
function findVietinbankColumnMap(rows) {
  for (let r = 0; r < rows.length; r += 1) {
    const cells = rows[r];
    if (!cells || cells.length < 4) continue;

    let dateIdx = -1;
    let detailIdx = -1;
    let debitIdx = -1;
    let creditIdx = -1;
    let bankIdx = -1;

    for (let c = 0; c < cells.length; c += 1) {
      const norm = normalizeHeaderCell(cells[c]);
      if (!norm) continue;

      if (
        dateIdx === -1 &&
        (norm.includes("ngay giao dich") || norm.includes("transaction date"))
      ) {
        dateIdx = c;
      } else if (
        detailIdx === -1 &&
        (norm.includes("noi dung giao dich") ||
          norm.includes("transaction details"))
      ) {
        detailIdx = c;
      } else if (
        debitIdx === -1 &&
        (norm === "ghi no" ||
          norm === "debit" ||
          (norm.includes("ghi no") && !norm.includes("ghi co")))
      ) {
        debitIdx = c;
      } else if (
        creditIdx === -1 &&
        (norm === "ghi co" ||
          norm === "credit" ||
          (norm.includes("ghi co") && !norm.includes("ghi no")))
      ) {
        creditIdx = c;
      } else if (
        bankIdx === -1 &&
        (norm.includes("ngan hang doi ung") ||
          norm.includes("corresponsive bank") ||
          norm.includes("correspondent bank"))
      ) {
        bankIdx = c;
      }
    }

    if (
      dateIdx !== -1 &&
      detailIdx !== -1 &&
      debitIdx !== -1 &&
      creditIdx !== -1
    ) {
      return {
        headerRowIndex: r,
        dateIdx,
        detailIdx,
        debitIdx,
        creditIdx,
        bankIdx,
      };
    }
  }
  return null;
}

function isVietinbankEndSummaryRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return false;
  return (
    joined.includes("so du cuoi ky") ||
    joined.includes("ending balance") ||
    joined.includes("doanh so phat sinh") ||
    joined.includes("total of reported period")
  );
}

function isVietinbankSkippableRow(cells) {
  const joined = normalizeHeaderCell(cells.join(" "));
  if (!joined) return true;
  return (
    joined.includes("so du dau ky") ||
    joined.includes("beginning balance") ||
    (joined.includes("transaction date") &&
      joined.includes("transaction details")) ||
    (joined.includes("ngay giao dich") && joined.includes("noi dung giao dich"))
  );
}

/**
 * Lọc và chuyển đổi bảng 2 chiều (từ CSV hoặc sheet XLSX) theo mẫu VietinBank.
 * - Ngày giao dịch -> transaction_date
 * - Ngân hàng đối ứng -> merchant (Đối tác / Cửa hàng)
 * - Nội dung giao dịch -> description (Ghi chú)
 * - Ghi Nợ (Debit) -> kind = "expense"
 * - Ghi Có (Credit) -> kind = "income"
 */
export function parseVietinbankRows(rows) {
  const colMap = findVietinbankColumnMap(rows);

  if (!colMap) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? 'VietinBank statement headers not found ("Ngày giao dịch / Transaction date", "Nội dung giao dịch / Transaction details", "Ghi Nợ / Debit", "Ghi Có / Credit", "Ngân hàng đối ứng / Corresponsive bank"). Please verify that you uploaded a valid VietinBank statement file.'
        : 'Không tìm thấy tiêu đề bảng sao kê VietinBank ("Ngày giao dịch / Transaction date", "Nội dung giao dịch / Transaction details", "Ghi Nợ / Debit", "Ghi Có / Credit", "Ngân hàng đối ứng / Corresponsive bank"). Vui lòng kiểm tra lại đúng tệp sao kê VietinBank.'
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

    if (isVietinbankEndSummaryRow(cells)) {
      break;
    }

    if (isVietinbankSkippableRow(cells)) {
      continue;
    }

    const txDate = extractIsoDate(cells[colMap.dateIdx]);
    const debitAmount = parseBankAmount(cells[colMap.debitIdx]);
    const creditAmount = parseBankAmount(cells[colMap.creditIdx]);
    const merchant =
      colMap.bankIdx !== -1
        ? cleanDescription(cells[colMap.bankIdx]).slice(0, 150)
        : "";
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
        merchant,
        description,
      });
      incomeCount += 1;
    }

    if (debitAmount) {
      transactions.push({
        transaction_date: txDate,
        kind: "expense",
        amount: debitAmount,
        merchant,
        description,
      });
      expenseCount += 1;
    }
  }

  if (transactions.length === 0) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "No valid transaction rows found in this VietinBank statement (requires a Transaction date and either a Debit or Credit amount)."
        : "Tệp sao kê VietinBank không có dòng giao dịch hợp lệ nào (cần có Ngày giao dịch và Ghi Nợ hoặc Ghi Có)."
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

export function parseVietinbankCsv(csvText) {
  return parseVietinbankRows(parseCsvRows(csvText));
}

export function parseVietinbankWorkbookBuffer(arrayBuffer) {
  const workbook = XLSX.read(arrayBuffer, {
    type: "array",
    cellDates: true,
  });

  if (!workbook.SheetNames.length) {
    const isEn = getCurrentLang() === "en";
    throw new Error(
      isEn
        ? "This Excel file does not contain any worksheets."
        : "Tệp Excel không chứa trang tính (sheet) nào."
    );
  }

  for (let i = 0; i < workbook.SheetNames.length; i += 1) {
    const sheet = workbook.Sheets[workbook.SheetNames[i]];
    const rows = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      raw: true,
      defval: "",
    });
    if (findVietinbankColumnMap(rows)) {
      return parseVietinbankRows(rows);
    }
  }

  const isEn = getCurrentLang() === "en";
  throw new Error(
    isEn
      ? 'VietinBank statement table not found in this Excel file ("Ngày giao dịch / Transaction date", "Nội dung giao dịch / Transaction details", "Ghi Nợ / Debit", "Ghi Có / Credit", "Ngân hàng đối ứng / Corresponsive bank").'
      : 'Không tìm thấy bảng sao kê VietinBank trong tệp Excel ("Ngày giao dịch / Transaction date", "Nội dung giao dịch / Transaction details", "Ghi Nợ / Debit", "Ghi Có / Credit", "Ngân hàng đối ứng / Corresponsive bank").'
  );
}

/**
 * Đọc trực tiếp tệp .xlsx / .xls / .csv sao kê VietinBank trên trình duyệt.
 */
export async function parseVietinbankFile(file) {
  const lower = String(file?.name ?? "").toLowerCase();
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const buffer = await file.arrayBuffer();
    return parseVietinbankWorkbookBuffer(buffer);
  }
  const text = await file.text();
  return parseVietinbankCsv(text);
}

/**
 * Tạo tệp mẫu Excel (.xlsx) theo đúng cấu trúc sao kê VietinBank để người dùng tải thử.
 */
export function buildVietinbankSampleXlsxBlob() {
  const aoa = [
    ["NGÂN HÀNG TMCP CÔNG THƯƠNG VIỆT NAM", "", "", "", "", "", "", "", "", ""],
    ["SAO KÊ CHI TIẾT GIAO DỊCH / TRANSACTIONS STATEMENT", "", "", "", "", "", "", "", "", ""],
    ["", "", "", "", "", "", "", "", "", ""],
    [
      "STT",
      "Ngày giao dịch",
      "Nội dung giao dịch",
      "Ghi Nợ",
      "Ghi Có",
      "Số dư cuối",
      "Số tài khoản đối ứng",
      "Tên tài khoản đối ứng",
      "Ngân hàng đối ứng",
      "Mã giao dịch",
    ],
    [
      "No",
      "Transaction date",
      "Transaction details",
      "Debit",
      "Credit",
      "Balance",
      "Corresponsive account",
      "Corresponsive name",
      "Corresponsive bank",
      "Reference No",
    ],
    ["Số dư đầu kỳ/Beginning balance", "", "", "", "", "1.017.556", "", "", "", ""],
    [
      1,
      "02-09-2026 10:18:38",
      "Chuyen khoan hoan coc",
      "",
      "1.800.000",
      "2.817.556",
      "0851000036299",
      "NGUYEN HAI DUONG",
      "VCB_NH TMCP NGOAI THUONG VN",
      "400T26901VMX44ZJ",
    ],
    [
      2,
      "03-09-2026 07:36:02",
      "QR - Thanh toan dich vu",
      "100.000",
      "",
      "2.717.556",
      "PSP2603914900000396",
      "DANG TUYEN TUNG",
      "CONG TY CO PHAN DICH VU DI DONG TRUC TUYEN",
      "400C609037QERHF2",
    ],
    ["Số dư cuối kỳ/Ending balance", "", "", "", "", "2.717.556", "", "", "", ""],
    ["Doanh số phát sinh kỳ báo cáo/Total of reported period", "", "", "100.000", "1.800.000", "", "", "", "", ""],
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  XLSX.utils.book_append_sheet(wb, ws, "SaoKeVietinBank");
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}

/**
 * Tạo tệp CSV UTF-8 chuẩn hệ thống từ danh sách giao dịch đã lọc để gửi về backend.
 */
export function buildNormalizedImportFile(
  transactions,
  originalName = "sao-ke.csv",
  prefix = "vcb"
) {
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
  return new File([csvContent], `${prefix}-${baseName}.csv`, {
    type: "text/csv;charset=utf-8",
  });
}
