import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calcDiscountedAmount,
  getDiscountRate,
  resolveMemberLevel,
} from "@/lib/orders";

describe("resolveMemberLevel", () => {
  it("未达门槛为普通会员", () => {
    assert.equal(resolveMemberLevel(0), 0);
    assert.equal(resolveMemberLevel(799_999), 0);
  });

  it("达到 ¥8,000 升心悦1级", () => {
    assert.equal(resolveMemberLevel(800_000), 1);
    assert.equal(resolveMemberLevel(7_999_999), 1);
  });

  it("达到 ¥80,000 升心悦2级", () => {
    assert.equal(resolveMemberLevel(8_000_000), 2);
  });

  it("达到 ¥100,000 升心悦3级", () => {
    assert.equal(resolveMemberLevel(10_000_000), 3);
    assert.equal(resolveMemberLevel(99_000_000), 3);
  });
});

describe("getDiscountRate", () => {
  it("按等级返回万分比折扣", () => {
    assert.equal(getDiscountRate(0), 10000);
    assert.equal(getDiscountRate(1), 9500);
    assert.equal(getDiscountRate(2), 9000);
    assert.equal(getDiscountRate(3), 8500);
  });

  it("未知等级按无折扣处理", () => {
    assert.equal(getDiscountRate(9), 10000);
  });
});

describe("calcDiscountedAmount", () => {
  it("无折扣保持原价", () => {
    assert.equal(calcDiscountedAmount(29900, 10000), 29900);
  });

  it("9.5 折四舍五入到分", () => {
    assert.equal(calcDiscountedAmount(10000, 9500), 9500);
    assert.equal(calcDiscountedAmount(999, 9500), 949);
  });

  it("8.5 折四舍五入到分", () => {
    assert.equal(calcDiscountedAmount(101, 8500), 86);
  });
});
