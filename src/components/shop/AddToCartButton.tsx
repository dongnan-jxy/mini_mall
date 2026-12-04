"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { safeFetch } from "@/lib/client-fetch";

/** 加入购物车按钮：未登录跳转登录页，已登录调用购物车接口 */
export default function AddToCartButton({
  productId,
  stock,
}: {
  productId: string;
  stock: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleAdd() {
    setLoading(true);
    setMessage("");

    const result = await safeFetch("/api/cart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId, quantity: 1 }),
    });

    if (!result.ok) {
      setMessage(result.message);
      setLoading(false);
      return;
    }

    const response = result.response;

    if (response.status === 401) {
      router.push(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setMessage(body?.error ?? "加入购物车失败");
      setLoading(false);
      return;
    }

    setMessage("已加入购物车");
    setLoading(false);
    router.refresh();
  }

  if (stock <= 0) {
    return (
      <button
        type="button"
        disabled
        className="w-full cursor-not-allowed rounded-xl bg-zinc-200 px-6 py-3 font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
      >
        已售罄
      </button>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleAdd}
        disabled={loading}
        className="w-full rounded-xl bg-brand px-6 py-3 font-medium text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? "加入中..." : "加入购物车"}
      </button>
      {message ? (
        <p className="mt-2 text-sm text-brand">{message}</p>
      ) : null}
    </div>
  );
}
