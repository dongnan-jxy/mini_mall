import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import type { Role } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { isUniqueConstraintError } from "@/lib/prisma-errors";
import { hashPassword, signSession } from "@/lib/session";
import { registerSchema } from "@/lib/validators";

/** 用户注册：创建账号并自动登录 */
export async function POST(request: Request) {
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

  const token = await signSession({
    sub: user.id,
    role: user.role as Role,
    name: user.name,
  });
  await setSessionCookie(token);

  return NextResponse.json({ user }, { status: 201 });
}
