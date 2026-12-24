const OFFLINE = "Could not reach the server. Check your connection and try again.";
const FAILED = "Something went wrong. Please try again.";

export class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function fetchJson<T>(url: string, method = "GET", data?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: data === undefined ? undefined : { "Content-Type": "application/json" },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
  } catch {
    throw new RequestError(OFFLINE, 0);
  }

  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw new RequestError(typeof body?.detail === "string" ? body.detail : FAILED, response.status);
  }
  return body;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : FAILED;
}
