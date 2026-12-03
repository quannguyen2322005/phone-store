import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    clearMocks: true,
  },
  server: {
    host: "127.0.0.1",
    proxy: {
      // Bỏ header Origin của Vite (cổng 5173) để API coi đây là request cùng origin,
      // không cần thêm cổng dev vào CLIENT_ORIGINS.
      "/api": {
        target: "http://localhost:5000",
        configure: (proxy) => proxy.on("proxyReq", (proxyRequest) => proxyRequest.removeHeader("origin")),
      },
    },
  },
});
