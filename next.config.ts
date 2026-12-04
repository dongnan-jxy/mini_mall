import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 认证与搜索参数使页面本质上动态，关闭 Cache Components 以简化 Suspense 边界
  // Prisma 引擎为原生模块，交给 Node 直接加载，避免 Turbopack 打包
  serverExternalPackages: ["@prisma/client", "prisma"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
