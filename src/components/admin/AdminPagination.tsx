import Link from "next/link";

/** 后台列表分页控件 */
export default function AdminPagination({
  page,
  totalPages,
  basePath,
  status,
  category,
}: {
  page: number;
  totalPages: number;
  basePath: string;
  status?: string;
  category?: string;
}) {
  if (totalPages <= 1) {
    return null;
  }

  const href = (target: number) => {
    const params = new URLSearchParams();
    if (status) {
      params.set("status", status);
    }
    if (category) {
      params.set("category", category);
    }
    if (target > 1) {
      params.set("page", String(target));
    }
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };
  const linkClass =
    "rounded-lg border border-zinc-300 px-4 py-2 text-sm transition hover:border-brand hover:text-brand dark:border-zinc-700";
  const disabledClass =
    "rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-400 dark:border-zinc-800 dark:text-zinc-600";

  return (
    <nav className="mt-6 flex items-center justify-center gap-4">
      {page > 1 ? (
        <Link href={href(page - 1)} className={linkClass}>
          上一页
        </Link>
      ) : (
        <span className={disabledClass}>上一页</span>
      )}

      <span className="text-sm text-zinc-500">
        第 {page} / {totalPages} 页
      </span>

      {page < totalPages ? (
        <Link href={href(page + 1)} className={linkClass}>
          下一页
        </Link>
      ) : (
        <span className={disabledClass}>下一页</span>
      )}
    </nav>
  );
}
