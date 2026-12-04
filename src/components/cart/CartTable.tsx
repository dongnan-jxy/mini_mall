"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { CartView } from "@/lib/cart";
import { safeFetch } from "@/lib/client-fetch";
import { formatPrice } from "@/lib/money";

type CartItem = CartView["items"][number];

/** 购物车表格：修改数量与删除 */
export default function CartTable({
  items,
  subtotal,
  totalQuantity,
}: {
  items: CartItem[];
  subtotal: number;
  totalQuantity: number;
}) {
  const router = useRouter();
  const [pendingId, setPendingId] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function changeQuantity(item: CartItem, quantity: number) {
    setPendingId(item.id);
    setError("");

    const result = await safeFetch(`/api/cart/${item.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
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

  async function removeItem(item: CartItem) {
    setPendingId(item.id);
    setError("");

    const result = await safeFetch(`/api/cart/${item.id}`, {
      method: "DELETE",
    });

    if (!result.ok) {
      setError(result.message);
      setPendingId("");
      return;
    }

    const response = result.response;

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "删除失败，请重试");
      setPendingId("");
      return;
    }

    setPendingId("");
    router.refresh();
  }

  async function submitOrder() {
    setSubmitting(true);
    setError("");

    const result = await safeFetch("/api/orders", { method: "POST" });

    if (!result.ok) {
      setError(result.message);
      setSubmitting(false);
      return;
    }

    const response = result.response;

    if (response.status === 401) {
      router.push("/login?next=/cart");
      return;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "提交订单失败，请重试");
      setSubmitting(false);
      return;
    }

    const body = (await response.json()) as { order: { id: string } };
    router.push(`/orders/${body.order.id}`);
  }

  const buttonClass =
    "flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 text-sm transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700";

  return (
    <div className="mt-6 space-y-4">
      {items.map((item) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center gap-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
        >
          <Link
            href={`/products/${item.product.id}`}
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-rose-100 to-amber-100 text-xl font-bold text-brand dark:from-rose-950 dark:to-amber-950"
          >
            {item.product.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={item.product.imageUrl}
                alt={item.product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              item.product.name.slice(0, 1)
            )}
          </Link>

          <div className="min-w-32 flex-1">
            <Link
              href={`/products/${item.product.id}`}
              className="font-medium hover:text-brand"
            >
              {item.product.name}
            </Link>
            <p className="mt-1 text-sm text-zinc-500">
              {formatPrice(item.product.price)} / 件
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeQuantity(item, item.quantity - 1)}
              disabled={item.quantity <= 1 || pendingId === item.id}
              className={buttonClass}
              aria-label="减少数量"
            >
              −
            </button>
            <span className="w-8 text-center text-sm">{item.quantity}</span>
            <button
              type="button"
              onClick={() => changeQuantity(item, item.quantity + 1)}
              disabled={
                item.quantity >= item.product.stock || pendingId === item.id
              }
              className={buttonClass}
              aria-label="增加数量"
            >
              ＋
            </button>
          </div>

          <span className="w-24 text-right font-semibold text-brand">
            {formatPrice(item.lineTotal)}
          </span>

          <button
            type="button"
            onClick={() => removeItem(item)}
            disabled={pendingId === item.id}
            className="text-sm text-zinc-500 transition hover:text-red-600 disabled:opacity-40"
          >
            删除
          </button>
        </div>
      ))}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-brand-light p-4 dark:bg-zinc-900">
        <span className="text-sm text-zinc-600 dark:text-zinc-300">
          共 {totalQuantity} 件商品
        </span>
        <div className="flex items-center gap-4">
          <span className="text-xl font-semibold text-brand">
            合计 {formatPrice(subtotal)}
          </span>
          <button
            type="button"
            onClick={submitOrder}
            disabled={submitting}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
          >
            {submitting ? "提交中..." : "提交订单"}
          </button>
        </div>
      </div>

      <p className="text-xs text-zinc-500">
        会员折扣将在提交订单时计算
      </p>
    </div>
  );
}
