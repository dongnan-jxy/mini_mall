import Link from "next/link";
import LogoutButton from "@/components/shop/LogoutButton";
import { getCurrentUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { ROLE } from "@/lib/constants";

/** 全站头部：登录状态与购物车数量 */
export default async function Header() {
  const user = await getCurrentUser();
  const cartCount = user ? (await getCart(user.id)).totalQuantity : 0;

  return (
    <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-black/80">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-xl font-bold text-brand">
          Mini Mall
        </Link>

        <nav className="flex items-center gap-4 text-sm">
          <Link
            href="/cart"
            className="relative rounded-lg px-3 py-1.5 text-zinc-600 transition hover:text-brand dark:text-zinc-300"
          >
            购物车
            {cartCount > 0 ? (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1 text-xs text-white">
                {cartCount}
              </span>
            ) : null}
          </Link>

          {user ? (
            <>
              {user.role === ROLE.ADMIN ? (
                <Link
                  href="/admin"
                  className="text-zinc-600 transition hover:text-brand dark:text-zinc-300"
                >
                  后台管理
                </Link>
              ) : null}
              <span className="text-zinc-600 dark:text-zinc-300">
                {user.name}
              </span>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-zinc-600 transition hover:text-brand dark:text-zinc-300"
              >
                登录
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-brand px-3 py-1.5 text-white transition hover:bg-brand-dark"
              >
                注册
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
