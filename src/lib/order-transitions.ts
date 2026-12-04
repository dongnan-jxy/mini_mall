import { ORDER_STATUS, type OrderStatus } from "@/lib/constants";

/** 订单状态中文名称 */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  [ORDER_STATUS.PENDING]: "待付款",
  [ORDER_STATUS.PAID]: "已支付",
  [ORDER_STATUS.SHIPPED]: "已发货",
  [ORDER_STATUS.COMPLETED]: "已完成",
  [ORDER_STATUS.CANCELLED]: "已取消",
};

/** 后台允许的订单状态流转 */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PAID, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PAID]: [ORDER_STATUS.SHIPPED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.SHIPPED]: [ORDER_STATUS.COMPLETED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.COMPLETED]: [ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.CANCELLED]: [],
};

/** 状态流转按钮文案 */
export const ORDER_ACTION_LABELS: Record<OrderStatus, string> = {
  [ORDER_STATUS.PENDING]: "恢复待付款",
  [ORDER_STATUS.PAID]: "标记已支付",
  [ORDER_STATUS.SHIPPED]: "标记已发货",
  [ORDER_STATUS.COMPLETED]: "标记已完成",
  [ORDER_STATUS.CANCELLED]: "取消订单",
};
