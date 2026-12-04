import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/constants";
import { verifySession } from "@/lib/session";

/** 构造登录跳转地址，保留原路径与查询参数 */
export function buildLoginRedirect(requestUrl: string): string {
  const url = new URL(requestUrl);
  return `/login?next=${encodeURIComponent(url.pathname + url.search)}`;
}

/**
 * Next 16 的请求守卫（替代 middleware）：
 * 未登录访问受保护页面跳登录页，访问接口返回 401。
 * 管理员角色不在代理层判断，由 admin layout 与后台 API 的数据库校验完成，
 * 避免 JWT 中的角色过期导致权限变更不生效。
 */
export default async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySession(token) : null;

  if (session) {
    return NextResponse.next();
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "未登录" }, { status: 401 });
  }

  return NextResponse.redirect(
    new URL(buildLoginRedirect(request.url), request.url),
  );
}

export const config = {
  matcher: [
    "/cart",
    "/cart/:path*",
    "/api/cart",
    "/api/cart/:path*",
    "/orders",
    "/orders/:path*",
    "/api/orders",
    "/api/orders/:path*",
    "/admin",
    "/admin/:path*",
    "/api/admin",
    "/api/admin/:path*",
    "/api/assistant",
  ],
};
