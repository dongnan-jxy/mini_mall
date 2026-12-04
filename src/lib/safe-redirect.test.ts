import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeNextPath } from "@/lib/safe-redirect";

describe("sanitizeNextPath", () => {
  it("允许站内路径", () => {
    assert.equal(sanitizeNextPath("/cart"), "/cart");
    assert.equal(sanitizeNextPath("/cart?from=home"), "/cart?from=home");
  });

  it("无值回退首页", () => {
    assert.equal(sanitizeNextPath(undefined), "/");
    assert.equal(sanitizeNextPath(""), "/");
  });

  it("拒绝外链与协议相对地址", () => {
    assert.equal(sanitizeNextPath("https://evil.com"), "/");
    assert.equal(sanitizeNextPath("//evil.com"), "/");
    assert.equal(sanitizeNextPath("/\\evil.com"), "/");
  });
});
