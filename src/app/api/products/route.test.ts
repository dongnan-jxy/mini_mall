import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET } from "@/app/api/products/route";

describe("GET /api/products", () => {
  it("返回分页结果（每页 9 条）", async () => {
    const response = await GET(new Request("http://localhost/api/products?page=1"));
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.page, 1);
    assert.equal(body.pageSize, 9);
    assert.ok(body.total >= 12);
    assert.equal(body.totalPages, Math.ceil(body.total / 9));
    assert.ok(body.items.length <= 9);
  });

  it("支持关键字搜索", async () => {
    const response = await GET(
      new Request(
        `http://localhost/api/products?search=${encodeURIComponent("耳机")}`,
      ),
    );
    const body = await response.json();
    assert.ok(body.items.length >= 1);
    assert.ok(
      body.items.every((item: { name: string }) => item.name.includes("耳机")),
    );
  });

  it("支持分类 slug 筛选", async () => {
    const response = await GET(
      new Request("http://localhost/api/products?category=digital"),
    );
    const body = await response.json();
    assert.ok(body.items.length >= 1);
    assert.ok(
      body.items.every(
        (item: { category: { slug: string } }) =>
          item.category.slug === "digital",
      ),
    );
  });
});
