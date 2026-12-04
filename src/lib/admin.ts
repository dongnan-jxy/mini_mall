import { NextResponse } from "next/server";
import { requireAdmin, type PublicUser } from "@/lib/auth";

/**
 * 后台 API 统一鉴权：
 * 成功返回当前管理员；失败直接返回 401（未登录）或 403（非管理员）响应。
 */
export async function getAdminOrResponse(): Promise<
  | { user: PublicUser; response: null }
  | { user: null; response: NextResponse }
> {
  const auth = await requireAdmin();
  if (auth.ok) {
    return { user: auth.user, response: null };
  }

  return {
    user: null,
    response: NextResponse.json(
      { error: auth.reason === "UNAUTHORIZED" ? "未登录" : "无权限" },
      { status: auth.reason === "UNAUTHORIZED" ? 401 : 403 },
    ),
  };
}
