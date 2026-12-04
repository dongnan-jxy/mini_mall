import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatPrice, yuanToCents } from "@/lib/money";

describe("formatPrice", () => {
  it("把分格式化为人民币两位小数", () => {
    assert.equal(formatPrice(29900), "¥299.00");
    assert.equal(formatPrice(4500), "¥45.00");
    assert.equal(formatPrice(0), "¥0.00");
  });
});

describe("yuanToCents", () => {
  it("元转分并四舍五入", () => {
    assert.equal(yuanToCents(299), 29900);
    assert.equal(yuanToCents(45.555), 4556);
  });
});
