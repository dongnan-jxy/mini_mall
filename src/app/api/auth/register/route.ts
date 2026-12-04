import { NextResponse } from "next/server";
import { hashPassword, setSession } from "@/lib/auth";
import type { Role } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import {
  REGISTER_RATE_LIMIT,
  checkRateLimit,
  getClientIp,
} from "@/lib/rate-limit";
import { registerSchema } from "@/lib/validators";

/** 用户注册：创建账号并自动登录 */
export async function POST(request: Request) {
  const rateLimit = checkRateLimit(
    `register:ip:${getClientIp(request)}`,
    REGISTER_RATE_LIMIT,
  );
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "尝试次数过多，请稍后再试" },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
  }

  const user = await prisma.user
    .create({
      data: {
        email,
        name: parsed.data.name,
        passwordHash: await hashPassword(parsed.data.password),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        memberLevel: true,
        totalSpent: true,
      },
    })
    .catch((error: unknown) => {
      if (isUniqueConstraintError(error)) {
        return null;
      }
      throw error;
    });

  if (!user) {
    return NextResponse.json({ error: "该邮箱已注册" }, { status: 409 });
  }

  await setSession(user.id, user.role as Role);

  return NextResponse.json({ user }, { status: 201 });
}
