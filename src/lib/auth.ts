import { cookies } from "next/headers";
import {
  ROLE,
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  type Role,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { signSession, verifySession } from "@/lib/session";

// 密码哈希与校验由 session 模块实现，这里统一重导出
export { hashPassword, verifyPassword } from "@/lib/session";

/** 暴露给页面与接口的当前用户信息（不含密码哈希） */
export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  memberLevel: number;
  totalSpent: number;
};

/** Cookie 中解析出的会话信息 */
export type SessionInfo = {
  userId: string;
  role: Role;
};

/** 写入登录会话 Cookie */
export async function setSession(userId: string, role: Role): Promise<void> {
  const token = await signSession({ sub: userId, role });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

/** 从 Cookie 读取并验证当前会话 */
export async function getSession(): Promise<SessionInfo | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const session = await verifySession(token);
  if (!session) {
    return null;
  }

  return { userId: session.sub, role: session.role };
}

/** 获取当前登录用户的完整信息；未登录或会话失效返回 null */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      memberLevel: true,
      totalSpent: true,
    },
  });

  if (!user) {
    return null;
  }

  return { ...user, role: user.role as Role };
}

/** 管理员鉴权结果 */
export type AdminAuthResult =
  | { ok: true; user: PublicUser }
  | { ok: false; reason: "UNAUTHORIZED" | "FORBIDDEN" };

/** 后台页面与接口的管理员二次校验（以数据库角色为准） */
export async function requireAdmin(): Promise<AdminAuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, reason: "UNAUTHORIZED" };
  }
  if (user.role !== ROLE.ADMIN) {
    return { ok: false, reason: "FORBIDDEN" };
  }
  return { ok: true, user };
}

/** 清除登录会话 Cookie */
export async function clearSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}
