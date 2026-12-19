import { api } from "@/shared/api/client";

export function getLoanSummary() {
  return api.get("/loans/summary");
}

export function listLoans({ direction, status, offset = 0, limit = 100 } = {}) {
  return api.get("/loans", {
    params: {
      direction: direction || undefined,
      status: status || undefined,
      offset,
      limit,
    },
  });
}

export function getLoanDetail(loanId) {
  return api.get(`/loans/${loanId}`);
}

export function createLoan(data) {
  return api.post("/loans", data);
}

export function updateLoan(loanId, data) {
  return api.patch(`/loans/${loanId}`, data);
}

export function deleteLoan(loanId) {
  return api.del(`/loans/${loanId}`);
}

export function getLoanSchedule(loanId) {
  return api.get(`/loans/${loanId}/schedule`);
}

export function recordLoanPayment(loanId, data) {
  return api.post(`/loans/${loanId}/payments`, data);
}

export function markLoanDefaulted(loanId) {
  return api.post(`/loans/${loanId}/mark-defaulted`);
}

export function listCreditCardStatements({ accountId, isPaid } = {}) {
  return api.get("/loans/credit-card-statements", {
    params: {
      account_id: accountId || undefined,
      is_paid: isPaid !== undefined ? isPaid : undefined,
    },
  });
}

export function createCreditCardStatement(data) {
  return api.post("/loans/credit-card-statements", data);
}

export function payCreditCardStatement(statementId, data = {}) {
  return api.post(`/loans/credit-card-statements/${statementId}/pay`, data);
}
