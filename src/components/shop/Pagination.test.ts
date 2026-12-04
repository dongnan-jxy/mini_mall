import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPageHref } from "@/components/shop/Pagination";

describe("buildPageHref", () => {
  it("无参数返回首页", () => {
    assert.equal(buildPageHref({}), "/");
  });

  it("保留搜索、分类与页码", () => {
    assert.equal(
      buildPageHref({ search: "耳机", category: "digital", page: 2 }),
      "/?search=%E8%80%B3%E6%9C%BA&category=digital&page=2",
    );
  });

  it("忽略空参数与第 1 页", () => {
    assert.equal(buildPageHref({ search: "", category: "", page: 1 }), "/");
  });
});
