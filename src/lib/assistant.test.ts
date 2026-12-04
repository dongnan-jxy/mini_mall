import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import {
  AgentConfigError,
  AgentSessionError,
  AgentTimeoutError,
  AgentUnavailableError,
  callAgentService,
} from "@/lib/assistant";

const ENV_KEYS = [
  "AGENT_INTERNAL_SECRET",
  "AGENT_SERVICE_URL",
  "AGENT_TIMEOUT_MS",
] as const;

let savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string>> = {};

beforeEach(() => {
  savedEnv = {};
  for (const key of ENV_KEYS) {
    const value = process.env[key];
    if (value !== undefined) {
      savedEnv[key] = value;
    }
  }

  process.env.AGENT_INTERNAL_SECRET = "test-secret";
  process.env.AGENT_SERVICE_URL = "http://agent.test";
  delete process.env.AGENT_TIMEOUT_MS;
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    const value = savedEnv[key];
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

type FetchCall = { url: string; init?: RequestInit };

const VALID_BODY = {
  reply: "为你推荐这款",
  products: [
    {
      id: "p1",
      name: "耳机",
      price: 29900,
      imageUrl: "/images/a.svg",
      stock: 5,
    },
  ],
  toolCalls: ["search_products"],
  cartChanged: true,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function captureFetch(response: Response | (() => Response)) {
  const calls: FetchCall[] = [];
  const fetchImpl: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), init });
    return typeof response === "function" ? response() : response;
  };
  return { calls, fetchImpl };
}

function call(fetchImpl: typeof fetch) {
  return callAgentService({
    messages: [{ role: "user", content: "推荐耳机" }],
    sessionCookie: "signed-token",
    fetchImpl,
  });
}

describe("callAgentService", () => {
  it("调用 /chat，并只透传 session cookie", async () => {
    const { calls, fetchImpl } = captureFetch(jsonResponse(VALID_BODY));

    const result = await call(fetchImpl);

    assert.deepEqual(result, VALID_BODY);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "http://agent.test/chat");

    const headers = calls[0].init?.headers as Record<string, string>;
    assert.equal(headers.Cookie, "minimall_session=signed-token");
    assert.equal(headers["X-Internal-Token"], "test-secret");
    assert.deepEqual(JSON.parse(String(calls[0].init?.body)), {
      messages: [{ role: "user", content: "推荐耳机" }],
    });
  });

  it("兼容 base URL 末尾斜杠", async () => {
    process.env.AGENT_SERVICE_URL = "http://agent.test/";
    const { calls, fetchImpl } = captureFetch(jsonResponse(VALID_BODY));

    await call(fetchImpl);

    assert.equal(calls[0].url, "http://agent.test/chat");
  });

  it("为缺失的可选字段补默认值", async () => {
    const { fetchImpl } = captureFetch(
      jsonResponse({ reply: "好的", products: [] }),
    );

    const result = await call(fetchImpl);

    assert.deepEqual(result.toolCalls, []);
    assert.equal(result.cartChanged, false);
  });

  it("接受 imageUrl 为 null", async () => {
    const { fetchImpl } = captureFetch(
      jsonResponse({
        reply: "好的",
        products: [
          { id: "p1", name: "耳机", price: 100, imageUrl: null, stock: 1 },
        ],
      }),
    );

    const result = await call(fetchImpl);

    assert.equal(result.products[0]?.imageUrl, null);
  });

  it("缺少共享密钥时抛 AgentConfigError，且不发请求", async () => {
    delete process.env.AGENT_INTERNAL_SECRET;
    const { calls, fetchImpl } = captureFetch(jsonResponse(VALID_BODY));

    await assert.rejects(call(fetchImpl), (error) => error instanceof AgentConfigError);
    assert.equal(calls.length, 0);
  });

  it("上游 401 抛 AgentSessionError", async () => {
    const { fetchImpl } = captureFetch(jsonResponse({ error: "未登录" }, 401));

    await assert.rejects(call(fetchImpl), (error) => error instanceof AgentSessionError);
  });

  it("上游 503 抛 AgentConfigError", async () => {
    const { fetchImpl } = captureFetch(jsonResponse({ error: "未配置" }, 503));

    await assert.rejects(call(fetchImpl), (error) => error instanceof AgentConfigError);
  });

  it("上游 504 抛 AgentTimeoutError", async () => {
    const { fetchImpl } = captureFetch(jsonResponse({ error: "超时" }, 504));

    await assert.rejects(call(fetchImpl), (error) => error instanceof AgentTimeoutError);
  });

  it("上游 500 抛 AgentUnavailableError", async () => {
    const { fetchImpl } = captureFetch(jsonResponse({ error: "boom" }, 500));

    await assert.rejects(
      call(fetchImpl),
      (error) => error instanceof AgentUnavailableError,
    );
  });

  it("响应不是 JSON 时抛 AgentUnavailableError", async () => {
    const { fetchImpl } = captureFetch(new Response("not-json"));

    await assert.rejects(
      call(fetchImpl),
      (error) => error instanceof AgentUnavailableError,
    );
  });

  it("响应结构不合法时抛 AgentUnavailableError", async () => {
    const { fetchImpl } = captureFetch(
      jsonResponse({
        reply: "好的",
        products: [{ id: "p1", name: "耳机", price: "100", stock: 1 }],
      }),
    );

    await assert.rejects(
      call(fetchImpl),
      (error) => error instanceof AgentUnavailableError,
    );
  });

  it("fetch 超时抛 AgentTimeoutError", async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new DOMException("timed out", "TimeoutError");
    };

    await assert.rejects(call(fetchImpl), (error) => error instanceof AgentTimeoutError);
  });

  it("网络异常抛 AgentUnavailableError", async () => {
    const fetchImpl: typeof fetch = async () => {
      throw new TypeError("fetch failed");
    };

    await assert.rejects(
      call(fetchImpl),
      (error) => error instanceof AgentUnavailableError,
    );
  });
});
