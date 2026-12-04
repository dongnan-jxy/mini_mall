import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  RATE_LIMIT_MAX_BUCKETS,
  checkRateLimit,
  getClientIp,
  resetRateLimits,
} from "@/lib/rate-limit";

describe("checkRateLimit", () => {
  it("窗口内允许到上限，超出后拒绝并给出重试秒数", () => {
    resetRateLimits();
    const options = { limit: 2, windowMs: 60_000 };

    assert.deepEqual(checkRateLimit("key", options, 0), { allowed: true });
    assert.deepEqual(checkRateLimit("key", options, 1_000), { allowed: true });

    const blocked = checkRateLimit("key", options, 2_000);
    assert.equal(blocked.allowed, false);
    if (blocked.allowed) {
      return;
    }
    assert.equal(blocked.retryAfterSeconds, 58);
  });

  it("窗口结束后重新放行", () => {
    resetRateLimits();
    const options = { limit: 1, windowMs: 60_000 };

    assert.equal(checkRateLimit("key", options, 0).allowed, true);
    assert.equal(checkRateLimit("key", options, 59_999).allowed, false);
    assert.equal(checkRateLimit("key", options, 60_000).allowed, true);
  });

  it("不同 key 互不影响", () => {
    resetRateLimits();
    const options = { limit: 1, windowMs: 60_000 };

    assert.equal(checkRateLimit("a", options, 0).allowed, true);
    assert.equal(checkRateLimit("b", options, 0).allowed, true);
    assert.equal(checkRateLimit("a", options, 1).allowed, false);
  });

  it("超过容量时只淘汰最旧键，不清空全部计数", () => {
    resetRateLimits();
    const options = { limit: 1, windowMs: 60_000 };

    for (let index = 0; index <= RATE_LIMIT_MAX_BUCKETS; index += 1) {
      checkRateLimit(`key-${index}`, options, 0);
    }

    // 最旧的键被淘汰后可重新计数，最近写入的键仍被限流
    assert.equal(checkRateLimit("key-0", options, 1).allowed, true);
    assert.equal(
      checkRateLimit(`key-${RATE_LIMIT_MAX_BUCKETS}`, options, 1).allowed,
      false,
    );
  });
});

describe("getClientIp", () => {
  function requestWith(headers: Record<string, string>) {
    return new Request("http://localhost/", { headers });
  }

  it("默认未配置可信代理时忽略转发头", () => {
    assert.equal(
      getClientIp(requestWith({ "x-forwarded-for": "6.6.6.6, 1.1.1.1" }), 0),
      "unknown",
    );
  });

  it("按可信跳数从转发链右侧取代理写入的地址", () => {
    assert.equal(
      getClientIp(requestWith({ "x-forwarded-for": "6.6.6.6, 1.1.1.1" }), 1),
      "1.1.1.1",
    );
    assert.equal(
      getClientIp(
        requestWith({ "x-forwarded-for": "6.6.6.6, 1.1.1.1, 2.2.2.2" }),
        2,
      ),
      "1.1.1.1",
    );
  });

  it("没有 XFF 时回退到 x-real-ip", () => {
    assert.equal(
      getClientIp(requestWith({ "x-real-ip": "9.9.9.9" }), 1),
      "9.9.9.9",
    );
  });

  it("无转发头时回退到 unknown", () => {
    assert.equal(getClientIp(requestWith({}), 1), "unknown");
  });

  it("接受合法 IPv6", () => {
    assert.equal(
      getClientIp(requestWith({ "x-forwarded-for": "::1" }), 1),
      "::1",
    );
  });

  it("非法或超长地址回退为 invalid", () => {
    for (const value of [
      "not-an-ip",
      "1.2.3.4.5",
      "1".repeat(200),
      "999.1.1.1",
    ]) {
      assert.equal(
        getClientIp(requestWith({ "x-forwarded-for": value }), 1),
        "invalid",
      );
    }
  });

  it("可信跳数大于转发链长度时视为不可信", () => {
    assert.equal(
      getClientIp(requestWith({ "x-forwarded-for": "1.1.1.1" }), 2),
      "unknown",
    );
  });

  it("通过 TRUSTED_PROXY_HOPS 环境变量启用可信代理", () => {
    const original = process.env.TRUSTED_PROXY_HOPS;
    try {
      process.env.TRUSTED_PROXY_HOPS = "1";
      assert.equal(
        getClientIp(requestWith({ "x-forwarded-for": "1.1.1.1" })),
        "1.1.1.1",
      );

      delete process.env.TRUSTED_PROXY_HOPS;
      assert.equal(
        getClientIp(requestWith({ "x-forwarded-for": "1.1.1.1" })),
        "unknown",
      );
    } finally {
      if (original === undefined) {
        delete process.env.TRUSTED_PROXY_HOPS;
      } else {
        process.env.TRUSTED_PROXY_HOPS = original;
      }
    }
  });
});
