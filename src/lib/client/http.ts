export async function readJson<T extends object>(
  response: Response,
  fallbackMessage: string,
): Promise<T & { error?: string }> {
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      return payload as T & { error?: string };
    }
  } catch {
    // Non-JSON responses (proxies, platform errors) fall back to a friendly message.
  }
  throw new Error(fallbackMessage);
}
