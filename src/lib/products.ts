import type { Category, Prisma, Product } from "@prisma/client";
import { PAGE_SIZE } from "@/lib/constants";
import { prisma } from "@/lib/db";

/** 解析页码：非数字或小于 1 时回退为 1 */
export function parsePage(value: string | number | null | undefined): number {
  const page =
    typeof value === "number" ? value : Number.parseInt(value ?? "", 10);
  return Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
}

/** 根据搜索词与分类 slug 构建 Prisma 查询条件 */
export function buildProductWhere(params: {
  search?: string;
  category?: string;
}): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};
  const search = params.search?.trim();
  const category = params.category?.trim();

  if (search) {
    where.name = { contains: search };
  }
  if (category) {
    where.category = { slug: category };
  }

  return where;
}

/** 分页查询商品列表 */
export async function listProducts(params: {
  search?: string;
  category?: string;
  page?: string | number;
}): Promise<{
  items: Array<Product & { category: Category }>;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}> {
  const page = parsePage(params.page);
  const where = buildProductWhere(params);

  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      include: { category: true },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items,
    page,
    pageSize: PAGE_SIZE,
    total,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

/** 查询商品详情（包含分类） */
export async function getProductById(
  id: string,
): Promise<(Product & { category: Category }) | null> {
  return prisma.product.findUnique({
    where: { id },
    include: { category: true },
  });
}

/** 查询分类列表，附带每个分类的商品数量 */
export async function listCategoriesWithCount(): Promise<
  Array<{ id: string; name: string; slug: string; productCount: number }>
> {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { products: true } } },
  });

  return categories.map((category) => ({
    id: category.id,
    name: category.name,
    slug: category.slug,
    productCount: category._count.products,
  }));
}
