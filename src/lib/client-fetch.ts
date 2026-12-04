/** 客户端 fetch 包装：网络异常时返回统一错误，避免按钮卡在加载状态 */
export type SafeFetchResult =
  | { ok: true; response: Response }
  | { ok: false; message: string };

export async function safeFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<SafeFetchResult> {
  try {
    return { ok: true, response: await fetch(input, init) };
  } catch {
    return { ok: false, message: "网络异常，请重试" };
  }
}
