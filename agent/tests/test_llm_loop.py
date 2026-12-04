from __future__ import annotations

import asyncio
import json
from types import SimpleNamespace
from typing import Any, Callable

import httpx
import pytest
from openai import APITimeoutError

from app.config import Settings
from app.llm import (
    FALLBACK_REPLY,
    AgentLLMError,
    AgentRunner,
    AgentSessionError,
    AgentTimeoutError,
    AgentUpstreamError,
)
from app.models import ChatMessage


def tool_call(call_id: str, name: str, arguments: dict[str, Any] | str):
    raw = arguments if isinstance(arguments, str) else json.dumps(arguments)
    payload = {
        "id": call_id,
        "type": "function",
        "function": {"name": name, "arguments": raw},
    }
    return SimpleNamespace(
        id=call_id,
        function=SimpleNamespace(name=name, arguments=raw),
        model_dump=lambda: payload,
    )


def completion(content: str | None = None, tool_calls: list[Any] | None = None):
    message = SimpleNamespace(content=content, tool_calls=tool_calls)
    return SimpleNamespace(choices=[SimpleNamespace(message=message)])


class FakeCompletions:
    def __init__(self, responses: list[Any], delay: float = 0.0):
        self._responses = list(responses)
        self._delay = delay
        self.calls: list[dict[str, Any]] = []

    async def create(self, **kwargs: Any) -> Any:
        self.calls.append(kwargs)
        if self._delay:
            await asyncio.sleep(self._delay)
        response = self._responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


def fake_llm(completions: FakeCompletions):
    return SimpleNamespace(chat=SimpleNamespace(completions=completions))


def make_settings(**overrides: Any) -> Settings:
    values: dict[str, Any] = {
        "llm_base_url": "http://llm.test",
        "llm_api_key": "key",
        "llm_model": "model",
        "mini_mall_base_url": "http://mall.test",
        "agent_internal_secret": "secret",
        "total_budget_seconds": 5.0,
        "max_tool_rounds": 4,
        "max_tool_calls": 8,
    }
    values.update(overrides)
    return Settings(**values)


def default_handler(request: httpx.Request) -> httpx.Response:
    if request.url.path == "/api/auth/me":
        return httpx.Response(
            200,
            json={"user": {"id": "u1", "name": "小明", "memberLevel": 1}},
        )
    if request.url.path == "/api/products":
        return httpx.Response(
            200,
            json={
                "items": [
                    {
                        "id": "p1",
                        "name": "降噪耳机",
                        "description": "适合通勤",
                        "price": 29900,
                        "imageUrl": "/images/a.svg",
                        "stock": 5,
                        "category": {"name": "数码", "slug": "digital"},
                    }
                ],
                "totalPages": 1,
            },
        )
    if request.url.path == "/api/cart" and request.method == "POST":
        return httpx.Response(200, json={"ok": True})
    return httpx.Response(404, json={"error": "not found"})


def run_agent(
    responses: list[Any],
    *,
    settings: Settings | None = None,
    handler: Callable[[httpx.Request], httpx.Response] = default_handler,
    delay: float = 0.0,
):
    async def scenario():
        completions = FakeCompletions(responses, delay=delay)
        transport = httpx.MockTransport(handler)
        async with httpx.AsyncClient(
            base_url="http://mall.test",
            transport=transport,
            trust_env=False,
        ) as http:
            runner = AgentRunner(
                settings or make_settings(),
                llm_client=fake_llm(completions),
                http_client=http,
            )
            result = await runner.run(
                [ChatMessage(role="user", content="推荐耳机")],
                "minimall_session=t",
            )
            return result, completions

    return asyncio.run(scenario())


def test_executes_tool_then_answers():
    responses = [
        completion(tool_calls=[tool_call("call_1", "search_products", {"query": "耳机"})]),
        completion(content="推荐这款降噪耳机。"),
    ]

    result, completions = run_agent(responses)

    assert result.reply == "推荐这款降噪耳机。"
    assert [card.id for card in result.products] == ["p1"]
    assert result.tool_calls == ["search_products"]
    assert len(completions.calls) == 2

    messages = completions.calls[1]["messages"]
    assert "小明" in messages[0]["content"]
    tool_messages = [message for message in messages if message["role"] == "tool"]
    assert tool_messages[0]["tool_call_id"] == "call_1"
    assert "降噪耳机" in tool_messages[0]["content"]


def test_malformed_arguments_do_not_break_loop():
    responses = [
        completion(tool_calls=[tool_call("call_1", "search_products", "{bad-json")]),
        completion(content="我换个方式再找找。"),
    ]

    result, completions = run_agent(responses)

    assert result.reply == "我换个方式再找找。"
    messages = completions.calls[1]["messages"]
    tool_messages = [message for message in messages if message["role"] == "tool"]
    assert "invalid_arguments" in tool_messages[0]["content"]


def test_unknown_tool_returns_error_message():
    responses = [
        completion(tool_calls=[tool_call("call_1", "delete_everything", {})]),
        completion(content="这个操作我不能做。"),
    ]

    result, completions = run_agent(responses)

    assert result.reply == "这个操作我不能做。"
    messages = completions.calls[1]["messages"]
    tool_messages = [message for message in messages if message["role"] == "tool"]
    assert json.loads(tool_messages[0]["content"]) == {"error": "unknown_tool"}


def test_every_tool_call_id_gets_a_tool_message_when_capped():
    responses = [
        completion(
            tool_calls=[
                tool_call("call_1", "search_products", {"query": "耳机"}),
                tool_call("call_2", "get_cart", {}),
            ]
        ),
        completion(content="完成。"),
    ]

    result, completions = run_agent(
        responses,
        settings=make_settings(max_tool_calls=1),
    )

    assert result.reply == "完成。"
    messages = completions.calls[1]["messages"]
    tool_messages = [message for message in messages if message["role"] == "tool"]
    assert [message["tool_call_id"] for message in tool_messages] == [
        "call_1",
        "call_2",
    ]
    assert "工具调用次数已达上限" in tool_messages[1]["content"]


def test_stops_after_max_rounds_with_tool_choice_none():
    responses = [
        completion(tool_calls=[tool_call("call_1", "search_products", {"query": "耳机"})]),
        completion(content="最终回答。"),
    ]

    result, completions = run_agent(
        responses,
        settings=make_settings(max_tool_rounds=1),
    )

    assert result.reply == "最终回答。"
    assert completions.calls[1]["tool_choice"] == "none"


def test_empty_reply_uses_fallback():
    result, _ = run_agent([completion(content="   ")])

    assert result.reply == FALLBACK_REPLY


def test_llm_error_maps_to_agent_llm_error():
    with pytest.raises(AgentLLMError):
        run_agent([RuntimeError("provider down")])


def test_llm_timeout_maps_to_agent_timeout_error():
    request = httpx.Request("POST", "http://llm.test/chat/completions")

    with pytest.raises(AgentTimeoutError):
        run_agent([APITimeoutError(request=request)])


def test_expired_session_maps_to_agent_session_error():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(401, json={"error": "未登录"})

    with pytest.raises(AgentSessionError):
        run_agent([completion(content="hi")], handler=handler)


def test_auth_upstream_error_maps_to_upstream_error():
    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(500, json={"error": "boom"})

    with pytest.raises(AgentUpstreamError):
        run_agent([completion(content="hi")], handler=handler)


def test_total_budget_timeout():
    with pytest.raises(AgentTimeoutError):
        run_agent(
            [completion(content="late")],
            settings=make_settings(total_budget_seconds=0.05),
            delay=0.2,
        )
