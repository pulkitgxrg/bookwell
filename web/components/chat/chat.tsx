"use client";

import { cn } from "cn";
import { Clock, CreditCard, MapPin, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Composer } from "./composer";
import { MessageList } from "./message-list";
import { useChat } from "./use-chat";

const STARTERS = [
  { icon: Clock, text: "What are your opening hours?" },
  { icon: MapPin, text: "Where are you, and is there parking?" },
  { icon: CreditCard, text: "Payment kaise kar sakte hain?" },
  { icon: UserRound, text: "Can I talk to your staff?" },
];

export function Chat({ slug }: { slug: string }) {
  const chat = useChat(slug);

  if (chat.status === null) {
    return <ChatLoading error={chat.loadError} onRetry={chat.reload} />;
  }

  const isEmpty = chat.items.length === 0;

  return (
    <>
      <div className={cn("flex min-h-0 flex-1 flex-col", isEmpty && "justify-center-safe overflow-y-auto py-6")}>
        {isEmpty ? (
          <h2 className="px-4 pb-8 text-center text-3xl font-light tracking-tight text-balance sm:text-5xl">
            How can we help you today?
          </h2>
        ) : (
          <MessageList items={chat.items} isSending={chat.isSending} onRetry={chat.retry} />
        )}

        <div className={cn("mx-auto w-full max-w-3xl px-4 sm:px-8", !isEmpty && "pb-4")}>
          {chat.status === "escalated" && (
            <p className="mb-3 rounded-2xl bg-accent px-4 py-3 text-sm">
              Our staff have this chat and will reply here. If this is an emergency, call 112 or go to the
              nearest hospital now.
            </p>
          )}
          <Composer disabled={chat.isSending} onSend={chat.send} />
        </div>

        {isEmpty && <Starters onPick={chat.send} />}
      </div>

      <div aria-live="polite" className="sr-only">
        {chat.announcement}
      </div>
    </>
  );
}

function ChatLoading({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      {error ? (
        <>
          <p role="alert">{error}</p>
          <Button variant="outline" className="h-11 px-5" onClick={onRetry}>
            Try again
          </Button>
        </>
      ) : (
        <p role="status" className="text-muted-foreground">
          Loading your chat
        </p>
      )}
    </div>
  );
}

function Starters({ onPick }: { onPick: (text: string) => void }) {
  return (
    <ul className="mx-auto mt-4 grid w-full max-w-3xl grid-cols-2 gap-3 px-4 sm:px-8 lg:grid-cols-4">
      {STARTERS.map(({ icon: Icon, text }) => (
        <li key={text}>
          <button
            type="button"
            onClick={() => onPick(text)}
            className="flex h-full w-full flex-col gap-2.5 rounded-2xl border bg-muted p-4 text-left text-sm leading-snug transition-colors outline-none hover:border-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
          >
            <Icon aria-hidden className="size-5" strokeWidth={1.75} />
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}
