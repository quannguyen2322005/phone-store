import { describe, expect, it } from "vitest";
import { buildVietQrUrl, readBankAccount } from "../utils/vietqr.js";

describe("VietQR", () => {
  it("thiếu thông tin tài khoản thì không tạo mã", () => {
    expect(readBankAccount({ VITE_BANK_ID: "vietcombank", VITE_BANK_ACCOUNT: "" })).toBeNull();
    expect(buildVietQrUrl(null, { amount: 1, content: "A" })).toBe("");
  });

  it("điền đúng số tiền, mã đơn và tên tài khoản", () => {
    const account = readBankAccount({
      VITE_BANK_ID: " vietcombank ",
      VITE_BANK_ACCOUNT: "0123456789",
      VITE_BANK_ACCOUNT_NAME: "NGUYEN VAN A",
    });
    const url = new URL(buildVietQrUrl(account, { amount: 34990000.4, content: "K7PX2MQA" }));
    expect(url.origin + url.pathname).toBe("https://img.vietqr.io/image/vietcombank-0123456789-compact2.png");
    expect(url.searchParams.get("amount")).toBe("34990000");
    expect(url.searchParams.get("addInfo")).toBe("K7PX2MQA");
    expect(url.searchParams.get("accountName")).toBe("NGUYEN VAN A");
  });
});
