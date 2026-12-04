import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  type Role,
} from "@/lib/constants";
import { prisma } from "@/lib/db";
import { verifySession } from "@/lib/session";

/** 暴露给页面与接口的当前用户信息（不含密码哈希） */
export type PublicUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  memberLevel: number;
  totalSpent: number;
};

/** 读取当前登录用户；未登录或会话失效返回 null */
export async function getCurrentUser(): Promise<PublicUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }

  const session = await verifySession(token);
  if (!session) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: session.sub },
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

/** 写入登录会话 Cookie */
export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
    secure: process.env.NODE_ENV === "production",
  });
}

/** 清除登录会话 Cookie */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    secure: process.env.NODE_ENV === "production",
  });
}
