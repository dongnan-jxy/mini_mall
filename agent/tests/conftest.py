import os

# 在导入 app.main 前提供最小配置，避免单元测试依赖真实 .env
os.environ.setdefault("LLM_BASE_URL", "http://llm.test/v1")
os.environ.setdefault("LLM_API_KEY", "test-key")
os.environ.setdefault("LLM_MODEL", "test-model")
os.environ.setdefault("MINI_MALL_BASE_URL", "http://mall.test")
os.environ.setdefault("AGENT_INTERNAL_SECRET", "test-secret")
os.environ.setdefault("LLM_TIMEOUT_SECONDS", "20")
os.environ.setdefault("TOOL_TIMEOUT_SECONDS", "5")
os.environ.setdefault("AGENT_TOTAL_BUDGET_SECONDS", "50")
os.environ.setdefault("MAX_TOOL_ROUNDS", "4")
os.environ.setdefault("MAX_TOOL_CALLS", "8")
os.environ.setdefault("LLM_TEMPERATURE", "0.3")
os.environ.setdefault("LLM_MAX_TOKENS", "800")
