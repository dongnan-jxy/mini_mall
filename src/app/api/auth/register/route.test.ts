import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { POST } from "@/app/api/auth/register/route";

/** 构造 JSON 请求的测试工具 */
function jsonRequest(body: unknown) {
  return new Request("http://localhost/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/auth/register", () => {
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
});
