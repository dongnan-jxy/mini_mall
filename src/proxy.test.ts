import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { NextRequest } from "next/server";
import proxy, { buildLoginRedirect } from "@/proxy";
import { signSession } from "@/lib/session";

before(() => {
  process.env.AUTH_SECRET = "test-secret-at-least-32-characters-long";
});

describe("buildLoginRedirect", () => {
  it("保留原路径与查询参数", () => {
    assert.equal(
      buildLoginRedirect("http://localhost/cart?from=home"),
      "/login?next=%2Fcart%3Ffrom%3Dhome",
    );
  });

  it("无查询参数时只保留路径", () => {
    assert.equal(buildLoginRedirect("http://localhost/cart"), "/login?next=%2Fcart");
  });
});

describe("proxy 守卫", () => {
  it("未登录访问购物车 API 返回 401", async () => {
    const response = await proxy(new NextRequest("http://localhost/api/cart"));
    assert.equal(response.status, 401);
  });

  it("未登录访问导购 API 返回 401", async () => {
    const response = await proxy(
      new NextRequest("http://localhost/api/assistant", { method: "POST" }),
    );
    assert.equal(response.status, 401);
  });

  it("未登录访问购物车页面重定向到登录页", async () => {
    const response = await proxy(new NextRequest("http://localhost/cart"));
    assert.equal(response.status, 307);
    assert.equal(
      response.headers.get("location"),
      "http://localhost/login?next=%2Fcart",
    );
  });

  it("已登录请求放行", async () => {
    const token = await signSession({ sub: "u1", role: "USER" });
    const request = new NextRequest("http://localhost/api/cart", {
      headers: { cookie: `minimall_session=${token}` },
    });

    const response = await proxy(request);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-middleware-next"), "1");
  });
});
