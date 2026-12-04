import Link from "next/link";

/** 构造商品列表分页链接，保留搜索与分类参数 */
export function buildPageHref(params: {
  search?: string;
  category?: string;
  page?: number;
}): string {
  const searchParams = new URLSearchParams();
  if (params.search) {
    searchParams.set("search", params.search);
  }
  if (params.category) {
    searchParams.set("category", params.category);
  }
  if (params.page && params.page > 1) {
    searchParams.set("page", String(params.page));
  }

  const query = searchParams.toString();
  return query ? `/?${query}` : "/";
}

/** 商品列表分页控件 */
export default function Pagination({
  page,
  totalPages,
  search,
  category,
}: {
  page: number;
  totalPages: number;
  search?: string;
  category?: string;
}) {
  if (totalPages <= 1) {
    return null;
  }

  const linkClass =
    "rounded-lg border border-zinc-300 px-4 py-2 text-sm transition hover:border-brand hover:text-brand dark:border-zinc-700";
  const disabledClass =
    "rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-400 dark:border-zinc-800 dark:text-zinc-600";

  return (
    <nav className="mt-10 flex items-center justify-center gap-4">
      {page > 1 ? (
        <Link
          href={buildPageHref({ search, category, page: page - 1 })}
          className={linkClass}
        >
          上一页
        </Link>
      ) : (
        <span className={disabledClass}>上一页</span>
      )}

      <span className="text-sm text-zinc-500">
        第 {page} / {totalPages} 页
      </span>

      {page < totalPages ? (
        <Link
          href={buildPageHref({ search, category, page: page + 1 })}
          className={linkClass}
        >
          下一页
        </Link>
      ) : (
        <span className={disabledClass}>下一页</span>
      )}
    </nav>
  );
}
