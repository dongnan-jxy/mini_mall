/** 订单时间展示：中文日期 + 24 小时制时间 */
const formatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
});

/** 格式化日期时间，例如 2026年12月4日 17:30 */
export function formatDateTime(date: Date): string {
  return formatter.format(date);
}
