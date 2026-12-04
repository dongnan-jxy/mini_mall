import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { POST } from "@/app/api/auth/register/route";
import { resetRateLimits } from "@/lib/rate-limit";

/** 构造 JSON 请求的测试工具 */
function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/register", () => {
  beforeEach(() => {
    resetRateLimits();
  });

  it("参数不合法返回 400", async () => {
    const response = await POST(
      jsonRequest({ name: "", email: "bad", password: "1" }),
    );
    assert.equal(response.status, 400);
  });

  it("邮箱已注册返回 409", async () => {
    const response = await POST(
      jsonRequest({
        name: "管理员",
        email: "admin@minimall.local",
        password: "Admin123456",
      }),
    );
    assert.equal(response.status, 409);
    assert.deepEqual(await response.json(), { error: "该邮箱已注册" });
  });

  it("同一 IP 连续尝试超过上限返回 429", async () => {
    const body = {
      name: "管理员",
      email: "admin@minimall.local",
      password: "Admin123456",
    };

    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await POST(jsonRequest(body));
      assert.equal(response.status, 409);
    }

    const blocked = await POST(jsonRequest(body));
    assert.equal(blocked.status, 429);
    assert.match(
      ((await blocked.json()) as { error: string }).error,
      /尝试次数过多/,
    );
  });
});
