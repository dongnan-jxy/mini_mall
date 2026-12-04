import Link from "next/link";

type CategoryItem = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
};

/** 构造分类切换链接，保留搜索词 */
function buildCategoryHref(
  category: string | undefined,
  search: string | undefined,
): string {
  const searchParams = new URLSearchParams();
  if (search) {
    searchParams.set("search", search);
  }
  if (category) {
    searchParams.set("category", category);
  }

  const query = searchParams.toString();
  return query ? `/?${query}` : "/";
}

/** 分类标签：全部 + 各分类 */
export default function CategoryTabs({
  categories,
  active,
  search,
}: {
  categories: CategoryItem[];
  active?: string;
  search?: string;
}) {
  const baseClass = "rounded-full border px-4 py-2 text-sm transition";
  const activeClass = "border-brand bg-brand text-white";
  const idleClass =
    "border-zinc-300 text-zinc-600 hover:border-brand hover:text-brand dark:border-zinc-700 dark:text-zinc-300";

  return (
    <div className="flex flex-wrap gap-2">
      <Link
        href={buildCategoryHref(undefined, search)}
        className={`${baseClass} ${!active ? activeClass : idleClass}`}
      >
        全部
      </Link>

      {categories.map((category) => (
        <Link
          key={category.id}
          href={buildCategoryHref(category.slug, search)}
          className={`${baseClass} ${
            active === category.slug ? activeClass : idleClass
          }`}
        >
          {category.name}（{category.productCount}）
        </Link>
      ))}
    </div>
  );
}
