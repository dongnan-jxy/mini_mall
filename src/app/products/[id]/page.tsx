import { notFound } from "next/navigation";
import AddToCartButton from "@/components/shop/AddToCartButton";
import { formatPrice } from "@/lib/money";
import { getProductById } from "@/lib/products";

/** 商品详情页 */
export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const product = await getProductById(id);

  if (!product) {
    notFound();
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="grid gap-8 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-2xl bg-zinc-100 dark:bg-zinc-900">
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt={product.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 text-7xl font-bold text-brand dark:from-rose-950 dark:via-zinc-900 dark:to-amber-950">
              {product.name.slice(0, 1)}
            </div>
          )}
        </div>

        <div className="flex flex-col">
          <p className="text-sm text-zinc-500">{product.category.name}</p>
          <h1 className="mt-2 text-3xl font-bold">{product.name}</h1>
          <p className="mt-4 text-3xl font-semibold text-brand">
            {formatPrice(product.price)}
          </p>
          <p className="mt-6 leading-7 text-zinc-600 dark:text-zinc-300">
            {product.description}
          </p>
          <p className="mt-4 text-sm text-zinc-500">
            库存：{product.stock} 件
          </p>

          <div className="mt-8">
            <AddToCartButton productId={product.id} stock={product.stock} />
          </div>
        </div>
      </div>
    </div>
  );
}
