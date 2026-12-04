import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import {
  hashPassword,
  signSession,
  verifyPassword,
  verifySession,
} from "@/lib/session";

before(() => {
  process.env.AUTH_SECRET = "test-secret-at-least-32-characters-long";
});

describe("密码哈希", () => {
  it("正确密码验证通过", async () => {
    const hash = await hashPassword("Secret123");
    assert.equal(await verifyPassword("Secret123", hash), true);
  });

  it("错误密码验证失败", async () => {
    const hash = await hashPassword("Secret123");
    assert.equal(await verifyPassword("Wrong123", hash), false);
  });
});

describe("会话 JWT", () => {
  it("签发后可验证并还原载荷", async () => {
    const token = await signSession({ sub: "u1", role: "USER", name: "小明" });
    const payload = await verifySession(token);

    assert.equal(payload?.sub, "u1");
    assert.equal(payload?.role, "USER");
    assert.equal(payload?.name, "小明");
  });

  it("篡改后的 token 无效", async () => {
    const token = await signSession({ sub: "u1", role: "USER", name: "小明" });
    const tampered = `${token.slice(0, -2)}xx`;
    assert.equal(await verifySession(tampered), null);
  });

  it("过期 token 无效", async () => {
    const token = await signSession(
      { sub: "u1", role: "USER", name: "小明" },
      "-1s",
    );
    assert.equal(await verifySession(token), null);
  });
});
