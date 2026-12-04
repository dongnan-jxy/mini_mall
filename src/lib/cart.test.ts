import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addToCartInTransaction,
  canAddToCart,
  isCartItemOwner,
} from "@/lib/cart";

describe("canAddToCart", () => {
  it("合并后正好等于库存时允许", () => {
    assert.equal(canAddToCart(2, 1, 3), true);
  });

  it("合并后超出库存时拒绝", () => {
    assert.equal(canAddToCart(2, 2, 3), false);
  });

  it("已售罄时拒绝", () => {
    assert.equal(canAddToCart(0, 1, 0), false);
  });
});

describe("isCartItemOwner", () => {
  it("本人购物车项返回 true", () => {
    assert.equal(isCartItemOwner("u1", "u1"), true);
  });

  it("他人购物车项返回 false", () => {
    assert.equal(isCartItemOwner("u1", "u2"), false);
  });
});

type CartTx = Parameters<typeof addToCartInTransaction>[0];

/** 构造最小事务客户端，用于验证原子加购的库存判定 */
function makeTx(
  product: { id: string; stock: number } | null,
  item: { id: string; quantity: number },
): CartTx {
  return {
    product: { findUnique: async () => product },
    cartItem: { upsert: async () => item },
  } as unknown as CartTx;
}

describe("addToCartInTransaction", () => {
  it("商品不存在返回 NOT_FOUND", async () => {
    const tx = makeTx(null, { id: "c1", quantity: 1 });
    assert.equal(await addToCartInTransaction(tx, "u1", "p1", 1), "NOT_FOUND");
  });

  it("合并后超过库存时抛出错误以回滚事务", async () => {
    const tx = makeTx({ id: "p1", stock: 3 }, { id: "c1", quantity: 4 });
    await assert.rejects(
      () => addToCartInTransaction(tx, "u1", "p1", 1),
      /库存不足/,
    );
  });

  it("合并后未超过库存返回 OK", async () => {
    const tx = makeTx({ id: "p1", stock: 3 }, { id: "c1", quantity: 3 });
    assert.equal(await addToCartInTransaction(tx, "u1", "p1", 1), "OK");
  });
});
