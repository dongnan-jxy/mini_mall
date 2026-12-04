import Link from "next/link";
import AddToCartButton from "@/components/shop/AddToCartButton";
import type { AssistantProduct } from "@/lib/assistant";
import { formatPrice } from "@/lib/money";

/** 导购结果中的紧凑商品卡：链接与加购按钮是兄弟节点，避免按钮嵌套在链接内 */
export default function AssistantProductCard({
  product,
}: {
  product: AssistantProduct;
}) {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-2 dark:border-zinc-800 dark:bg-zinc-950">
      <div className="flex items-center gap-3">
        <Link
          href={`/products/${product.id}`}
          className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-900"
        >
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-100 to-amber-100 text-lg font-bold text-brand dark:from-rose-950 dark:to-amber-950">
              {product.name.slice(0, 1)}
            </span>
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <Link
            href={`/products/${product.id}`}
            className="line-clamp-2 text-sm font-medium hover:text-brand"
          >
            {product.name}
          </Link>
          <div className="mt-1 flex items-center justify-between">
            <span className="text-sm font-semibold text-brand">
              {formatPrice(product.price)}
            </span>
            <span className="text-xs text-zinc-500">库存 {product.stock}</span>
          </div>
        </div>
      </div>

      <div className="mt-2">
        <AddToCartButton productId={product.id} stock={product.stock} />
      </div>
    </div>
  );
}
