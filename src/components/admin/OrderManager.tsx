"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { safeFetch } from "@/lib/client-fetch";
import { ORDER_STATUS, type OrderStatus } from "@/lib/constants";
import { formatPrice } from "@/lib/money";
import {
  ORDER_ACTION_LABELS,
  ORDER_TRANSITIONS,
} from "@/lib/order-transitions";

type AdminOrder = {
  id: string;
  status: OrderStatus;
  originalAmount: number;
  discountRate: number;
  totalAmount: number;
  createdAtLabel: string;
  totalQuantity: number;
  user: { id: string; name: string; email: string };
};

/** 订单管理：全部订单 + 状态流转 */
export default function OrderManager({ orders }: { orders: AdminOrder[] }) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState("");
  const [error, setError] = useState("");

  async function updateStatus(order: AdminOrder, nextStatus: OrderStatus) {
    if (nextStatus === ORDER_STATUS.CANCELLED) {
      const confirmed = window.confirm(
        "取消订单会回补库存；已支付订单将退款并重算会员等级，确定吗？",
      );
      if (!confirmed) {
        return;
      }
    }

    setPendingId(order.id);
    setError("");

    const result = await safeFetch(`/api/admin/orders/${order.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });

    if (!result.ok) {
      setError(result.message);
      setPendingId("");
      return;
    }

    const response = result.response;

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "操作失败，请重试");
      setPendingId("");
      return;
    }

    setPendingId("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full min-w-4xl text-left text-sm">
          <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
            <tr>
              <th className="p-4 font-medium">订单号</th>
              <th className="p-4 font-medium">用户</th>
              <th className="p-4 font-medium">金额</th>
              <th className="p-4 font-medium">件数</th>
              <th className="p-4 font-medium">状态</th>
              <th className="p-4 font-medium">下单时间</th>
              <th className="p-4 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => {
              const actions = ORDER_TRANSITIONS[order.status] ?? [];

              return (
                <tr
                  key={order.id}
                  className="border-b border-zinc-100 last:border-0 dark:border-zinc-800"
                >
                  <td className="p-4 font-mono text-xs">{order.id}</td>
                  <td className="p-4">
                    <p className="font-medium">{order.user.name}</p>
                    <p className="text-xs text-zinc-500">{order.user.email}</p>
                  </td>
                  <td className="p-4">{formatPrice(order.totalAmount)}</td>
                  <td className="p-4">{order.totalQuantity}</td>
                  <td className="p-4">
                    <OrderStatusBadge status={order.status} />
                  </td>
                  <td className="p-4 text-xs text-zinc-500">
                    {order.createdAtLabel}
                  </td>
                  <td className="p-4">
                    {actions.length === 0 ? (
                      <span className="text-xs text-zinc-400">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {actions.map((nextStatus) => (
                          <button
                            key={nextStatus}
                            type="button"
                            onClick={() => updateStatus(order, nextStatus)}
                            disabled={pendingId === order.id}
                            className={
                              nextStatus === ORDER_STATUS.CANCELLED
                                ? "rounded-lg border border-zinc-300 px-3 py-1.5 text-xs text-zinc-600 transition hover:border-red-400 hover:text-red-600 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
                                : "rounded-lg bg-brand px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-dark disabled:opacity-50"
                            }
                          >
                            {ORDER_ACTION_LABELS[nextStatus]}
                          </button>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {orders.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">暂无订单</p>
        ) : null}
      </div>
    </div>
  );
}
