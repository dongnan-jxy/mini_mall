import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST } from "@/app/api/auth/login/route";

/** 构造 JSON 请求的测试工具 */
function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/login", () => {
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
});
