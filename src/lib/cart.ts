import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

/** 购物车视图数据 */
export type CartView = {
  items: Array<{
    id: string;
    quantity: number;
    lineTotal: number;
    product: {
      id: string;
      name: string;
      price: number;
      stock: number;
      imageUrl: string | null;
    };
  }>;
  totalQuantity: number;
  subtotal: number;
};

/** 判断合并后的数量是否仍在库存范围内 */
export function canAddToCart(
  currentQuantity: number,
  addQuantity: number,
  stock: number,
): boolean {
  return (
    addQuantity > 0 &&
    stock > 0 &&
    currentQuantity + addQuantity <= stock
  );
}

/** 判断购物车项是否属于当前用户 */
export function isCartItemOwner(
  itemUserId: string,
  currentUserId: string,
): boolean {
  return itemUserId === currentUserId;
}

/** 查询用户购物车并汇总金额 */
export async function getCart(userId: string): Promise<CartView> {
  const items = await prisma.cartItem.findMany({
    where: { userId },
    include: { product: true },
    orderBy: { createdAt: "asc" },
  });

  const mapped = items.map((item) => ({
    id: item.id,
    quantity: item.quantity,
    lineTotal: item.product.price * item.quantity,
    product: {
      id: item.product.id,
      name: item.product.name,
      price: item.product.price,
      stock: item.product.stock,
      imageUrl: item.product.imageUrl,
    },
  }));

  return {
    items: mapped,
    totalQuantity: mapped.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: mapped.reduce((sum, item) => sum + item.lineTotal, 0),
  };
}

/** 库存超限错误：在事务内抛出以触发回滚 */
class StockExceededError extends Error {
  constructor() {
    super("库存不足");
    this.name = "StockExceededError";
  }
}

/**
 * 在事务内原子地合并购物车数量：
 * 先 upsert 原子累加，再按返回数量校验库存；超限抛错回滚。
 */
export async function addToCartInTransaction(
  tx: Prisma.TransactionClient,
  userId: string,
  productId: string,
  quantity: number,
): Promise<"OK" | "NOT_FOUND"> {
  const product = await tx.product.findUnique({ where: { id: productId } });
  if (!product) {
    return "NOT_FOUND";
  }

  const item = await tx.cartItem.upsert({
    where: { userId_productId: { userId, productId } },
    create: { userId, productId, quantity },
    update: { quantity: { increment: quantity } },
  });

  if (item.quantity > product.stock) {
    throw new StockExceededError();
  }

  return "OK";
}

/** 加入购物车：同一商品原子合并数量，校验库存 */
export async function addToCart(
  userId: string,
  productId: string,
  quantity: number,
): Promise<"OK" | "NOT_FOUND" | "STOCK"> {
  try {
    return await prisma.$transaction((tx) =>
      addToCartInTransaction(tx, userId, productId, quantity),
    );
  } catch (error) {
    if (error instanceof StockExceededError) {
      return "STOCK";
    }
    throw error;
  }
}

/** 修改购物车项数量（0 表示删除），并校验归属与库存 */
export async function updateCartItem(
  userId: string,
  itemId: string,
  quantity: number,
): Promise<"OK" | "NOT_FOUND" | "STOCK"> {
  const item = await prisma.cartItem.findUnique({
    where: { id: itemId },
    include: { product: true },
  });

  if (!item || !isCartItemOwner(item.userId, userId)) {
    return "NOT_FOUND";
  }

  if (quantity === 0) {
    await prisma.cartItem.delete({ where: { id: itemId } });
    return "OK";
  }

  if (!canAddToCart(0, quantity, item.product.stock)) {
    return "STOCK";
  }

  await prisma.cartItem.update({
    where: { id: itemId },
    data: { quantity },
  });

  return "OK";
}

/** 删除购物车项，并校验归属 */
export async function removeCartItem(
  userId: string,
  itemId: string,
): Promise<"OK" | "NOT_FOUND"> {
  const item = await prisma.cartItem.findUnique({ where: { id: itemId } });

  if (!item || !isCartItemOwner(item.userId, userId)) {
    return "NOT_FOUND";
  }

  await prisma.cartItem.delete({ where: { id: itemId } });
  return "OK";
}
