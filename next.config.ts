import type { NextConfig } from "next";

// 基础安全响应头：防 MIME 嗅探、点击劫持、Referrer 泄露与危险浏览器能力
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  });
}

const nextConfig: NextConfig = {
  // 认证与搜索参数使页面本质上动态，关闭 Cache Components 以简化 Suspense 边界
  // Prisma 引擎为原生模块，交给 Node 直接加载，避免 Turbopack 打包
  serverExternalPackages: ["@prisma/client", "prisma"],
  poweredByHeader: false,
  experimental: {
    // proxy 会缓冲匹配路由的请求体；与 /api/assistant 的 64 KB 上限保持一致
    proxyClientMaxBodySize: "64kb",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
