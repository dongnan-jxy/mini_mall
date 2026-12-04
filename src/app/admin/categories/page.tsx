import AdminPagination from "@/components/admin/AdminPagination";
import CategoryManager from "@/components/admin/CategoryManager";
import { ADMIN_PAGE_SIZE } from "@/lib/constants";
import { prisma } from "@/lib/db";

/** 分类管理页 */
export default async function AdminCategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const total = await prisma.category.count();
  const totalPages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  const currentPage = Math.min(
    Math.max(1, Number(page) || 1),
    totalPages,
  );

  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    skip: (currentPage - 1) * ADMIN_PAGE_SIZE,
    take: ADMIN_PAGE_SIZE,
    select: {
      id: true,
      name: true,
      slug: true,
      _count: { select: { products: true } },
    },
  });

  return (
    <>
      <CategoryManager
        categories={categories.map((category) => ({
          id: category.id,
          name: category.name,
          slug: category.slug,
          productCount: category._count.products,
        }))}
      />
      <AdminPagination
        page={currentPage}
        totalPages={totalPages}
        basePath="/admin/categories"
      />
    </>
  );
}
