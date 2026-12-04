import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/lib/auth";
import { ROLE } from "@/lib/constants";

/** 后台布局：数据库角色二次校验 + 导航 */
export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/admin");
  }
  if (user.role !== ROLE.ADMIN) {
    redirect("/");
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h1 className="text-2xl font-bold">后台管理</h1>
        <nav className="flex flex-wrap items-center gap-4 text-sm">
          <Link
            href="/admin/products"
            className="text-zinc-600 transition hover:text-brand dark:text-zinc-300"
          >
            商品
          </Link>
          <Link
            href="/admin/categories"
            className="text-zinc-600 transition hover:text-brand dark:text-zinc-300"
          >
            分类
          </Link>
          <Link
            href="/admin/orders"
            className="text-zinc-600 transition hover:text-brand dark:text-zinc-300"
          >
            订单
          </Link>
          <Link
            href="/"
            className="text-zinc-500 transition hover:text-brand"
          >
            返回商城
          </Link>
        </nav>
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
