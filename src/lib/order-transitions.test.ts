import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ORDER_STATUS } from "@/lib/constants";
import { ORDER_TRANSITIONS } from "@/lib/order-transitions";

describe("ORDER_TRANSITIONS", () => {
  it("待付款可支付或取消", () => {
    assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.PENDING], [
      ORDER_STATUS.PAID,
      ORDER_STATUS.CANCELLED,
    ]);
  });

  it("已支付可发货或取消", () => {
    assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.PAID], [
      ORDER_STATUS.SHIPPED,
      ORDER_STATUS.CANCELLED,
    ]);
  });

  it("已发货可完成或取消", () => {
    assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.SHIPPED], [
      ORDER_STATUS.COMPLETED,
      ORDER_STATUS.CANCELLED,
    ]);
  });

  it("已完成只能取消", () => {
    assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.COMPLETED], [
      ORDER_STATUS.CANCELLED,
    ]);
  });

  it("已取消无后续状态", () => {
    assert.deepEqual(ORDER_TRANSITIONS[ORDER_STATUS.CANCELLED], []);
  });
});
