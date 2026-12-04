import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET } from "@/app/api/products/[id]/route";

describe("GET /api/products/[id]", () => {
  it("商品不存在时返回 404", async () => {
    const response = await GET(
      new Request("http://localhost/api/products/missing"),
      { params: Promise.resolve({ id: "missing" }) },
    );
    assert.equal(response.status, 404);
    assert.deepEqual(await response.json(), { error: "商品不存在" });
  });

  it("商品存在时返回详情与分类", async () => {
    const response = await GET(
      new Request("http://localhost/api/products/prod_headphone"),
      { params: Promise.resolve({ id: "prod_headphone" }) },
    );
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.name, "无线蓝牙耳机");
    assert.equal(body.price, 29900);
    assert.equal(body.category.slug, "digital");
  });
});
