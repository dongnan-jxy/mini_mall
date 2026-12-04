import { MEMBER_LEVELS, ORDER_STATUS, type OrderStatus } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { ORDER_TRANSITIONS } from "@/lib/order-transitions";

/** 订单项视图（含小计） */
export type OrderItemView = {
  id: string;
  productId: string | null;
  productName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
};

/** 订单视图 */
export type OrderView = {
  id: string;
  status: OrderStatus;
  originalAmount: number;
  discountRate: number;
  totalAmount: number;
  address: string | null;
  createdAt: Date;
  items: OrderItemView[];
};

/** 订单列表项（不含商品明细） */
export type OrderSummary = {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  totalQuantity: number;
  createdAt: Date;
};

/** 根据累计实付金额解析心悦会员等级 */
export function resolveMemberLevel(totalSpent: number): number {
  let level = 0;
  for (const entry of MEMBER_LEVELS) {
    if (totalSpent >= entry.threshold) {
      level = entry.level;
    }
  }
  return level;
}

/** 按会员等级取折扣率（万分比） */
export function getDiscountRate(memberLevel: number): number {
  return (
    MEMBER_LEVELS.find((entry) => entry.level === memberLevel) ??
    MEMBER_LEVELS[0]
  ).discountRate;
}

/** 按折扣率计算实付金额（四舍五入到分） */
export function calcDiscountedAmount(
  originalAmount: number,
  discountRate: number,
): number {
  return Math.round((originalAmount * discountRate) / 10000);
}

/** 创建订单结果 */
export type CreateOrderResult =
  | { ok: true; order: { id: string } }
  | { ok: false; reason: "EMPTY_CART" }
  | { ok: false; reason: "CART_CHANGED" }
  | {
      ok: false;
      reason: "OUT_OF_STOCK";
      productId: string;
      productName: string;
      available: number;
    };

/** 空购物车错误：在事务内抛出以触发回滚 */
class EmptyCartError extends Error {}

/** 购物车在提交过程中被并发修改（重复提交或增删商品） */
class CartChangedError extends Error {}

/** 库存不足错误：带上具体商品信息，在事务内抛出以触发回滚 */
class OutOfStockError extends Error {
  constructor(
    readonly productId: string,
    readonly productName: string,
    readonly available: number,
  ) {
    super("库存不足");
  }
}

/**
 * 从购物车创建订单（事务）：
 * 创建订单与商品快照 → 逐项扣减库存 → 清空购物车。
 * 任一商品库存不足则整体回滚，并返回缺货商品。
 */
export async function createOrderFromCart(
  userId: string,
): Promise<CreateOrderResult> {
  try {
    const order = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { memberLevel: true },
      });
      if (!user) {
        throw new EmptyCartError();
      }

      const items = await tx.cartItem.findMany({
        where: { userId },
        include: { product: true },
        orderBy: { createdAt: "asc" },
      });
      if (items.length === 0) {
        throw new EmptyCartError();
      }

      const originalAmount = items.reduce(
        (sum, item) => sum + item.product.price * item.quantity,
        0,
      );
      const discountRate = getDiscountRate(user.memberLevel);
      const totalAmount = calcDiscountedAmount(originalAmount, discountRate);

      const created = await tx.order.create({
        data: {
          userId,
          originalAmount,
          discountRate,
          totalAmount,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              productName: item.product.name,
              unitPrice: item.product.price,
              quantity: item.quantity,
            })),
          },
        },
        select: { id: true },
      });

      for (const item of items) {
        const updated = await tx.product.updateMany({
          where: { id: item.productId, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (updated.count === 0) {
          const latest = await tx.product.findUnique({
            where: { id: item.productId },
            select: { name: true, stock: true },
          });
          throw new OutOfStockError(
            item.productId,
            latest?.name ?? item.product.name,
            latest?.stock ?? 0,
          );
        }
      }

      // 用删除行数做一次原子校验：若购物车已被并发修改（例如重复提交），
      // 说明这份快照已失效，抛错回滚，避免生成重复订单或误删新加的商品。
      const cleared = await tx.cartItem.deleteMany({ where: { userId } });
      if (cleared.count !== items.length) {
        throw new CartChangedError();
      }

      return created;
    });

    return { ok: true, order };
  } catch (error) {
    if (error instanceof EmptyCartError) {
      return { ok: false, reason: "EMPTY_CART" };
    }
    if (error instanceof CartChangedError) {
      return { ok: false, reason: "CART_CHANGED" };
    }
    if (error instanceof OutOfStockError) {
      return {
        ok: false,
        reason: "OUT_OF_STOCK",
        productId: error.productId,
        productName: error.productName,
        available: error.available,
      };
    }
    throw error;
  }
}

/** 查询当前用户的订单列表（按时间倒序） */
export async function listOrders(userId: string): Promise<OrderSummary[]> {
  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      totalAmount: true,
      createdAt: true,
      items: { select: { quantity: true } },
    },
  });

  return orders.map((order) => ({
    id: order.id,
    status: order.status as OrderStatus,
    totalAmount: order.totalAmount,
    totalQuantity: order.items.reduce(
      (sum, item) => sum + item.quantity,
      0,
    ),
    createdAt: order.createdAt,
  }));
}

/** 查询当前用户的订单详情；非本人订单返回 null */
export async function getOrder(
  userId: string,
  orderId: string,
): Promise<OrderView | null> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId },
    include: { items: { orderBy: { id: "asc" } } },
  });

  if (!order) {
    return null;
  }

  return {
    id: order.id,
    status: order.status as OrderStatus,
    originalAmount: order.originalAmount,
    discountRate: order.discountRate,
    totalAmount: order.totalAmount,
    address: order.address,
    createdAt: order.createdAt,
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.productName,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.unitPrice * item.quantity,
    })),
  };
}

/** 模拟支付结果 */
export type PayOrderResult = "OK" | "NOT_FOUND" | "INVALID_STATUS";

/**
 * 模拟支付（PENDING → PAID），同一事务内累计实付金额并重算会员等级。
 * 会员等级只升不降。
 */
export async function payOrder(
  userId: string,
  orderId: string,
): Promise<PayOrderResult> {
  return prisma.$transaction(async (tx): Promise<PayOrderResult> => {
    const order = await tx.order.findFirst({
      where: { id: orderId, userId },
      select: { status: true, totalAmount: true },
    });

    if (!order) {
      return "NOT_FOUND";
    }
    if (order.status !== ORDER_STATUS.PENDING) {
      return "INVALID_STATUS";
    }

    const updated = await tx.order.updateMany({
      where: { id: orderId, userId, status: ORDER_STATUS.PENDING },
      data: { status: ORDER_STATUS.PAID },
    });
    if (updated.count === 0) {
      return "INVALID_STATUS";
    }

    const user = await tx.user.update({
      where: { id: userId },
      data: { totalSpent: { increment: order.totalAmount } },
      select: { totalSpent: true, memberLevel: true },
    });

    const nextLevel = Math.max(
      user.memberLevel,
      resolveMemberLevel(user.totalSpent),
    );
    if (nextLevel !== user.memberLevel) {
      await tx.user.update({
        where: { id: userId },
        data: { memberLevel: nextLevel },
      });
    }

    return "OK";
  });
}

/** 取消订单结果 */
export type CancelOrderResult =
  | "OK"
  | "NOT_FOUND"
  | "ALREADY_CANCELLED"
  | "STATUS_CHANGED"
  | "REQUIRES_ADMIN";

/** 已计入累计实付的订单状态 */
const PAID_ORDER_STATUSES: string[] = [
  ORDER_STATUS.PAID,
  ORDER_STATUS.SHIPPED,
  ORDER_STATUS.COMPLETED,
];

/**
 * 取消订单核心逻辑（事务）：回补库存；已支付订单在管理员操作时退款
 * （扣减累计实付）并按新金额重算会员等级，允许降级。
 *
 * `allowPaid` 为 false 时仅允许取消待付款订单，防止用户通过
 * 「支付升级 → 享受折扣下单 → 取消原订单退款」套取会员折扣。
 */
async function cancelOrderInTransaction(
  userId: string,
  orderId: string,
  allowPaid: boolean,
): Promise<CancelOrderResult> {
  return prisma.$transaction(
    async (tx): Promise<CancelOrderResult> => {
      const order = await tx.order.findFirst({
        where: { id: orderId, userId },
        select: {
          status: true,
          totalAmount: true,
          items: { select: { productId: true, quantity: true } },
        },
      });

      if (!order) {
        return "NOT_FOUND";
      }
      if (order.status === ORDER_STATUS.CANCELLED) {
        return "ALREADY_CANCELLED";
      }
      if (!allowPaid && PAID_ORDER_STATUSES.includes(order.status)) {
        return "REQUIRES_ADMIN";
      }

      // 按读取时的状态做条件更新，保证退款判断与状态变更一致
      const updated = await tx.order.updateMany({
        where: { id: orderId, userId, status: order.status },
        data: { status: ORDER_STATUS.CANCELLED },
      });
      if (updated.count === 0) {
        return "STATUS_CHANGED";
      }

      for (const item of order.items) {
        if (item.productId) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }

      // 已支付订单退款：扣减累计实付并重算等级（允许降级）
      if (PAID_ORDER_STATUSES.includes(order.status)) {
        const refunded = await tx.user.update({
          where: { id: userId },
          data: { totalSpent: { decrement: order.totalAmount } },
          select: { totalSpent: true },
        });
        const totalSpent = Math.max(0, refunded.totalSpent);

        await tx.user.update({
          where: { id: userId },
          data: {
            totalSpent,
            memberLevel: resolveMemberLevel(totalSpent),
          },
        });
      }

      return "OK";
    },
  );
}

/**
 * 用户取消订单：仅允许取消待付款订单。
 * 已支付订单的取消/退款由管理员通过 `updateOrderStatusAsAdmin` 处理。
 */
export async function cancelOrder(
  userId: string,
  orderId: string,
): Promise<CancelOrderResult> {
  return cancelOrderInTransaction(userId, orderId, false);
}

/** 管理员取消订单：允许取消已支付/已发货/已完成订单并退款 */
export async function cancelOrderAsAdmin(
  userId: string,
  orderId: string,
): Promise<CancelOrderResult> {
  return cancelOrderInTransaction(userId, orderId, true);
}

/** 后台订单列表项 */
export type AdminOrderSummary = {
  id: string;
  status: OrderStatus;
  originalAmount: number;
  discountRate: number;
  totalAmount: number;
  createdAt: Date;
  totalQuantity: number;
  user: { id: string; name: string; email: string };
};

/** 后台查询订单（按时间倒序，可选分页与状态筛选） */
export async function listAllOrders(
  options: { skip?: number; take?: number; status?: OrderStatus } = {},
): Promise<AdminOrderSummary[]> {
  const orders = await prisma.order.findMany({
    where: options.status ? { status: options.status } : undefined,
    orderBy: { createdAt: "desc" },
    skip: options.skip,
    take: options.take,
    select: {
      id: true,
      status: true,
      originalAmount: true,
      discountRate: true,
      totalAmount: true,
      createdAt: true,
      user: { select: { id: true, name: true, email: true } },
      items: { select: { quantity: true } },
    },
  });

  return orders.map((order) => ({
    id: order.id,
    status: order.status as OrderStatus,
    originalAmount: order.originalAmount,
    discountRate: order.discountRate,
    totalAmount: order.totalAmount,
    createdAt: order.createdAt,
    totalQuantity: order.items.reduce((sum, item) => sum + item.quantity, 0),
    user: order.user,
  }));
}

/** 后台订单总数（可按状态筛选） */
export async function countAllOrders(status?: OrderStatus): Promise<number> {
  return prisma.order.count({
    where: status ? { status } : undefined,
  });
}

/** 后台更新订单状态结果 */
export type AdminOrderStatusResult =
  | "OK"
  | "NOT_FOUND"
  | "INVALID_TRANSITION";

/**
 * 后台订单状态流转：
 * PAID 复用支付事务（累计消费/升级），CANCELLED 复用取消事务（回补库存/退款），
 * SHIPPED / COMPLETED 仅更新状态。
 */
export async function updateOrderStatusAsAdmin(
  orderId: string,
  nextStatus: OrderStatus,
): Promise<AdminOrderStatusResult> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { id: true, userId: true, status: true },
  });

  if (!order) {
    return "NOT_FOUND";
  }

  const current = order.status as OrderStatus;
  if (!ORDER_TRANSITIONS[current]?.includes(nextStatus)) {
    return "INVALID_TRANSITION";
  }

  if (nextStatus === ORDER_STATUS.PAID) {
    const result = await payOrder(order.userId, order.id);
    return result === "OK" ? "OK" : "INVALID_TRANSITION";
  }

  if (nextStatus === ORDER_STATUS.CANCELLED) {
    const result = await cancelOrderAsAdmin(order.userId, order.id);
    return result === "OK" ? "OK" : "INVALID_TRANSITION";
  }

  const updated = await prisma.order.updateMany({
    where: { id: order.id, status: current },
    data: { status: nextStatus },
  });
  return updated.count === 1 ? "OK" : "INVALID_TRANSITION";
}
