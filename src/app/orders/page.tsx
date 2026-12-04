import Link from "next/link";
import { redirect } from "next/navigation";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/datetime";
import { formatPrice } from "@/lib/money";
import { listOrders } from "@/lib/orders";

/** 我的订单列表 */
export default async function OrdersPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/orders");
  }

  const orders = await listOrders(user.id);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">我的订单</h1>

      {orders.length === 0 ? (
        <div className="py-20 text-center text-zinc-500">
          还没有订单
          <div className="mt-4">
            <Link href="/" className="text-brand hover:underline">
              去逛逛
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => (
            <Link
              key={order.id}
              href={`/orders/${order.id}`}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-200 bg-white p-4 transition hover:border-brand dark:border-zinc-800 dark:bg-zinc-950"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-sm">
                  订单号：{order.id}
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  {formatDateTime(order.createdAt)} · {order.totalQuantity} 件商品
                </p>
              </div>

              <div className="flex items-center gap-4">
                <OrderStatusBadge status={order.status} />
                <span className="font-semibold text-brand">
                  {formatPrice(order.totalAmount)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
