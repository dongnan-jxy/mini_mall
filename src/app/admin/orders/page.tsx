import Link from "next/link";
import AdminPagination from "@/components/admin/AdminPagination";
import OrderManager from "@/components/admin/OrderManager";
import {
  ADMIN_PAGE_SIZE,
  ORDER_STATUS,
  isOrderStatus,
} from "@/lib/constants";
import { formatDateTime } from "@/lib/datetime";
import { ORDER_STATUS_LABELS } from "@/lib/order-transitions";
import { countAllOrders, listAllOrders } from "@/lib/orders";

/** 订单管理页 */
export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; status?: string }>;
}) {
  const { page, status: statusParam } = await searchParams;
  const status = isOrderStatus(statusParam) ? statusParam : undefined;

  const total = await countAllOrders(status);
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const currentPage = Math.min(
    Math.max(1, Number(page) || 1),
    totalPages,
  );

  const orders = (
    await listAllOrders({
      skip: (currentPage - 1) * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      status,
    })
  ).map((order) => ({
    ...order,
    createdAtLabel: formatDateTime(order.createdAt),
  }));

  const filterClass = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm transition ${
      active
        ? "bg-brand text-white"
        : "border border-zinc-300 text-zinc-600 hover:border-brand hover:text-brand dark:border-zinc-700 dark:text-zinc-300"
    }`;

  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/orders" className={filterClass(!status)}>
          全部
        </Link>
        {Object.values(ORDER_STATUS).map((value) => (
          <Link
            key={value}
            href={`/admin/orders?status=${value}`}
            className={filterClass(status === value)}
          >
            {ORDER_STATUS_LABELS[value]}
          </Link>
        ))}
      </nav>

      <OrderManager orders={orders} />

      <AdminPagination
        page={currentPage}
        totalPages={totalPages}
        basePath="/admin/orders"
        status={status}
      />
    </>
  );
}
