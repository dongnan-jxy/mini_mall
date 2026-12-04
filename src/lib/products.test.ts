import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildProductWhere, parsePage } from "@/lib/products";

describe("parsePage", () => {
  it("非法页码回退到 1", () => {
    assert.equal(parsePage(undefined), 1);
    assert.equal(parsePage("0"), 1);
    assert.equal(parsePage("-2"), 1);
    assert.equal(parsePage("abc"), 1);
    assert.equal(parsePage("3"), 3);
  });
});

describe("buildProductWhere", () => {
  it("无参数返回空条件", () => {
    assert.deepEqual(buildProductWhere({}), {});
  });

  it("搜索词去空格后按名称模糊匹配", () => {
    assert.deepEqual(buildProductWhere({ search: "  耳机 " }), {
      name: { contains: "耳机" },
    });
  });

  it("分类按 slug 过滤", () => {
    assert.deepEqual(buildProductWhere({ category: "digital" }), {
      category: { slug: "digital" },
    });
  });

  it("搜索与分类可组合", () => {
    assert.deepEqual(buildProductWhere({ search: "耳机", category: "digital" }), {
      name: { contains: "耳机" },
      category: { slug: "digital" },
    });
  });
});
