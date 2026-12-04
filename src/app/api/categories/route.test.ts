import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { GET } from "@/app/api/categories/route";

describe("GET /api/categories", () => {
  it("返回分类及商品数量", async () => {
    const response = await GET();
    assert.equal(response.status, 200);

    const body = await response.json();
    assert.equal(body.length, 4);
    assert.ok(
      body.every(
        (category: { productCount: unknown }) =>
          typeof category.productCount === "number",
      ),
    );
  });
});
