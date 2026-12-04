/**
 * 金额工具：项目内金额统一以「分」为整数存储。
 */

/** 把分格式化为人民币字符串，例如 29900 → "¥299.00" */
export function formatPrice(cents: number): string {
  return `¥${(cents / 100).toFixed(2)}`;
}

/** 元转分，四舍五入到整数分 */
export function yuanToCents(yuan: number): number {
  return Math.round(yuan * 100);
}

/** 分转元（仅用于展示或表单回填） */
export function centsToYuan(cents: number): number {
  return cents / 100;
}
