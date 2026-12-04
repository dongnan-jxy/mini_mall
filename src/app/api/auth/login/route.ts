import { NextResponse } from "next/server";
import { setSession, verifyPassword } from "@/lib/auth";
import type { Role } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validators";

/** 用户登录：校验密码并签发会话 Cookie */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "参数不正确" },
      { status: 400 },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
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
