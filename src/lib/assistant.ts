import { z } from "zod";
import { SESSION_COOKIE } from "@/lib/constants";

/** 商品卡片数据，只来自 Python 工具结果，不来自 LLM 文本 */
export const assistantProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: z.number().int().nonnegative(),
  imageUrl: z
    .string()
    .nullish()
    .transform((value) => value ?? null),
  stock: z.number().int().nonnegative(),
});

/** Agent 服务响应，入口处再校验一次，避免把异常结构透传给前端 */
export const agentResponseSchema = z.object({
  reply: z.string().max(4000, "回复过长"),
  products: z.array(assistantProductSchema).max(12),
  toolCalls: z.array(z.string()).max(8).optional().default([]),
  cartChanged: z.boolean().optional().default(false),
});

export type AssistantProduct = z.infer<typeof assistantProductSchema>;
export type AgentResponse = z.infer<typeof agentResponseSchema>;

/** Agent 服务未配置（缺少地址或共享密钥） */
export class AgentConfigError extends Error {
  override name = "AgentConfigError";
}

/** Agent 服务不可达、返回 5xx 或响应结构不合法 */
export class AgentUnavailableError extends Error {
  override name = "AgentUnavailableError";
}

/** Agent 调用超时 */
export class AgentTimeoutError extends Error {
  override name = "AgentTimeoutError";
}

/** 透传的会话 Cookie 已失效 */
export class AgentSessionError extends Error {
  override name = "AgentSessionError";
}

export type AgentMessage = {
  role: "user" | "assistant";
  content: string;
};

export type CallAgentOptions = {
  messages: AgentMessage[];
  sessionCookie: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

const DEFAULT_TIMEOUT_MS = 60_000;

function resolveTimeoutMs(explicit?: number): number {
  if (explicit !== undefined && Number.isFinite(explicit) && explicit > 0) {
    return explicit;
  }

  const parsed = Number.parseInt(process.env.AGENT_TIMEOUT_MS ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_TIMEOUT_MS;
}

function isTimeoutError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  );
}

/**
 * 调用 Python Agent 服务。
 *
 * 只透传 session Cookie，不转发浏览器其它 Cookie；
 * 上游错误不会带出内部细节，由入口映射为统一错误码。
 */
export async function callAgentService({
  messages,
  sessionCookie,
  fetchImpl = fetch,
  timeoutMs,
}: CallAgentOptions): Promise<AgentResponse> {
  const secret = process.env.AGENT_INTERNAL_SECRET?.trim();
  if (!secret) {
    throw new AgentConfigError("AGENT_INTERNAL_SECRET is not configured");
  }

  const baseUrl = (process.env.AGENT_SERVICE_URL?.trim() || "http://127.0.0.1:8000")
    .replace(/\/+$/, "");

  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Internal-Token": secret,
        Cookie: `${SESSION_COOKIE}=${sessionCookie}`,
      },
      body: JSON.stringify({ messages }),
      signal: AbortSignal.timeout(resolveTimeoutMs(timeoutMs)),
      cache: "no-store",
    });
  } catch (error) {
    if (isTimeoutError(error)) {
      throw new AgentTimeoutError("agent request timed out");
    }
    throw new AgentUnavailableError("agent service is unreachable");
  }

  if (response.status === 401) {
    throw new AgentSessionError("session expired");
  }
  if (response.status === 503) {
    throw new AgentConfigError("agent service is not configured");
  }
  if (response.status === 504) {
    throw new AgentTimeoutError("agent request timed out");
  }
  if (!response.ok) {
    throw new AgentUnavailableError(`agent service returned ${response.status}`);
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new AgentUnavailableError("agent response is not valid JSON");
  }

  const parsed = agentResponseSchema.safeParse(body);
  if (!parsed.success) {
    throw new AgentUnavailableError("agent response has an unexpected shape");
  }

  return parsed.data;
}
