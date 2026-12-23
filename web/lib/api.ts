import type { ChatHistory } from "./types";

const OFFLINE = "Could not reach the server. Check your connection and try again.";
const FAILED = "Something went wrong. Please try again.";
const TIMEOUT_MS = 120_000;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new Error(OFFLINE);
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(typeof body?.detail === "string" ? body.detail : FAILED);
  if (body === null) throw new Error(FAILED);
  return body;
}

export function getHistory(slug: string): Promise<ChatHistory> {
  return request(`/chat/${encodeURIComponent(slug)}/messages`);
}

export function sendMessage(slug: string, messageId: string, text: string): Promise<{ content: string }> {
  return request(`/chat/${encodeURIComponent(slug)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message_id: messageId, text }),
  });
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : FAILED;
}
