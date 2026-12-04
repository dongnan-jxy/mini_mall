"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { safeFetch } from "@/lib/client-fetch";

type Category = {
  id: string;
  name: string;
  slug: string;
  productCount: number;
};

/** 分类管理：列表 + 新增表单 + 删除 */
export default function CategoryManager({
  categories,
}: {
  categories: Category[];
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const result = await safeFetch("/api/admin/categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, slug }),
    });

    if (!result.ok) {
      setError(result.message);
      setSaving(false);
      return;
    }

    const response = result.response;

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "保存失败，请重试");
      setSaving(false);
      return;
    }

    setSaving(false);
    setName("");
    setSlug("");
    router.refresh();
  }

  async function remove(category: Category) {
    if (!window.confirm(`确定删除分类「${category.name}」吗？`)) {
      return;
    }

    setError("");
    const result = await safeFetch(`/api/admin/categories/${category.id}`, {
      method: "DELETE",
    });

    if (!result.ok) {
      setError(result.message);
      return;
    }

    const response = result.response;

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      setError(body?.error ?? "删除失败，请重试");
      return;
    }

    router.refresh();
  }

  const inputClass =
    "h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm outline-none transition focus:border-brand dark:border-zinc-700 dark:bg-zinc-900";

  return (
    <div className="space-y-8">
      <form
        onSubmit={submit}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
      >
        <h2 className="text-lg font-semibold">新增分类</h2>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              分类名称
            </span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
              className={inputClass}
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              slug（小写字母、数字、连字符）
            </span>
            <input
              value={slug}
              onChange={(event) => setSlug(event.target.value)}
              placeholder="例如 home-appliance"
              required
              className={inputClass}
            />
          </label>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
        >
          {saving ? "保存中..." : "新增分类"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full min-w-xl text-left text-sm">
          <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
            <tr>
              <th className="p-4 font-medium">名称</th>
              <th className="p-4 font-medium">slug</th>
              <th className="p-4 font-medium">商品数</th>
              <th className="p-4 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category) => (
              <tr
                key={category.id}
                className="border-b border-zinc-100 last:border-0 dark:border-zinc-800"
              >
                <td className="p-4 font-medium">{category.name}</td>
                <td className="p-4 font-mono text-xs text-zinc-500">
                  {category.slug}
                </td>
                <td className="p-4">{category.productCount}</td>
                <td className="p-4">
                  <div className="flex gap-3">
                    <Link
                      href={`/admin/products?category=${category.id}`}
                      className="text-brand hover:underline"
                    >
                      查看商品
                    </Link>
                    <button
                      type="button"
                      onClick={() => remove(category)}
                      disabled={category.productCount > 0}
                      title={
                        category.productCount > 0
                          ? "分类下仍有商品，无法删除"
                          : undefined
                      }
                      className="text-red-600 hover:underline disabled:cursor-not-allowed disabled:text-zinc-400 disabled:no-underline"
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {categories.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">
            暂无分类
          </p>
        ) : null}
      </div>
    </div>
  );
}
