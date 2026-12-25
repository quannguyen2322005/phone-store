import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ChatWidget from "../customer/components/ChatWidget.jsx";
import { api } from "../services/api.js";

vi.mock("../services/api.js", () => ({
  api: {
    sendChatMessage: vi.fn(),
    assetUrl: (path) => path,
  },
}));

function renderWidget() {
  return render(
    <MemoryRouter>
      <ChatWidget />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ChatWidget", () => {
  it("mở khung chat, gửi câu hỏi nhanh và hiện câu trả lời kèm sản phẩm gợi ý", async () => {
    api.sendChatMessage.mockResolvedValue({
      reply: "Mình tìm được một số điện thoại phù hợp với bạn:",
      products: [{ id: "p1", name: "iPhone kiểm thử", price: 9990000, image: "" }],
      links: [],
    });
    renderWidget();

    fireEvent.click(screen.getByRole("button", { name: "Mở chat hỗ trợ" }));
    expect(screen.getByRole("dialog", { name: "Chat hỗ trợ QN-Mobiles" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Tư vấn chọn máy" }));
    await waitFor(() => expect(api.sendChatMessage).toHaveBeenCalledWith("Tư vấn chọn máy", []));
    expect(await screen.findByText("iPhone kiểm thử")).toBeTruthy();
    expect(screen.getByRole("link", { name: /iPhone kiểm thử/ }).getAttribute("href")).toBe("/product/p1");
  });

  it("gửi tin nhắn tự nhập và hiện thông báo khi máy chủ lỗi", async () => {
    api.sendChatMessage.mockRejectedValue(new Error("Lỗi mạng"));
    renderWidget();

    fireEvent.click(screen.getByRole("button", { name: "Mở chat hỗ trợ" }));
    fireEvent.change(screen.getByLabelText("Nhập câu hỏi"), { target: { value: "giao hàng thế nào" } });
    fireEvent.click(screen.getByRole("button", { name: "Gửi" }));

    expect(await screen.findByText("Không gửi được tin nhắn. Vui lòng thử lại sau.")).toBeTruthy();
    expect(api.sendChatMessage).toHaveBeenCalledWith("giao hàng thế nào", []);
  });
});
