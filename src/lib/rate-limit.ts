/**
 * 进程内固定窗口限流器。
 *
 * 状态保存在单进程内存中，适用于当前单实例 SQLite 部署；
 * 多实例 / Serverless 部署需替换为 Redis 等共享存储。
 */
export type RateLimitOptions = {
  limit: number;
  windowMs: number;
};

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number };

type Bucket = {
  count: number;
  resetAt: number;
};

/** 键数量硬上限，超出后淘汰最旧键，防止伪造 IP 撑爆内存 */
export const RATE_LIMIT_MAX_BUCKETS = 50_000;

const buckets = new Map<string, Bucket>();

/** 在固定窗口内累加计数，超过上限返回拒绝与建议重试秒数 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions,
  now: number = Date.now(),
): RateLimitResult {
  const existing = buckets.get(key);

  // 命中未过期窗口：累加或拒绝
  if (existing && existing.resetAt > now) {
    if (existing.count >= options.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((existing.resetAt - now) / 1000),
        ),
      };
    }
    existing.count += 1;
    return { allowed: true };
  }

  // 新建桶：容量已满时淘汰最旧键（Map 保持插入顺序），避免全表清理
  if (!existing && buckets.size >= RATE_LIMIT_MAX_BUCKETS) {
    const oldestKey = buckets.keys().next().value;
    if (oldestKey !== undefined) {
      buckets.delete(oldestKey);
    }
  }

  // 新建或过期重建
  buckets.set(key, { count: 1, resetAt: now + options.windowMs });
  return { allowed: true };
}

/** 清空全部计数（测试用） */
export function resetRateLimits(): void {
  buckets.clear();
}

/** 校验 IPv4 / IPv6 字面量，拒绝任意字符串作为限流键 */
function isValidIp(value: string): boolean {
  if (value.length === 0 || value.length > 45) {
    return false;
  }

  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(value)) {
    return value.split(".").every((part) => Number(part) <= 255);
  }

  return /^[0-9a-fA-F:.]+$/.test(value) && value.includes(":");
}

/** 读取可信反向代理层数；默认 0，表示不信任客户端可伪造的转发头 */
function getTrustedProxyHops(): number {
  const raw = Number.parseInt(process.env.TRUSTED_PROXY_HOPS ?? "0", 10);
  return Number.isFinite(raw) && raw >= 0 ? raw : 0;
}

/**
 * 从请求头解析客户端 IP。
 *
 * 默认（TRUSTED_PROXY_HOPS=0）不信任 x-forwarded-for / x-real-ip，
 * 因为直连部署时这两个头可由客户端任意伪造；此时回退为 unknown，
 * 由账号维度限流兜底。
 *
 * 配置了可信代理层数后，取转发链右侧第 N 段（代理追加的地址），
 * 忽略客户端在左侧伪造的条目。
 */
export function getClientIp(
  request: Request,
  trustedHops: number = getTrustedProxyHops(),
): string {
  if (trustedHops <= 0) {
    return "unknown";
  }

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const index = hops.length - trustedHops;

    if (index >= 0 && index < hops.length) {
      const candidate = hops[index];
      if (candidate) {
        return isValidIp(candidate) ? candidate : "invalid";
      }
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return isValidIp(realIp) ? realIp : "invalid";
  }

  return "unknown";
}

/** 登录 IP 维度：每 15 分钟最多 30 次（默认全局同一来源时较宽松） */
export const LOGIN_IP_RATE_LIMIT: RateLimitOptions = {
  limit: 30,
  windowMs: 15 * 60 * 1000,
};

/** 登录账号维度：同一账号每 15 分钟最多 10 次，防止定向爆破 */
export const LOGIN_ACCOUNT_RATE_LIMIT: RateLimitOptions = {
  limit: 10,
  windowMs: 15 * 60 * 1000,
};

/** 注册：同一来源每小时最多 10 次 */
export const REGISTER_RATE_LIMIT: RateLimitOptions = {
  limit: 10,
  windowMs: 60 * 60 * 1000,
};

/** AI 导购：同一用户每分钟最多 10 次，控制 LLM 调用成本 */
export const ASSISTANT_RATE_LIMIT: RateLimitOptions = {
  limit: 10,
  windowMs: 60 * 1000,
};
