import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { POST } from "@/app/api/auth/login/route";
import {
  LOGIN_ACCOUNT_RATE_LIMIT,
  LOGIN_IP_RATE_LIMIT,
  resetRateLimits,
} from "@/lib/rate-limit";

/** 构造 JSON 请求的测试工具 */
function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** 构造带指定转发 IP 的请求，用于验证 IP 伪造场景 */
function jsonRequestFromIp(body: unknown, ip: string) {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
    },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/login", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("参数不合法返回 400", async () => {
    const response = await POST(jsonRequest({ email: "bad" }));
    assert.equal(response.status, 400);
  });

  it("密码错误返回 401", async () => {
    const response = await POST(
      jsonRequest({ email: "admin@minimall.local", password: "wrong-password" }),
    );
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: "邮箱或密码错误" });
  });

  it("同一来源连续尝试超过 IP 维度上限返回 429", async () => {
    for (let attempt = 0; attempt < LOGIN_IP_RATE_LIMIT.limit; attempt += 1) {
      const response = await POST(
        jsonRequest({
          email: `nobody${attempt}@example.com`,
          password: "wrong-password",
        }),
      );
      assert.equal(response.status, 401);
    }

    const blocked = await POST(
      jsonRequest({ email: "nobody-final@example.com", password: "wrong-password" }),
    );
    assert.equal(blocked.status, 429);
    assert.match(
      ((await blocked.json()) as { error: string }).error,
      /尝试次数过多/,
    );
    assert.ok(blocked.headers.get("Retry-After"));
  });

  it("轮换伪造的 X-Forwarded-For 无法绕过同一账号限流", async () => {
    const body = {
      email: "victim@example.com",
      password: "wrong-password",
    };

    for (
      let attempt = 0;
      attempt < LOGIN_ACCOUNT_RATE_LIMIT.limit;
      attempt += 1
    ) {
      const response = await POST(
        jsonRequestFromIp(body, `203.0.113.${attempt}`),
      );
      assert.equal(response.status, 401);
    }

    const blocked = await POST(
      jsonRequestFromIp(body, "203.0.113.200"),
    );
    assert.equal(blocked.status, 429);
  });
});
