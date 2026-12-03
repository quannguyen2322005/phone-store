// Mã VietQR cho đơn chuyển khoản: điền sẵn số tiền và nội dung (mã đơn) để khách quét là chuyển đúng.
// Ảnh QR do dịch vụ công khai img.vietqr.io tạo từ thông tin tài khoản nhận tiền của cửa hàng.
export function readBankAccount(env = import.meta.env) {
  const bankId = env.VITE_BANK_ID?.trim();
  const accountNumber = env.VITE_BANK_ACCOUNT?.trim();
  const accountName = env.VITE_BANK_ACCOUNT_NAME?.trim();
  if (!bankId || !accountNumber || !accountName) return null;
  return { bankId, accountNumber, accountName };
}

export function buildVietQrUrl(account, { amount, content }) {
  if (!account) return "";
  const path = [account.bankId, account.accountNumber, "compact2"].map(encodeURIComponent).join("-");
  const query = new URLSearchParams({
    amount: String(Math.max(0, Math.round(Number(amount) || 0))),
    addInfo: content,
    accountName: account.accountName,
  });
  return `https://img.vietqr.io/image/${path}.png?${query}`;
}
