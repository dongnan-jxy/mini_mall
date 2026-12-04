"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import { safeFetch } from "@/lib/client-fetch";
import { formatPrice } from "@/lib/money";

type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  imageUrl: string | null;
  categoryId: string;
  category: { id: string; name: string };
};

type CategoryOption = { id: string; name: string };

const EMPTY_FORM = {
  name: "",
  description: "",
  priceYuan: "",
  stock: "0",
  categoryId: "",
  imageUrl: "",
};

/** 商品管理：表格 + 新增/编辑表单 */
export default function ProductManager({
  products,
  categories,
  defaultCategoryId,
}: {
  products: Product[];
  categories: CategoryOption[];
  defaultCategoryId?: string;
}) {
  const router = useRouter();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(() => ({
    ...EMPTY_FORM,
    categoryId: defaultCategoryId ?? categories[0]?.id ?? "",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function resetForm() {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: defaultCategoryId ?? categories[0]?.id ?? "",
    });
  }

  function startEdit(product: Product) {
    setEditingId(product.id);
    setForm({
      name: product.name,
      description: product.description,
      priceYuan: String(product.price / 100),
      stock: String(product.stock),
      categoryId: product.categoryId,
      imageUrl: product.imageUrl ?? "",
    });
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");

    const payload = {
      name: form.name,
      description: form.description,
      price: Math.round(Number(form.priceYuan) * 100),
      stock: Number(form.stock),
      categoryId: form.categoryId,
      imageUrl: form.imageUrl,
    };

    const result = await safeFetch(
      editingId ? `/api/admin/products/${editingId}` : "/api/admin/products",
      {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );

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
    resetForm();
    router.refresh();
  }

  async function remove(product: Product) {
    if (
      !window.confirm(
        `确定删除商品「${product.name}」吗？该商品也会从用户购物车中移除。`,
      )
    ) {
      return;
    }

    setError("");
    const result = await safeFetch(`/api/admin/products/${product.id}`, {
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
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {editingId ? "编辑商品" : "新增商品"}
          </h2>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm text-zinc-500 hover:text-brand"
            >
              取消编辑
            </button>
          ) : null}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="block text-sm">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              商品名称
            </span>
            <input
              value={form.name}
              onChange={(event) =>
                setForm({ ...form, name: event.target.value })
              }
              required
              className={inputClass}
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              分类
            </span>
            <select
              value={form.categoryId}
              onChange={(event) =>
                setForm({ ...form, categoryId: event.target.value })
              }
              required
              className={inputClass}
            >
              {categories.length === 0 ? (
                <option value="">请先创建分类</option>
              ) : null}
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              价格（元）
            </span>
            <input
              type="number"
              min="0"
              step="0.01"
              value={form.priceYuan}
              onChange={(event) =>
                setForm({ ...form, priceYuan: event.target.value })
              }
              required
              className={inputClass}
            />
          </label>

          <label className="block text-sm">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              库存
            </span>
            <input
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(event) =>
                setForm({ ...form, stock: event.target.value })
              }
              required
              className={inputClass}
            />
          </label>

          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              图片地址（可选）
            </span>
            <input
              value={form.imageUrl}
              onChange={(event) =>
                setForm({ ...form, imageUrl: event.target.value })
              }
              placeholder="/images/products/xxx.svg"
              className={inputClass}
            />
          </label>

          <label className="block text-sm md:col-span-2">
            <span className="mb-1 block text-zinc-600 dark:text-zinc-300">
              商品描述
            </span>
            <textarea
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              required
              rows={3}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm outline-none transition focus:border-brand dark:border-zinc-700 dark:bg-zinc-900"
            />
          </label>
        </div>

        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-medium text-white transition hover:bg-brand-dark disabled:opacity-60"
        >
          {saving ? "保存中..." : editingId ? "保存修改" : "新增商品"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <table className="w-full min-w-2xl text-left text-sm">
          <thead className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800">
            <tr>
              <th className="p-4 font-medium">商品</th>
              <th className="p-4 font-medium">分类</th>
              <th className="p-4 font-medium">价格</th>
              <th className="p-4 font-medium">库存</th>
              <th className="p-4 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr
                key={product.id}
                className="border-b border-zinc-100 last:border-0 dark:border-zinc-800"
              >
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    {product.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="h-10 w-10 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-light font-semibold text-brand">
                        {product.name.slice(0, 1)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="truncate text-xs text-zinc-500">
                        {product.description}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="p-4 text-zinc-600 dark:text-zinc-300">
                  {product.category.name}
                </td>
                <td className="p-4">{formatPrice(product.price)}</td>
                <td className="p-4">{product.stock}</td>
                <td className="p-4">
                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => startEdit(product)}
                      className="text-brand hover:underline"
                    >
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(product)}
                      className="text-red-600 hover:underline"
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {products.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">
            暂无商品
          </p>
        ) : null}
      </div>
    </div>
  );
}
