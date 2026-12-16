export function getAdminErrorMessage(error, isEn = false) {
  if (!error) {
    return isEn ? "Something went wrong." : "Có lỗi xảy ra.";
  }
  if (error.status === 403) {
    return isEn
      ? "You do not have administrator permission for this action."
      : "Bạn không có quyền quản trị để thực hiện thao tác này.";
  }
  if (error.status === 404) {
    return (
      error.message ||
      (isEn ? "Requested resource was not found." : "Không tìm thấy dữ liệu yêu cầu.")
    );
  }
  if (error.status === 409) {
    return (
      error.message ||
      (isEn
        ? "Action conflicts with system safety rules."
        : "Thao tác xung đột với quy tắc an toàn của hệ thống.")
    );
  }
  if (error.status === 422) {
    if (error.details && typeof error.details === "object") {
      const firstField = Object.entries(error.details)[0];
      if (firstField) {
        return `${firstField[0]}: ${firstField[1]}`;
      }
    }
    return (
      error.message ||
      (isEn ? "Invalid input data." : "Dữ liệu đầu vào không hợp lệ.")
    );
  }
  return error.message || (isEn ? "Something went wrong." : "Có lỗi xảy ra.");
}
