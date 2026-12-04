from __future__ import annotations

import asyncio
import json
from typing import Any, Callable

import httpx

from app.tools import MiniMallClient, ToolContext, execute_tool


def product(
    product_id: str = "p1",
    name: str = "降噪耳机",
    price: int = 29900,
    stock: int = 5,
    image_url: str | None = "/images/a.svg",
) -> dict[str, Any]:
    return {
        "id": product_id,
        "name": name,
        "description": "适合通勤的降噪耳机",
        "price": price,
        "imageUrl": image_url,
        "stock": stock,
        "category": {"id": "c1", "name": "数码", "slug": "digital"},
    }


def run_tool(
    name: str,
    arguments: dict[str, Any] | str,
    handler: Callable[[httpx.Request], httpx.Response],
) -> tuple[str, list[httpx.Request], ToolContext]:
    requests: list[httpx.Request] = []

    def recording_handler(request: httpx.Request) -> httpx.Response:
        requests.append(request)
        return handler(request)

    async def scenario() -> tuple[str, ToolContext]:
        transport = httpx.MockTransport(recording_handler)
        async with httpx.AsyncClient(
            base_url="http://mall.test",
            transport=transport,
            trust_env=False,
        ) as http:
            client = MiniMallClient(http, "minimall_session=t")
            ctx = ToolContext(cookie="minimall_session=t")
            raw = arguments if isinstance(arguments, str) else json.dumps(arguments)
            result = await execute_tool(name, raw, client, ctx)
            return result, ctx

    result, ctx = asyncio.run(scenario())
    return result, requests, ctx


def test_search_products_aggregates_pages_and_filters():
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.params.get("page") == "1":
            return httpx.Response(
                200,
                json={
                    "items": [
                        product("p1", price=10000, stock=3),
                        product("p2", price=60000, stock=2),
                    ],
                    "totalPages": 2,
                },
            )
        return httpx.Response(
            200,
            json={"items": [product("p3", price=20000, stock=0)], "totalPages": 2},
        )

    result, requests, ctx = run_tool(
        "search_products",
        {"query": "耳机", "category": "digital", "max_price_yuan": 300, "limit": 9},
        handler,
    )

    payload = json.loads(result)
    assert [item["id"] for item in payload["data"]["products"]] == ["p1", "p3"]
    assert payload["data"]["matched"] == 2
    assert payload["data"]["products"][0]["priceYuan"] == "100.00"
    assert [card.id for card in ctx.products.values()] == ["p1", "p3"]

    assert requests[0].headers["cookie"] == "minimall_session=t"
    assert requests[0].url.params["search"] == "耳机"
    assert requests[0].url.params["category"] == "digital"
    assert requests[1].url.params["page"] == "2"


def test_search_products_respects_limit():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "items": [product("p1"), product("p2"), product("p3")],
                "totalPages": 1,
            },
        )

    result, _, ctx = run_tool("search_products", {"limit": 1}, handler)

    payload = json.loads(result)
    assert [item["id"] for item in payload["data"]["products"]] == ["p1"]
    assert list(ctx.products) == ["p1"]


def test_search_rejects_invalid_category_without_request():
    result, requests, _ = run_tool(
        "search_products",
        {"category": "../admin"},
        lambda request: httpx.Response(200, json={}),
    )

    assert json.loads(result) == {"error": "invalid_arguments"}
    assert requests == []


def test_product_detail_rejects_path_injection_without_request():
    result, requests, _ = run_tool(
        "get_product_detail",
        {"product_id": "../admin/products"},
        lambda request: httpx.Response(200, json={}),
    )

    assert json.loads(result) == {"error": "invalid_arguments"}
    assert requests == []


def test_product_detail_returns_product_and_collects_card():
    result, requests, ctx = run_tool(
        "get_product_detail",
        {"product_id": "prod_1"},
        lambda request: httpx.Response(200, json=product("prod_1")),
    )

    payload = json.loads(result)
    assert payload["data"]["product"]["id"] == "prod_1"
    assert payload["data"]["product"]["priceYuan"] == "299.00"
    assert requests[0].url.path == "/api/products/prod_1"
    assert ctx.products["prod_1"].name == "降噪耳机"


def test_add_to_cart_success_sets_flag():
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.method == "POST"
        assert json.loads(request.content) == {"productId": "p1", "quantity": 2}
        return httpx.Response(200, json={"ok": True})

    result, _, ctx = run_tool(
        "add_to_cart", {"product_id": "p1", "quantity": 2}, handler
    )

    assert json.loads(result)["data"]["ok"] is True
    assert ctx.cart_changed is True


def test_add_to_cart_stock_conflict_returns_error():
    result, _, ctx = run_tool(
        "add_to_cart",
        {"product_id": "p1", "quantity": 99},
        lambda request: httpx.Response(409, json={"error": "库存不足"}),
    )

    assert json.loads(result) == {"error": "库存不足"}
    assert ctx.cart_changed is False


def test_add_to_cart_expired_session_returns_login_error():
    result, _, _ = run_tool(
        "add_to_cart",
        {"product_id": "p1", "quantity": 1},
        lambda request: httpx.Response(401, json={"error": "未登录"}),
    )

    assert json.loads(result) == {"error": "登录已过期，请重新登录"}


def test_get_cart_maps_summary():
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/api/cart"
        return httpx.Response(
            200,
            json={
                "items": [
                    {
                        "id": "ci1",
                        "quantity": 2,
                        "lineTotal": 59800,
                        "product": {
                            "id": "p1",
                            "name": "耳机",
                            "price": 29900,
                            "stock": 5,
                            "imageUrl": None,
                        },
                    }
                ],
                "totalQuantity": 2,
                "subtotal": 59800,
            },
        )

    result, _, _ = run_tool("get_cart", {}, handler)

    payload = json.loads(result)["data"]
    assert payload["totalQuantity"] == 2
    assert payload["subtotalYuan"] == "598.00"
    assert payload["items"][0]["lineTotalYuan"] == "598.00"


def test_list_categories():
    result, _, _ = run_tool(
        "list_categories",
        {},
        lambda request: httpx.Response(
            200,
            json=[
                {"id": "c1", "name": "数码", "slug": "digital", "productCount": 4}
            ],
        ),
    )

    payload = json.loads(result)["data"]
    assert payload["categories"] == [
        {"name": "数码", "slug": "digital", "productCount": 4}
    ]


def test_unknown_tool_returns_error():
    result, requests, _ = run_tool(
        "delete_everything",
        {},
        lambda request: httpx.Response(200, json={}),
    )

    assert json.loads(result) == {"error": "unknown_tool"}
    assert requests == []


def test_network_error_returns_service_error():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("boom", request=request)

    result, _, _ = run_tool("list_categories", {}, handler)

    assert json.loads(result) == {"error": "商品服务暂时不可用"}


def test_malformed_arguments_return_error():
    result, requests, _ = run_tool(
        "search_products",
        "{not-json",
        lambda request: httpx.Response(200, json={}),
    )

    assert json.loads(result) == {"error": "invalid_arguments"}
    assert requests == []
