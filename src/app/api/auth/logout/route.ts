import { NextResponse } from "next/server";
import { clearSession } from "@/lib/auth";

/** 退出登录：清除会话 Cookie */
export async function POST() {
  await clearSession();
  return NextResponse.json({ ok: true });
}
