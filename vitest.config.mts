import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    // Node 26 下 Vitest 5 的默认 worker 池存在冷启动问题，固定使用线程池
    pool: "forks",
  },
});
