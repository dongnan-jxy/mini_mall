from __future__ import annotations

import asyncio
import logging
from typing import Any

import httpx
from openai import APITimeoutError, AsyncOpenAI

from app.config import Settings
from app.models import ChatMessage, ChatResponse
from app.prompts import build_system_prompt
from app.tools import (
    TOOL_SCHEMAS,
    MiniMallClient,
    ToolContext,
    execute_tool,
)

logger = logging.getLogger(__name__)

FALLBACK_REPLY = "抱歉，我暂时没能理解你的问题，可以换个说法再试一次。"


class AgentSessionError(Exception):
    """透传的会话 Cookie 已失效。"""


class AgentTimeoutError(Exception):
    """超过总预算。"""


class AgentUpstreamError(Exception):
    """Mini Mall 接口异常。"""


class AgentLLMError(Exception):
    """LLM 调用失败。"""


class AgentRunner:
    def __init__(
        self,
        settings: Settings,
        *,
        llm_client: Any | None = None,
        http_client: httpx.AsyncClient | None = None,
    ):
        self._settings = settings
        self._llm = llm_client or AsyncOpenAI(
            base_url=settings.llm_base_url,
            api_key=settings.llm_api_key,
            timeout=settings.llm_timeout_seconds,
            max_retries=1,
        )
        self._http = http_client or httpx.AsyncClient(
            base_url=settings.mini_mall_base_url,
            timeout=settings.tool_timeout_seconds,
            trust_env=False,
        )
        self._owns_llm = llm_client is None
        self._owns_http = http_client is None

    async def aclose(self) -> None:
        if self._owns_http:
            await self._http.aclose()
        if self._owns_llm:
            await self._llm.close()

    async def run(
        self,
        history: list[ChatMessage],
        cookie: str,
    ) -> ChatResponse:
        try:
            async with asyncio.timeout(self._settings.total_budget_seconds):
                return await self._run(history, cookie)
        except TimeoutError as exc:
            raise AgentTimeoutError("agent total budget exceeded") from exc

    async def _run(
        self,
        history: list[ChatMessage],
        cookie: str,
    ) -> ChatResponse:
        user = await self._load_user(cookie)
        messages: list[dict[str, Any]] = [
            {"role": "system", "content": build_system_prompt(user)},
            *[message.model_dump() for message in history],
        ]

        ctx = ToolContext(cookie=cookie)
        client = MiniMallClient(self._http, cookie)
        tool_names: list[str] = []
        total_calls = 0

        for _ in range(self._settings.max_tool_rounds):
            completion = await self._completion(messages, tool_choice="auto")
            message = completion.choices[0].message
            tool_calls = getattr(message, "tool_calls", None)

            if not tool_calls:
                return self._response(message.content, ctx, tool_names)

            messages.append(
                {
                    "role": "assistant",
                    "content": message.content,
                    "tool_calls": [call.model_dump() for call in tool_calls],
                }
            )

            for call in tool_calls:
                if total_calls >= self._settings.max_tool_calls:
                    # 每个 tool_call_id 都必须有对应的 tool 消息
                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": call.id,
                            "content": '{"error": "工具调用次数已达上限"}',
                        }
                    )
                    continue

                total_calls += 1
                tool_names.append(call.function.name)
                result = await execute_tool(
                    call.function.name,
                    call.function.arguments,
                    client,
                    ctx,
                )
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": call.id,
                        "content": result,
                    }
                )

        # 达到轮数上限后禁用工具，要求模型给出散文回答
        completion = await self._completion(messages, tool_choice="none")
        message = completion.choices[0].message
        return self._response(message.content, ctx, tool_names)

    async def _completion(
        self,
        messages: list[dict[str, Any]],
        tool_choice: str,
    ) -> Any:
        try:
            return await self._llm.chat.completions.create(
                model=self._settings.llm_model,
                messages=messages,
                tools=TOOL_SCHEMAS,
                tool_choice=tool_choice,
                temperature=self._settings.llm_temperature,
                max_tokens=self._settings.llm_max_tokens,
                timeout=self._settings.llm_timeout_seconds,
            )
        except APITimeoutError as exc:
            logger.warning("LLM call timed out")
            raise AgentTimeoutError("LLM call timed out") from exc
        except Exception as exc:  # noqa: BLE001 - 统一映射为 502
            logger.warning("LLM call failed: %s", type(exc).__name__)
            raise AgentLLMError("LLM call failed") from exc

    async def _load_user(self, cookie: str) -> dict[str, Any]:
        try:
            response = await self._http.get(
                "/api/auth/me",
                headers={"Cookie": cookie},
            )
        except httpx.HTTPError as exc:
            raise AgentUpstreamError("auth service unreachable") from exc

        if response.status_code == 401:
            raise AgentSessionError("session expired")
        if response.status_code != 200:
            raise AgentUpstreamError("auth service error")

        try:
            data = response.json()
        except ValueError as exc:
            raise AgentUpstreamError("invalid auth response") from exc

        user = data.get("user") if isinstance(data, dict) else None
        if not isinstance(user, dict):
            raise AgentUpstreamError("invalid auth response")
        return user

    def _response(
        self,
        content: str | None,
        ctx: ToolContext,
        tool_names: list[str],
    ) -> ChatResponse:
        reply = (content or "").strip() or FALLBACK_REPLY
        unique_names = list(dict.fromkeys(tool_names))[:8]
        return ChatResponse(
            reply=reply,
            products=list(ctx.products.values()),
            tool_calls=unique_names,
            cart_changed=ctx.cart_changed,
        )
