import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addCartItemSchema,
  adminProductSchema,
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

describe("adminProductSchema.imageUrl", () => {
  const base = {
    name: "测试商品",
    description: "测试描述",
    price: 100,
    stock: 1,
    categoryId: "cat_test",
  };

  function parseImageUrl(imageUrl: string) {
    return adminProductSchema.safeParse({ ...base, imageUrl });
  }

  it("接受站内绝对路径", () => {
    assert.equal(parseImageUrl("/images/products/a.svg").success, true);
  });

  it("接受 http(s) 外链", () => {
    assert.equal(parseImageUrl("https://cdn.example.com/a.png").success, true);
    assert.equal(parseImageUrl("http://cdn.example.com/a.png").success, true);
  });

  it("接受空字符串", () => {
    assert.equal(parseImageUrl("").success, true);
  });

  it("拒绝协议相对地址", () => {
    assert.equal(parseImageUrl("//evil.example.com/a.png").success, false);
  });

  it("拒绝反斜杠变体", () => {
    assert.equal(parseImageUrl("/\\evil.example.com/a.png").success, false);
  });

  it("拒绝 javascript 等其它协议", () => {
    assert.equal(parseImageUrl("javascript:alert(1)").success, false);
  });

  it("拒绝夹带控制字符的伪站内路径", () => {
    assert.equal(parseImageUrl("/\t/evil.example.com/a.png").success, false);
    assert.equal(parseImageUrl("/\n/evil.example.com/a.png").success, false);
    assert.equal(parseImageUrl("/\u0000/evil.example.com/a.png").success, false);
  });
});
