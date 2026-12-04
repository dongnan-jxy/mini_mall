import Link from "next/link";
import type { Category, Product } from "@prisma/client";
import { formatPrice } from "@/lib/money";

/** 商品卡片：无图时展示渐变占位 */
export default function ProductCard({
  product,
}: {
  product: Product & { category: Category };
}) {
  return (
    <Link
      href={`/products/${product.id}`}
      className="group overflow-hidden rounded-2xl border border-zinc-200 bg-white transition hover:-translate-y-0.5 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-950"
    >
      <div className="aspect-[4/3] w-full overflow-hidden bg-zinc-100 dark:bg-zinc-900">
        {product.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 text-5xl font-bold text-brand dark:from-rose-950 dark:via-zinc-900 dark:to-amber-950">
            {product.name.slice(0, 1)}
          </div>
        )}
      </div>

      <div className="p-4">
        <p className="text-xs text-zinc-500">{product.category.name}</p>
        <h3 className="mt-1 truncate font-medium">{product.name}</h3>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-lg font-semibold text-brand">
            {formatPrice(product.price)}
          </span>
          <span className="text-xs text-zinc-500">库存 {product.stock}</span>
        </div>
      </div>
    </Link>
  );
}
