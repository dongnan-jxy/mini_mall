import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { prisma } from "@/lib/db";
import {
  cancelOrder,
  createOrderFromCart,
  getOrder,
  listOrders,
  payOrder,
  updateOrderStatusAsAdmin,
} from "@/lib/orders";

let userId = "";
let otherUserId = "";
let categoryId = "";
let productId = "";
let secondProductId = "";

before(async () => {
  const suffix = Date.now();

  const category = await prisma.category.create({
    data: {
      name: `订单测试分类-${suffix}`,
      slug: `order-test-category-${suffix}`,
    },
  });
  categoryId = category.id;

  const product = await prisma.product.create({
    data: {
      name: `订单测试商品-${suffix}`,
      description: "测试商品",
      price: 10000,
      stock: 10,
      categoryId,
    },
  });
  productId = product.id;

  const secondProduct = await prisma.product.create({
    data: {
      name: `订单测试商品二-${suffix}`,
      description: "测试商品二",
      price: 5000,
      stock: 10,
      categoryId,
    },
  });
  secondProductId = secondProduct.id;

  const user = await prisma.user.create({
    data: {
      email: `order-test-${suffix}@example.com`,
      name: "订单测试用户",
      passwordHash: "not-used",
    },
  });
  userId = user.id;

  const other = await prisma.user.create({
    data: {
      email: `order-test-other-${suffix}@example.com`,
      name: "其他用户",
      passwordHash: "not-used",
    },
  });
  otherUserId = other.id;
});

after(async () => {
  const userIds = [userId, otherUserId];
  await prisma.order.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.cartItem.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await prisma.product.deleteMany({
    where: { id: { in: [productId, secondProductId] } },
  });
  await prisma.category.deleteMany({ where: { id: categoryId } });
  await prisma.$disconnect();
});

/** 清空购物车并把测试商品库存重置为 10 */
async function resetCart() {
  await prisma.cartItem.deleteMany({ where: { userId } });
  await prisma.product.update({
    where: { id: productId },
    data: { stock: 10 },
  });
  await prisma.product.update({
    where: { id: secondProductId },
    data: { stock: 10 },
  });
}

/** 绕过购物车接口直接写入购物车项，便于构造缺货场景 */
async function addItem(id: string, quantity: number) {
  await prisma.cartItem.create({
    data: { userId, productId: id, quantity },
  });
}

describe("订单数据库行为", () => {
  it("购物车为空时返回 EMPTY_CART", async () => {
    await resetCart();

    const result = await createOrderFromCart(userId);

    assert.deepEqual(result, { ok: false, reason: "EMPTY_CART" });
  });

  it("下单创建商品快照、扣减库存并清空购物车", async () => {
    await resetCart();
    await addItem(productId, 2);

    const result = await createOrderFromCart(userId);
    assert.equal(result.ok, true);
    if (!result.ok) {
      return;
    }

    const order = await getOrder(userId, result.order.id);
    assert.ok(order);
    assert.equal(order.status, "PENDING");
    assert.equal(order.originalAmount, 20000);
    assert.equal(order.discountRate, 10000);
    assert.equal(order.totalAmount, 20000);
    assert.equal(order.items.length, 1);
    assert.equal(order.items[0].unitPrice, 10000);
    assert.equal(order.items[0].quantity, 2);
    assert.equal(order.items[0].lineTotal, 20000);
    assert.match(order.items[0].productName, /订单测试商品-/);

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    assert.equal(product?.stock, 8);
    assert.equal(await prisma.cartItem.count({ where: { userId } }), 0);
  });

  it("按当前会员等级计算折扣并快照", async () => {
    await resetCart();
    await prisma.user.update({
      where: { id: userId },
      data: { memberLevel: 1 },
    });
    await addItem(productId, 1);

    const result = await createOrderFromCart(userId);
    assert.equal(result.ok, true);
    if (!result.ok) {
      return;
    }

    const order = await getOrder(userId, result.order.id);
    assert.equal(order?.discountRate, 9500);
    assert.equal(order?.originalAmount, 10000);
    assert.equal(order?.totalAmount, 9500);

    await prisma.user.update({
      where: { id: userId },
      data: { memberLevel: 0 },
    });
  });

  it("库存不足时返回缺货商品并回滚已扣库存", async () => {
    await resetCart();
    await addItem(productId, 1);
    await addItem(secondProductId, 5);
    await prisma.product.update({
      where: { id: secondProductId },
      data: { stock: 0 },
    });

    const ordersBefore = await prisma.order.count({ where: { userId } });
    const result = await createOrderFromCart(userId);

    assert.equal(result.ok, false);
    if (result.ok) {
      return;
    }
    assert.equal(result.reason, "OUT_OF_STOCK");
    if (result.reason !== "OUT_OF_STOCK") {
      return;
    }
    assert.equal(result.productId, secondProductId);
    assert.match(result.productName, /订单测试商品二-/);
    assert.equal(result.available, 0);

    assert.equal(
      await prisma.order.count({ where: { userId } }),
      ordersBefore,
    );
    const firstProduct = await prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    assert.equal(firstProduct?.stock, 10);
    assert.equal(await prisma.cartItem.count({ where: { userId } }), 2);
  });

  it("支付后累计实付金额并按门槛升级会员", async () => {
    await resetCart();
    await prisma.user.update({
      where: { id: userId },
      data: { totalSpent: 795_000, memberLevel: 0 },
    });
    await addItem(productId, 1);

    const created = await createOrderFromCart(userId);
    assert.equal(created.ok, true);
    if (!created.ok) {
      return;
    }

    assert.equal(await payOrder(userId, created.order.id), "OK");

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { totalSpent: true, memberLevel: true },
    });
    assert.equal(user?.totalSpent, 805_000);
    assert.equal(user?.memberLevel, 1);
    assert.equal(
      (await getOrder(userId, created.order.id))?.status,
      "PAID",
    );
    assert.equal(await payOrder(userId, created.order.id), "INVALID_STATUS");
  });

  it("取消订单回补库存且不可重复取消", async () => {
    await resetCart();
    await addItem(productId, 3);

    const created = await createOrderFromCart(userId);
    assert.equal(created.ok, true);
    if (!created.ok) {
      return;
    }

    const afterOrder = await prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    assert.equal(afterOrder?.stock, 7);

    assert.equal(await cancelOrder(userId, created.order.id), "OK");
    const afterCancel = await prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    assert.equal(afterCancel?.stock, 10);
    assert.equal(
      (await getOrder(userId, created.order.id))?.status,
      "CANCELLED",
    );
    assert.equal(
      await cancelOrder(userId, created.order.id),
      "ALREADY_CANCELLED",
    );
    assert.equal(await payOrder(userId, created.order.id), "INVALID_STATUS");
  });

  it("用户不能取消已支付订单，退款只能由管理员操作", async () => {
    await resetCart();
    await prisma.user.update({
      where: { id: userId },
      data: { totalSpent: 0, memberLevel: 0 },
    });
    await addItem(productId, 1);

    const created = await createOrderFromCart(userId);
    assert.equal(created.ok, true);
    if (!created.ok) {
      return;
    }

    assert.equal(await payOrder(userId, created.order.id), "OK");

    // 用户侧取消被拒绝，状态、累计实付与库存均不变
    assert.equal(
      await cancelOrder(userId, created.order.id),
      "REQUIRES_ADMIN",
    );
    assert.equal(
      (await getOrder(userId, created.order.id))?.status,
      "PAID",
    );
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { totalSpent: true },
    });
    assert.equal(user?.totalSpent, 10_000);
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    assert.equal(product?.stock, 9);
  });

  it("用户不能取消已发货或已完成订单", async () => {
    await resetCart();
    await prisma.user.update({
      where: { id: userId },
      data: { totalSpent: 0, memberLevel: 0 },
    });
    await addItem(productId, 1);

    const created = await createOrderFromCart(userId);
    assert.equal(created.ok, true);
    if (!created.ok) {
      return;
    }

    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "PAID"),
      "OK",
    );
    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "SHIPPED"),
      "OK",
    );
    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "COMPLETED"),
      "OK",
    );

    assert.equal(
      await cancelOrder(userId, created.order.id),
      "REQUIRES_ADMIN",
    );
    assert.equal(
      (await getOrder(userId, created.order.id))?.status,
      "COMPLETED",
    );
  });

  it("管理员取消已支付订单会退款并按累计实付重算等级", async () => {
    await resetCart();
    await prisma.user.update({
      where: { id: userId },
      data: { totalSpent: 795_000, memberLevel: 0 },
    });
    await addItem(productId, 1);

    const created = await createOrderFromCart(userId);
    assert.equal(created.ok, true);
    if (!created.ok) {
      return;
    }

    assert.equal(await payOrder(userId, created.order.id), "OK");
    let user = await prisma.user.findUnique({
      where: { id: userId },
      select: { totalSpent: true, memberLevel: true },
    });
    assert.equal(user?.totalSpent, 805_000);
    assert.equal(user?.memberLevel, 1);

    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "CANCELLED"),
      "OK",
    );
    user = await prisma.user.findUnique({
      where: { id: userId },
      select: { totalSpent: true, memberLevel: true },
    });
    assert.equal(user?.totalSpent, 795_000);
    assert.equal(user?.memberLevel, 0);
    assert.equal(
      (await getOrder(userId, created.order.id))?.status,
      "CANCELLED",
    );

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { stock: true },
    });
    assert.equal(product?.stock, 10);
  });

  it("后台状态流转：支付、发货、完成、取消", async () => {
    await resetCart();
    await prisma.user.update({
      where: { id: userId },
      data: { totalSpent: 0, memberLevel: 0 },
    });
    await addItem(productId, 1);

    const created = await createOrderFromCart(userId);
    assert.equal(created.ok, true);
    if (!created.ok) {
      return;
    }

    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "PAID"),
      "OK",
    );
    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "SHIPPED"),
      "OK",
    );
    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "COMPLETED"),
      "OK",
    );
    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "PENDING"),
      "INVALID_TRANSITION",
    );
    assert.equal(
      await updateOrderStatusAsAdmin(created.order.id, "CANCELLED"),
      "OK",
    );

    assert.equal(
      (await getOrder(userId, created.order.id))?.status,
      "CANCELLED",
    );

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { totalSpent: true, memberLevel: true },
    });
    assert.equal(user?.totalSpent, 0);
    assert.equal(user?.memberLevel, 0);
  });

  it("不能查看、支付或取消他人订单", async () => {
    const order = await prisma.order.findFirst({
      where: { userId },
      orderBy: { createdAt: "desc" },
    });
    assert.ok(order);

    assert.equal(await getOrder(otherUserId, order.id), null);
    assert.equal(await payOrder(otherUserId, order.id), "NOT_FOUND");
    assert.equal(await cancelOrder(otherUserId, order.id), "NOT_FOUND");
  });

  it("订单列表按时间倒序并汇总商品件数", async () => {
    const orders = await listOrders(userId);

    assert.ok(orders.length >= 4);
    assert.ok(orders.some((order) => order.totalQuantity === 3));
    for (let index = 1; index < orders.length; index += 1) {
      assert.ok(
        orders[index - 1].createdAt >= orders[index].createdAt,
      );
    }
  });
});
