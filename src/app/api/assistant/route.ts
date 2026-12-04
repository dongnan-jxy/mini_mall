import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  AgentConfigError,
  AgentSessionError,
  AgentTimeoutError,
  callAgentService,
} from "@/lib/assistant";
import { SESSION_COOKIE } from "@/lib/constants";
import { ASSISTANT_RATE_LIMIT, checkRateLimit } from "@/lib/rate-limit";
import { assistantChatSchema } from "@/lib/validators";

/** 请求体上限，防止超长对话占用内存；语义上限仍由 zod 校验 */
const MAX_BODY_BYTES = 64 * 1024;

function errorResponse(message: string, status: number, headers?: HeadersInit) {
  return NextResponse.json({ error: message }, { status, headers });
}

/** AI 导购：登录校验 -> 按用户限流 -> 体积/结构校验 -> 调用 Python Agent */
export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return errorResponse("未登录", 401);
  }

  const limit = checkRateLimit(`assistant:user:${user.id}`, ASSISTANT_RATE_LIMIT);
  if (!limit.allowed) {
    return errorResponse("发送太频繁，请稍后再试", 429, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return errorResponse("请求体过大", 413);
  }

  const raw = await request.text().catch(() => null);
  if (raw === null) {
    return errorResponse("参数不正确", 400);
  }
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return errorResponse("请求体过大", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return errorResponse("参数不正确", 400);
  }

  const parsed = assistantChatSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(
      parsed.error.issues[0]?.message ?? "参数不正确",
      400,
    );
  }

  // 代理层只检查 JWT 是否存在，这里读取原始 session 供 Python 复用业务接口
  const sessionCookie = request.cookies.get(SESSION_COOKIE)?.value;
  if (!sessionCookie) {
    return errorResponse("未登录", 401);
  }

  try {
    const result = await callAgentService({
      messages: parsed.data.messages,
      sessionCookie,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AgentSessionError) {
      return errorResponse("未登录", 401);
    }
    if (error instanceof AgentTimeoutError) {
      return errorResponse("导购助手响应超时", 504);
    }
    if (error instanceof AgentConfigError) {
      return errorResponse("导购助手未配置", 503);
    }
    return errorResponse("导购助手暂时不可用", 502);
  }
}
