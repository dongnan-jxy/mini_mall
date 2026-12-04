from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
SESSION_COOKIE_NAME = "minimall_session"

load_dotenv(ENV_PATH)


def _required(name: str) -> str:
    value = os.getenv(name, "").strip()
    if not value:
        raise RuntimeError(f"缺少必需环境变量: {name}")
    return value


def _http_url(name: str) -> str:
    value = _required(name).rstrip("/")
    if not value.startswith(("http://", "https://")):
        raise RuntimeError(f"环境变量 {name} 必须是 http(s) 地址")
    return value


def _float_env(name: str, default: float, *, minimum: float = 0.0) -> float:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = float(raw)
    except ValueError as exc:
        raise RuntimeError(f"环境变量 {name} 必须是数字") from exc
    if value < minimum:
        raise RuntimeError(f"环境变量 {name} 不能小于 {minimum}")
    return value


def _int_env(name: str, default: int, *, minimum: int = 1) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"环境变量 {name} 必须是整数") from exc
    if value < minimum:
        raise RuntimeError(f"环境变量 {name} 不能小于 {minimum}")
    return value


@dataclass(frozen=True)
class Settings:
    llm_base_url: str
    llm_api_key: str
    llm_model: str
    mini_mall_base_url: str
    agent_internal_secret: str
    llm_timeout_seconds: float = 20.0
    tool_timeout_seconds: float = 5.0
    total_budget_seconds: float = 50.0
    max_tool_rounds: int = 4
    max_tool_calls: int = 8
    llm_temperature: float = 0.3
    llm_max_tokens: int = 800

    @classmethod
    def from_env(cls) -> "Settings":
        return cls(
            llm_base_url=_http_url("LLM_BASE_URL"),
            llm_api_key=_required("LLM_API_KEY"),
            llm_model=_required("LLM_MODEL"),
            mini_mall_base_url=_http_url("MINI_MALL_BASE_URL"),
            agent_internal_secret=_required("AGENT_INTERNAL_SECRET"),
            llm_timeout_seconds=_float_env(
                "LLM_TIMEOUT_SECONDS", 20.0, minimum=0.1
            ),
            tool_timeout_seconds=_float_env(
                "TOOL_TIMEOUT_SECONDS", 5.0, minimum=0.1
            ),
            total_budget_seconds=_float_env(
                "AGENT_TOTAL_BUDGET_SECONDS", 50.0, minimum=0.1
            ),
            max_tool_rounds=_int_env("MAX_TOOL_ROUNDS", 4),
            max_tool_calls=_int_env("MAX_TOOL_CALLS", 8),
            llm_temperature=_float_env("LLM_TEMPERATURE", 0.3),
            llm_max_tokens=_int_env("LLM_MAX_TOKENS", 800),
        )
