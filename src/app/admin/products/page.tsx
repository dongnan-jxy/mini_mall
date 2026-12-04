import Link from "next/link";
import AdminPagination from "@/components/admin/AdminPagination";
import ProductManager from "@/components/admin/ProductManager";
import { ADMIN_PRODUCT_PAGE_SIZE } from "@/lib/constants";
import { prisma } from "@/lib/db";

/** 商品管理页：支持按分类筛选，每页最多 5 条 */
export default async function AdminProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string }>;
}) {
  const { page, category } = await searchParams;

  const categories = await prisma.category.findMany({
    select: {
      id: true,
      name: true,
      _count: { select: { products: true } },
    },
    orderBy: { name: "asc" },
  });

  const selectedCategoryId =
    category && categories.some((item) => item.id === category)
      ? category
      : undefined;
  const where = selectedCategoryId
    ? { categoryId: selectedCategoryId }
    : undefined;

  const total = await prisma.product.count({ where });
  const totalPages = Math.max(
    1,
    Math.ceil(total / ADMIN_PRODUCT_PAGE_SIZE),
  );
  const currentPage = Math.min(
    Math.max(1, Number(page) || 1),
    totalPages,
  );

  const products = await prisma.product.findMany({
    where,
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      stock: true,
      imageUrl: true,
      categoryId: true,
      category: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
    skip: (currentPage - 1) * ADMIN_PRODUCT_PAGE_SIZE,
    take: ADMIN_PRODUCT_PAGE_SIZE,
  });

  const filterClass = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-sm transition ${
      active
        ? "bg-brand text-white"
        : "border border-zinc-300 text-zinc-600 hover:border-brand hover:text-brand dark:border-zinc-700 dark:text-zinc-300"
    }`;

  return (
    <>
      <nav className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/products" className={filterClass(!selectedCategoryId)}>
          全部
        </Link>
        {categories.map((item) => (
          <Link
            key={item.id}
            href={`/admin/products?category=${item.id}`}
            className={filterClass(selectedCategoryId === item.id)}
          >
            {item.name}（{item._count.products}）
          </Link>
        ))}
      </nav>

      <ProductManager
        products={products}
        categories={categories.map((item) => ({
          id: item.id,
          name: item.name,
        }))}
        defaultCategoryId={selectedCategoryId}
      />

      <AdminPagination
        page={currentPage}
        totalPages={totalPages}
        basePath="/admin/products"
        category={selectedCategoryId}
      />
    </>
  );
}
