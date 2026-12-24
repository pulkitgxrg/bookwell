import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { errorMessage, fetchJson } from "@/lib/fetch-json";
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
  const url = `/api/chat/${encodeURIComponent(slug)}`;
  const queryKey = ["chat", slug];
  const queryClient = useQueryClient();
  const [outgoing, setOutgoing] = useState<Outgoing[]>([]);
  const [announcement, setAnnouncement] = useState("");
  const [lastSeenId, setLastSeenId] = useState<number | null>(null);

  const { data: history, error, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchJson<ChatHistory>(`${url}/messages`),
    refetchInterval: ({ state }) =>
      state.data && (state.data.status === "escalated" || state.status === "error") ? POLL_MS : false,
  });

  const lastId = history && (history.messages.at(-1)?.id ?? 0);
  
  if (history && lastId !== undefined && lastId !== lastSeenId) {
    setLastSeenId(lastId);
    const incoming = history.messages.filter(
      (m) => lastSeenId !== null && m.id > lastSeenId && m.sender !== "patient",
    );
    
    if (incoming.length > 0) {
      setAnnouncement(
        incoming.map((m) => `${m.sender === "staff" ? "Staff" : "Assistant"}: ${m.content}`).join("\n"),
      );
    }
  }

  const delivery = useMutation({
    mutationFn: ({ id, text }: Outgoing) => fetchJson(url, "POST", { message_id: id, text }),
    onMutate: ({ id, text }) => {
      setAnnouncement("");
      setOutgoing((items) => [...items.filter((item) => item.id !== id), { id, text }]);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (reason, { id }) =>
      setOutgoing((items) =>
        items.map((item) => (item.id === id ? { ...item, error: errorMessage(reason) } : item)),
      ),
  });

  const sendingId = delivery.isPending ? delivery.variables.id : null;

  return {
    items: toItems(history ?? null, outgoing, sendingId),
    status: history?.status ?? null,
    loadError: error && errorMessage(error),
    isSending: delivery.isPending,
    announcement,
    reload: () => void refetch(),
    send: (text: string) => delivery.mutate({ id: crypto.randomUUID(), text }),
    retry: (item: ChatItem) => delivery.mutate({ id: item.key, text: item.content }),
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
