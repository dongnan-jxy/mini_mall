from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import quote

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.models import ProductCard

logger = logging.getLogger(__name__)

PRODUCT_ID_PATTERN = r"^[A-Za-z0-9_-]{1,64}$"
CATEGORY_PATTERN = r"^[a-z0-9-]{1,50}$"

SERVICE_ERROR = "商品服务暂时不可用"
AUTH_ERROR = "登录已过期，请重新登录"
MAX_PRODUCT_CARDS = 6


class _EmptyArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")


class SearchProductsArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    query: str | None = Field(default=None, max_length=100)
    category: str | None = Field(default=None, pattern=CATEGORY_PATTERN)
    max_price_yuan: int | None = Field(default=None, ge=0, le=10_000_000)
    limit: int = Field(default=6, ge=1, le=9)


class GetProductDetailArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: str = Field(pattern=PRODUCT_ID_PATTERN)


class AddToCartArgs(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: str = Field(pattern=PRODUCT_ID_PATTERN)
    quantity: int = Field(ge=1, le=99)


_ARG_MODELS: dict[str, type[BaseModel]] = {
    "list_categories": _EmptyArgs,
    "search_products": SearchProductsArgs,
    "get_product_detail": GetProductDetailArgs,
    "get_cart": _EmptyArgs,
    "add_to_cart": AddToCartArgs,
}

TOOL_SCHEMAS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "list_categories",
            "description": "列出全部商品分类及其商品数量。不确定分类 slug 时先调用。",
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_products",
            "description": (
                "按关键词、分类和预算搜索商品。搜索仅匹配商品名称，"
                "最多返回 9 条；价格单位为元。"
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {
                        "type": "string",
                        "maxLength": 100,
                        "description": "商品名称关键词，可省略",
                    },
                    "category": {
                        "type": "string",
                        "maxLength": 50,
                        "description": (
                            "分类 slug，例如 digital；不确定时先调用 list_categories"
                        ),
                    },
                    "max_price_yuan": {
                        "type": "integer",
                        "minimum": 0,
                        "maximum": 10_000_000,
                        "description": "最高价格（元），可省略",
                    },
                    "limit": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 9,
                        "description": "返回条数，默认 6",
                    },
                },
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_product_detail",
            "description": "查询单个商品的名称、价格、库存和描述。",
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "string",
                        "description": "商品 ID，必须来自 search_products 的结果",
                    }
                },
                "required": ["product_id"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_cart",
            "description": "查看当前登录用户的购物车内容与合计金额。",
            "parameters": {
                "type": "object",
                "properties": {},
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "add_to_cart",
            "description": (
                "把指定商品加入当前登录用户的购物车。"
                "只有用户明确要求时调用；数量 1–99。"
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "product_id": {
                        "type": "string",
                        "description": "商品 ID，必须来自搜索结果",
                    },
                    "quantity": {
                        "type": "integer",
                        "minimum": 1,
                        "maximum": 99,
                        "description": "加购数量",
                    },
                },
                "required": ["product_id", "quantity"],
                "additionalProperties": False,
            },
        },
    },
]


def _yuan(cents: int) -> str:
    sign = "-" if cents < 0 else ""
    absolute = abs(cents)
    return f"{sign}{absolute // 100}.{absolute % 100:02d}"


def _truncate(text: str, limit: int) -> str:
    if len(text) <= limit:
        return text
    return text[:limit] + "…"


def _error(message: str) -> str:
    return json.dumps({"error": message}, ensure_ascii=False)


def _data(payload: object) -> str:
    return json.dumps({"data": payload}, ensure_ascii=False)


def _product_payload(product: dict[str, Any], description_limit: int) -> dict[str, Any]:
    price = product.get("price")
    stock = product.get("stock")
    category = product.get("category")
    category_name = category.get("name") if isinstance(category, dict) else None
    price_value = price if isinstance(price, int) else 0

    return {
        "id": product.get("id"),
        "name": product.get("name"),
        "price": price_value,
        "priceYuan": _yuan(price_value),
        "stock": stock if isinstance(stock, int) else 0,
        "category": category_name,
        "description": _truncate(str(product.get("description") or ""), description_limit),
    }


@dataclass
class ToolContext:
    """一次对话内的工具副作用收集器。"""

    cookie: str
    products: dict[str, ProductCard] = field(default_factory=dict)
    cart_changed: bool = False

    def collect(self, product: dict[str, Any]) -> None:
        product_id = product.get("id")
        name = product.get("name")
        price = product.get("price")
        stock = product.get("stock")

        if not isinstance(product_id, str) or not isinstance(name, str):
            return
        if not isinstance(price, int) or not isinstance(stock, int):
            return
        if product_id in self.products or len(self.products) >= MAX_PRODUCT_CARDS:
            return

        image_url = product.get("imageUrl")
        self.products[product_id] = ProductCard(
            id=product_id,
            name=name,
            price=price,
            image_url=image_url if isinstance(image_url, str) else None,
            stock=stock,
        )


class MiniMallClient:
    """通过现有 REST 接口访问 Mini Mall，不直接访问数据库。"""

    def __init__(self, http: httpx.AsyncClient, cookie: str):
        self._http = http
        self._cookie = cookie

    async def request(
        self,
        method: str,
        path: str,
        **kwargs: Any,
    ) -> tuple[int | None, object | None, str | None]:
        try:
            response = await self._http.request(
                method,
                path,
                headers={"Cookie": self._cookie},
                **kwargs,
            )
        except httpx.HTTPError:
            return None, None, SERVICE_ERROR

        try:
            data: object = response.json()
        except ValueError:
            data = None

        return response.status_code, data, None


def _upstream_error(status: int | None, data: object) -> str:
    if status == 401:
        return AUTH_ERROR
    if isinstance(data, dict):
        message = data.get("error")
        if isinstance(message, str) and message.strip():
            return message.strip()
    return SERVICE_ERROR


async def _list_categories(client: MiniMallClient) -> str:
    status, data, error = await client.request("GET", "/api/categories")
    if error:
        return _error(error)
    if status != 200 or not isinstance(data, list):
        return _error(_upstream_error(status, data))

    categories = [
        {
            "name": item.get("name"),
            "slug": item.get("slug"),
            "productCount": item.get("productCount", 0),
        }
        for item in data
        if isinstance(item, dict)
    ]
    return _data({"categories": categories})


async def _search_products(
    client: MiniMallClient,
    args: SearchProductsArgs,
    ctx: ToolContext,
) -> str:
    params: dict[str, object] = {}
    if args.query:
        params["search"] = args.query
    if args.category:
        params["category"] = args.category

    candidates: list[dict[str, Any]] = []
    for page in (1, 2):
        status, data, error = await client.request(
            "GET", "/api/products", params={**params, "page": page}
        )
        if error:
            return _error(error)
        if status != 200 or not isinstance(data, dict):
            return _error(_upstream_error(status, data))

        items = data.get("items")
        if isinstance(items, list):
            candidates.extend(item for item in items if isinstance(item, dict))

        total_pages = data.get("totalPages")
        if not isinstance(total_pages, int) or page >= total_pages:
            break

    if args.max_price_yuan is not None:
        max_cents = args.max_price_yuan * 100
        candidates = [
            item
            for item in candidates
            if isinstance(item.get("price"), int) and item["price"] <= max_cents
        ]

    unique: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in candidates:
        product_id = item.get("id")
        if isinstance(product_id, str) and product_id not in seen:
            seen.add(product_id)
            unique.append(item)

    selected = unique[: args.limit]
    for item in selected:
        ctx.collect(item)

    return _data(
        {
            "products": [_product_payload(item, 120) for item in selected],
            "count": len(selected),
            "matched": len(unique),
        }
    )


async def _get_product_detail(
    client: MiniMallClient,
    args: GetProductDetailArgs,
    ctx: ToolContext,
) -> str:
    # 参数已由正则校验，再 quote 一次作为纵深防御
    path = f"/api/products/{quote(args.product_id, safe='')}"
    status, data, error = await client.request("GET", path)
    if error:
        return _error(error)
    if status == 404:
        return _error("商品不存在")
    if status != 200 or not isinstance(data, dict):
        return _error(_upstream_error(status, data))

    ctx.collect(data)
    return _data({"product": _product_payload(data, 300)})


async def _get_cart(client: MiniMallClient) -> str:
    status, data, error = await client.request("GET", "/api/cart")
    if error:
        return _error(error)
    if status != 200 or not isinstance(data, dict):
        return _error(_upstream_error(status, data))

    items: list[dict[str, Any]] = []
    raw_items = data.get("items")
    if isinstance(raw_items, list):
        for item in raw_items:
            if not isinstance(item, dict):
                continue
            product = item.get("product")
            product = product if isinstance(product, dict) else {}
            price = product.get("price")
            line_total = item.get("lineTotal")
            price_value = price if isinstance(price, int) else 0
            line_value = line_total if isinstance(line_total, int) else 0
            items.append(
                {
                    "productId": product.get("id"),
                    "name": product.get("name"),
                    "price": price_value,
                    "priceYuan": _yuan(price_value),
                    "quantity": item.get("quantity"),
                    "lineTotal": line_value,
                    "lineTotalYuan": _yuan(line_value),
                }
            )

    subtotal = data.get("subtotal")
    subtotal_value = subtotal if isinstance(subtotal, int) else 0
    return _data(
        {
            "items": items,
            "totalQuantity": data.get("totalQuantity", 0),
            "subtotal": subtotal_value,
            "subtotalYuan": _yuan(subtotal_value),
        }
    )


async def _add_to_cart(
    client: MiniMallClient,
    args: AddToCartArgs,
    ctx: ToolContext,
) -> str:
    status, data, error = await client.request(
        "POST",
        "/api/cart",
        json={"productId": args.product_id, "quantity": args.quantity},
    )
    if error:
        return _error(error)
    if status == 401:
        return _error(AUTH_ERROR)
    if status == 404:
        return _error("商品不存在")
    if status == 409:
        message = "库存不足"
        if isinstance(data, dict) and isinstance(data.get("error"), str):
            message = data["error"]
        return _error(message)
    if status != 200:
        return _error(_upstream_error(status, data))

    ctx.cart_changed = True
    return _data(
        {"ok": True, "productId": args.product_id, "quantity": args.quantity}
    )


async def execute_tool(
    name: str,
    raw_arguments: str,
    client: MiniMallClient,
    ctx: ToolContext,
) -> str:
    """执行一次工具调用；任何失败都转成 tool message，不中断循环。"""
    model = _ARG_MODELS.get(name)
    if model is None:
        return _error("unknown_tool")

    try:
        args = model.model_validate_json(raw_arguments or "{}")
    except ValidationError:
        return _error("invalid_arguments")

    try:
        if name == "list_categories":
            return await _list_categories(client)
        if name == "get_cart":
            return await _get_cart(client)
        if name == "search_products":
            return await _search_products(client, args, ctx)  # type: ignore[arg-type]
        if name == "get_product_detail":
            return await _get_product_detail(client, args, ctx)  # type: ignore[arg-type]
        if name == "add_to_cart":
            return await _add_to_cart(client, args, ctx)  # type: ignore[arg-type]
        return _error("unknown_tool")
    except Exception as exc:  # noqa: BLE001 - 工具错误必须回给模型
        logger.warning("tool %s failed: %s", name, type(exc).__name__)
        return _error("工具执行失败")
