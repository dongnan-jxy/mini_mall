import CategoryTabs from "@/components/shop/CategoryTabs";
import Pagination from "@/components/shop/Pagination";
import ProductCard from "@/components/shop/ProductCard";
import { listCategoriesWithCount, listProducts } from "@/lib/products";

/** 首页：商品网格 + 搜索 + 分类筛选 + 分页 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{
    search?: string;
    category?: string;
    page?: string;
  }>;
}) {
  const params = await searchParams;
  const [result, categories] = await Promise.all([
    listProducts(params),
    listCategoriesWithCount(),
  ]);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <section className="mb-8">
        <h1 className="text-2xl font-bold">发现好物</h1>
        <p className="mt-1 text-sm text-zinc-500">
          精选商品，轻松购物
        </p>

        <form action="/" method="get" className="mt-4 flex max-w-xl gap-2">
          <input
            type="search"
            name="search"
            defaultValue={params.search ?? ""}
            placeholder="搜索商品名称"
            className="h-11 flex-1 rounded-xl border border-zinc-300 bg-white px-4 text-sm outline-none transition focus:border-brand dark:border-zinc-700 dark:bg-zinc-900"
          />
          {params.category ? (
            <input type="hidden" name="category" value={params.category} />
          ) : null}
          <button
            type="submit"
            className="h-11 rounded-xl bg-brand px-5 text-sm font-medium text-white transition hover:bg-brand-dark"
          >
            搜索
          </button>
        </form>

        {params.search ? (
          <p className="mt-3 text-sm text-zinc-500">
            搜索“{params.search}”的结果
          </p>
        ) : null}
      </section>

      <CategoryTabs
        categories={categories}
        active={params.category}
        search={params.search}
      />

      {result.items.length === 0 ? (
        <div className="py-24 text-center text-zinc-500">
          没有找到相关商品
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}

      <Pagination
        page={result.page}
        totalPages={result.totalPages}
        search={params.search}
        category={params.category}
      />
    </div>
  );
}
