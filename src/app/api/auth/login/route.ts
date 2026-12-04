import { NextResponse } from "next/server";
import { setSession, verifyPassword } from "@/lib/auth";
import type { Role } from "@/lib/constants";
import { prisma } from "@/lib/db";
import {
  LOGIN_ACCOUNT_RATE_LIMIT,
  LOGIN_IP_RATE_LIMIT,
  checkRateLimit,
  getClientIp,
} from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validators";

/** 统一构造限流响应 */
function tooManyAttempts(retryAfterSeconds: number) {
  return NextResponse.json(
    { error: "尝试次数过多，请稍后再试" },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}

/** 用户登录：校验密码并签发会话 Cookie */
export async function POST(request: Request) {
  // IP 维度限流：转发头可被伪造，仅作为第一道防线
  const ipLimit = checkRateLimit(
    `login:ip:${getClientIp(request)}`,
    LOGIN_IP_RATE_LIMIT,
  );
  if (!ipLimit.allowed) {
    return tooManyAttempts(ipLimit.retryAfterSeconds);
  }

  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();

  // 账号维度限流：即使攻击者轮换 IP，也无法持续爆破同一账号
  const accountLimit = checkRateLimit(
    `login:account:${email}`,
    LOGIN_ACCOUNT_RATE_LIMIT,
  );
  if (!accountLimit.allowed) {
    return tooManyAttempts(accountLimit.retryAfterSeconds);
  }

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return NextResponse.json({ error: "邮箱或密码错误" }, { status: 401 });
  }

  await setSession(user.id, user.role as Role);

  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      memberLevel: user.memberLevel,
      totalSpent: user.totalSpent,
    },
  });
}
