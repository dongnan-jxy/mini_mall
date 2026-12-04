import Link from "next/link";
import { redirect } from "next/navigation";
import CartTable from "@/components/cart/CartTable";
import { getCurrentUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";

/** 购物车页：仅登录用户可访问 */
export default async function CartPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/cart");
  }

  const cart = await getCart(user.id);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8">
      <h1 className="text-2xl font-bold">购物车</h1>

      {cart.items.length === 0 ? (
        <div className="py-20 text-center text-zinc-500">
          购物车还是空的
          <div className="mt-4">
            <Link href="/" className="text-brand hover:underline">
              去逛逛
            </Link>
          </div>
        </div>
      ) : (
        <CartTable
          items={cart.items}
          subtotal={cart.subtotal}
          totalQuantity={cart.totalQuantity}
        />
      )}
    </div>
  );
}
