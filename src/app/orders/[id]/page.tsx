import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import OrderActions from "@/components/orders/OrderActions";
import OrderStatusBadge from "@/components/orders/OrderStatusBadge";
import { getCurrentUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/datetime";
import { formatPrice } from "@/lib/money";
import { getOrder } from "@/lib/orders";

/** 把万分比折扣率格式化为「9.5 折」 */
function formatDiscount(discountRate: number): string {
  const discount = discountRate / 1000;
  return `${Number.isInteger(discount) ? discount : discount.toFixed(1)} 折`;
}

/** 订单详情页（仅本人） */
export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(`/orders/${id}`)}`);
  }

  const order = await getOrder(user.id, id);
  if (!order) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">订单详情</h1>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="mt-6 space-y-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
          <p>
            订单号：
            <span className="font-mono text-zinc-800 dark:text-zinc-200">
              {order.id}
            </span>
          </p>
          <p className="mt-1">下单时间：{formatDateTime(order.createdAt)}</p>
          {order.address ? <p className="mt-1">收货地址：{order.address}</p> : null}
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-4 border-b border-zinc-100 p-4 last:border-b-0 dark:border-zinc-800"
            >
              <div className="min-w-0">
                {item.productId ? (
                  <Link
                    href={`/products/${item.productId}`}
                    className="font-medium hover:text-brand"
                  >
                    {item.productName}
                  </Link>
                ) : (
                  <span className="font-medium">{item.productName}</span>
                )}
                <p className="mt-1 text-sm text-zinc-500">
                  {formatPrice(item.unitPrice)} × {item.quantity}
                </p>
              </div>
              <span className="font-semibold">
                {formatPrice(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-brand-light p-4 text-sm dark:bg-zinc-900">
          <div className="flex justify-between">
            <span>商品原价</span>
            <span>{formatPrice(order.originalAmount)}</span>
          </div>

          {order.discountRate < 10000 ? (
            <div className="mt-2 flex justify-between text-brand">
              <span>心悦会员折扣（{formatDiscount(order.discountRate)}）</span>
              <span>
                已优惠 {formatPrice(order.originalAmount - order.totalAmount)}
              </span>
            </div>
          ) : null}

          <div className="mt-3 flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold dark:border-zinc-700">
            <span>实付金额</span>
            <span className="text-brand">
              {formatPrice(order.totalAmount)}
            </span>
          </div>
        </div>

        <OrderActions orderId={order.id} status={order.status} />

        <Link
          href="/orders"
          className="inline-block text-sm text-zinc-500 transition hover:text-brand"
        >
          ← 返回我的订单
        </Link>
      </div>
    </div>
  );
}
