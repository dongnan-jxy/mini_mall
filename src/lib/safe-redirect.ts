/**
 * 仅允许站内绝对路径，拒绝外链、协议相对地址与反斜杠变体，
 * 防止登录/注册后的开放重定向。
 */
export function sanitizeNextPath(next: string | null | undefined): string {
  if (!next) {
    return "/";
  }
  if (!next.startsWith("/")) {
    return "/";
  }
  if (next.startsWith("//") || next.startsWith("/\\")) {
    return "/";
  }
  return next;
}
