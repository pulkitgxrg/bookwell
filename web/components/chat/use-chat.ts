import { useCallback, useEffect, useRef, useState } from "react";
import { errorMessage, getHistory, sendMessage } from "@/lib/api";
import type { ChatHistory, Message } from "@/lib/types";

const POLL_MS = 4000;

export type ChatItem = {
  key: string;
  sender: Message["sender"];
  content: string;
  error?: string;
};

type Outgoing = { id: string; text: string; error?: string };

export function useChat(slug: string) {
  const [history, setHistory] = useState<ChatHistory | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [outOfDate, setOutOfDate] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  const lastRequest = useRef(0);
  const lastSeenId = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    const request = ++lastRequest.current;
    const next = await getHistory(slug);
    if (request !== lastRequest.current) return;

    const seen = lastSeenId.current;
    if (seen !== null) {
      const incoming = next.messages.filter((m) => m.id > seen && m.sender !== "patient");
      if (incoming.length > 0) {
        setAnnouncement(
          incoming.map((m) => `${m.sender === "staff" ? "Staff" : "Assistant"}: ${m.content}`).join("\n"),
        );
      }
    }
    lastSeenId.current = next.messages.at(-1)?.id ?? 0;
    setHistory(next);
    setLoadError(null);
    setOutOfDate(false);
  }, [slug]);

  const load = useCallback(() => {
    refresh().catch((error) => setLoadError(errorMessage(error)));
  }, [refresh]);

  useEffect(load, [load]);

  const shouldPoll = history?.status === "escalated" || outOfDate;
  useEffect(() => {
    if (!shouldPoll) return;
    let busy = false;
    const poll = () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      refresh()
        .catch(() => {})
        .finally(() => (busy = false));
    };
    const timer = setInterval(poll, POLL_MS);
    document.addEventListener("visibilitychange", poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", poll);
    };
  }, [shouldPoll, refresh]);

  const deliver = async (id: string, text: string) => {
    setSendingId(id);
    setAnnouncement("");
    setOutgoing((items) => [...items.filter((item) => item.id !== id), { id, text }]);
    try {
      await sendMessage(slug, id, text);
      await refresh().catch(() => setOutOfDate(true));
    } catch (error) {
      setOutgoing((items) =>
        items.map((item) => (item.id === id ? { ...item, error: errorMessage(error) } : item)),
      );
    } finally {
      setSendingId(null);
    }
  };

  return {
    items: toItems(history, outgoing, sendingId),
    status: history?.status ?? null,
    loadError,
    isSending: sendingId !== null,
    announcement,
    reload: load,
    send: (text: string) => deliver(crypto.randomUUID(), text),
    retry: (item: ChatItem) => deliver(item.key, item.content),
  };
}

function toItems(history: ChatHistory | null, outgoing: Outgoing[], sendingId: string | null): ChatItem[] {
  const messages = history?.messages ?? [];
  const pending = new Map(outgoing.map((item) => [item.id, item]));
  const items = messages.map((message, index): ChatItem => {
    const key = message.client_message_id ?? String(message.id);
    const isUnanswered =
      message.sender === "patient" && index === messages.length - 1 && history?.status !== "escalated";
    const error =
      pending.get(key)?.error ?? (isUnanswered ? "This message has not been answered." : undefined);
    pending.delete(key);
    return {
      key,
      sender: message.sender,
      content: message.content,
      error: key === sendingId ? undefined : error,
    };
  });

  for (const { id, text, error } of pending.values()) {
    items.push({ key: id, sender: "patient", content: text, error });
  }
  return items;
}
