"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  safeFetch,
  type SafeFetchResult,
} from "@/lib/client-fetch";
import { ORDER_STATUS, type OrderStatus } from "@/lib/constants";

/** 订单操作：模拟支付与取消 */
export default function OrderActions({
  orderId,
  status,
}: {
  orderId: string;
  status: OrderStatus;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function run(
    request: () => Promise<SafeFetchResult>,
    fallback: string,
  ) {
    setPending(true);
    setError("");

    const result = await request();
    if (!result.ok) {
      setError(result.message);
      setPending(false);
      return;
    }

    const response = result.response;
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? fallback);
      setPending(false);
      return;
    }

    setPending(false);
    router.refresh();
  }

  async function pay() {
    await run(
      () => safeFetch(`/api/orders/${orderId}`, { method: "PUT" }),
      "支付失败，请重试",
    );
  }

  async function cancel() {
    if (!window.confirm("确定要取消这个订单吗？")) {
      return;
    }
    await run(
      () => safeFetch(`/api/orders/${orderId}/cancel`, { method: "POST" }),
      "取消失败，请重试",
    );
  }

  if (status === ORDER_STATUS.CANCELLED) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {status === ORDER_STATUS.PENDING ? (
          <button
            type="button"
            onClick={pay}
            disabled={pending}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {pending ? "处理中..." : "模拟支付"}
          </button>
        ) : null}

        {status === ORDER_STATUS.PENDING ? (
          <button
            type="button"
            onClick={cancel}
            disabled={pending}
            className="rounded-xl border border-zinc-300 px-5 py-2.5 text-sm text-zinc-600 transition hover:border-red-400 hover:text-red-600 disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300"
          >
            取消订单
          </button>
        ) : (
          <p className="self-center text-sm text-zinc-500">
            已支付订单如需取消或退款，请联系管理员。
          </p>
        )}
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  );
}
