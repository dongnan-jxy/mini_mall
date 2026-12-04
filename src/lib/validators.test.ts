import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addCartItemSchema,
  registerSchema,
  updateCartItemSchema,
} from "@/lib/validators";

describe("registerSchema", () => {
  it("接受合法注册数据", () => {
    const result = registerSchema.safeParse({
      name: "小明",
      email: "a@example.com",
      password: "12345678",
    });
    assert.equal(result.success, true);
  });

  it("拒绝非法邮箱", () => {
    const result = registerSchema.safeParse({
      name: "小明",
      email: "bad",
      password: "12345678",
    });
    assert.equal(result.success, false);
  });

  it("拒绝过短密码", () => {
    const result = registerSchema.safeParse({
      name: "小明",
      email: "a@example.com",
      password: "123",
    });
    assert.equal(result.success, false);
  });

  it("接受 6 位密码", () => {
    const result = registerSchema.safeParse({
      name: "小明",
      email: "a@example.com",
      password: "123456",
    });
    assert.equal(result.success, true);
  });

  it("拒绝 5 位密码", () => {
    const result = registerSchema.safeParse({
      name: "小明",
      email: "a@example.com",
      password: "12345",
    });
    assert.equal(result.success, false);
  });

  it("拒绝空白姓名", () => {
    const result = registerSchema.safeParse({
      name: "  ",
      email: "a@example.com",
      password: "12345678",
    });
    assert.equal(result.success, false);
  });
});

describe("addCartItemSchema", () => {
  it("拒绝数量为 0", () => {
    const result = addCartItemSchema.safeParse({ productId: "p1", quantity: 0 });
    assert.equal(result.success, false);
  });

  it("接受数量 1", () => {
    const result = addCartItemSchema.safeParse({ productId: "p1", quantity: 1 });
    assert.equal(result.success, true);
  });
});

describe("updateCartItemSchema", () => {
  it("接受数量 0（表示删除）", () => {
    const result = updateCartItemSchema.safeParse({ quantity: 0 });
    assert.equal(result.success, true);
  });

  it("拒绝数量 100", () => {
    const result = updateCartItemSchema.safeParse({ quantity: 100 });
    assert.equal(result.success, false);
  });
});
