/**
 * 全局常量：分页、会话、角色、订单状态与会员等级。
 */

/** 商品列表每页条数 */
export const PAGE_SIZE = 9;

/** 后台列表每页条数 */
export const ADMIN_PAGE_SIZE = 10;

/** 后台商品列表每页条数（按分类查看时最多 5 条） */
export const ADMIN_PRODUCT_PAGE_SIZE = 5;

/** 登录会话 Cookie 名称 */
export const SESSION_COOKIE = "minimall_session";

/** 登录会话有效期（秒）：7 天 */
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

/** 用户角色 */
export const ROLE = { USER: "USER", ADMIN: "ADMIN" } as const;
export type Role = (typeof ROLE)[keyof typeof ROLE];

/** 订单状态 */
export const ORDER_STATUS = {
  PENDING: "PENDING",
  PAID: "PAID",
  SHIPPED: "SHIPPED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;
export type OrderStatus = (typeof ORDER_STATUS)[keyof typeof ORDER_STATUS];

/** 判断字符串是否为合法订单状态 */
export function isOrderStatus(value: string | undefined): value is OrderStatus {
  return (
    value === ORDER_STATUS.PENDING ||
    value === ORDER_STATUS.PAID ||
    value === ORDER_STATUS.SHIPPED ||
    value === ORDER_STATUS.COMPLETED ||
    value === ORDER_STATUS.CANCELLED
  );
}

/**
 * 心悦会员等级配置：
 * threshold 为累计实付门槛（分），discountRate 为后续订单折扣率（万分比）。
 */
export const MEMBER_LEVELS = [
  { level: 0, threshold: 0, discountRate: 10000 },
  { level: 1, threshold: 800_000, discountRate: 9500 },
  { level: 2, threshold: 8_000_000, discountRate: 9000 },
  { level: 3, threshold: 10_000_000, discountRate: 8500 },
] as const;
