import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { addToCart, getCart, removeCartItem, updateCartItem } from "@/lib/cart";
import { prisma } from "@/lib/db";

let userId = "";
let otherUserId = "";

before(async () => {
  const suffix = Date.now();
  const user = await prisma.user.create({
    data: {
      email: `cart-test-${suffix}@example.com`,
      name: "购物车测试用户",
      passwordHash: "not-used",
    },
  });
  userId = user.id;

  const other = await prisma.user.create({
    data: {
      email: `cart-test-other-${suffix}@example.com`,
      name: "其他用户",
      passwordHash: "not-used",
    },
  });
  otherUserId = other.id;
});

after(async () => {
  await prisma.cartItem.deleteMany({
    where: { userId: { in: [userId, otherUserId] } },
  });
  await prisma.user.deleteMany({
    where: { id: { in: [userId, otherUserId] } },
  });
  await prisma.$disconnect();
});

describe("购物车数据库行为", () => {
  it("加购会合并数量并计算小计", async () => {
    assert.equal(await addToCart(userId, "prod_lamp", 1), "OK");
    assert.equal(await addToCart(userId, "prod_lamp", 1), "OK");

    const cart = await getCart(userId);
    assert.equal(cart.totalQuantity, 2);
    assert.equal(cart.subtotal, 15900 * 2);
  });

  it("超过库存返回 STOCK 且不改变原数量", async () => {
    assert.equal(await addToCart(userId, "prod_lamp", 99), "STOCK");

    const cart = await getCart(userId);
    assert.equal(cart.totalQuantity, 2);
  });

  it("不存在的商品返回 NOT_FOUND", async () => {
    assert.equal(await addToCart(userId, "no-such-product", 1), "NOT_FOUND");
  });

  it("不能修改或删除他人购物车项", async () => {
    const cart = await getCart(userId);
    const itemId = cart.items[0].id;

    assert.equal(await updateCartItem(otherUserId, itemId, 1), "NOT_FOUND");
    assert.equal(await removeCartItem(otherUserId, itemId), "NOT_FOUND");
    assert.equal((await getCart(userId)).items[0].quantity, 2);
  });

  it("数量改为 0 时删除，本人可删除", async () => {
    const cart = await getCart(userId);
    const itemId = cart.items[0].id;

    assert.equal(await updateCartItem(userId, itemId, 0), "OK");
    assert.equal((await getCart(userId)).items.length, 0);

    assert.equal(await addToCart(userId, "prod_lamp", 1), "OK");
    const again = await getCart(userId);
    assert.equal(await removeCartItem(userId, again.items[0].id), "OK");
    assert.equal((await getCart(userId)).items.length, 0);
  });
});
