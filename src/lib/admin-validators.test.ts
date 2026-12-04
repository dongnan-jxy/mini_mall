import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adminCategorySchema, adminProductSchema } from "@/lib/validators";

describe("adminProductSchema", () => {
  it("接受合法商品", () => {
    const result = adminProductSchema.safeParse({
      name: "测试商品",
      description: "测试描述",
      price: 9900,
      stock: 10,
      categoryId: "cat_food",
    });
    assert.equal(result.success, true);
  });

  it("拒绝负数价格", () => {
    const result = adminProductSchema.safeParse({
      name: "测试商品",
      description: "测试描述",
      price: -1,
      stock: 10,
      categoryId: "cat_food",
    });
    assert.equal(result.success, false);
  });

  it("拒绝小数价格", () => {
    const result = adminProductSchema.safeParse({
      name: "测试商品",
      description: "测试描述",
      price: 99.5,
      stock: 10,
      categoryId: "cat_food",
    });
    assert.equal(result.success, false);
  });

  it("拒绝超出范围的数值", () => {
    const result = adminProductSchema.safeParse({
      name: "测试商品",
      description: "测试描述",
      price: 2_147_483_648,
      stock: 10,
      categoryId: "cat_food",
    });
    assert.equal(result.success, false);
  });

  it("接受站内图片路径", () => {
    const result = adminProductSchema.safeParse({
      name: "测试商品",
      description: "测试描述",
      price: 9900,
      stock: 10,
      categoryId: "cat_food",
      imageUrl: "/images/products/prod_cookie.svg",
    });
    assert.equal(result.success, true);
  });

  it("拒绝非 http(s) 图片地址", () => {
    const result = adminProductSchema.safeParse({
      name: "测试商品",
      description: "测试描述",
      price: 9900,
      stock: 10,
      categoryId: "cat_food",
      imageUrl: "javascript:alert(1)",
    });
    assert.equal(result.success, false);
  });
});

describe("adminCategorySchema", () => {
  it("接受合法分类", () => {
    const result = adminCategorySchema.safeParse({
      name: "家电",
      slug: "home-appliance",
    });
    assert.equal(result.success, true);
  });

  it("拒绝非法 slug", () => {
    const result = adminCategorySchema.safeParse({
      name: "家电",
      slug: "Home Appliance",
    });
    assert.equal(result.success, false);
  });
});
