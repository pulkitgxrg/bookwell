import { CircleAlert } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "cn";
import type { ChatItem } from "./use-chat";

const NEAR_BOTTOM_PX = 120;

const STYLES = {
  patient: { row: "items-end", bubble: "rounded-br-md bg-patient" },
  bot: { row: "items-start", bubble: "rounded-bl-md bg-muted" },
  staff: { row: "items-start", bubble: "rounded-bl-md border border-foreground bg-background" },
};

type Props = {
  items: ChatItem[];
  isSending: boolean;
  onRetry: (item: ChatItem) => void;
};

export function MessageList({ items, isSending, onRetry }: Props) {
  const scroller = useRef<HTMLDivElement>(null);
  const isNearBottom = useRef(true);

  useLayoutEffect(() => {
    const element = scroller.current;
    // Don't pull the patient down while they read older messages, unless they just sent one.
    if (element && (isNearBottom.current || isSending)) element.scrollTop = element.scrollHeight;
  }, [items.length, isSending]);

  return (
    <div
      ref={scroller}
      role="region"
      aria-label="Messages"
      tabIndex={0}
      onScroll={({ currentTarget: el }) => {
        isNearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
      }}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <ol className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6 sm:px-8">
        {items.map((item) => (
          <li key={item.key} className={cn("flex flex-col gap-1.5", STYLES[item.sender].row)}>
            {item.sender === "staff" ? (
              <span className="px-1 text-sm font-medium">Staff</span>
            ) : (
              <span className="sr-only">{item.sender === "patient" ? "You" : "Assistant"}</span>
            )}
            <p
              dir="auto"
              className={cn(
                "max-w-[85%] rounded-2xl px-4 py-2.5 leading-relaxed wrap-anywhere whitespace-pre-wrap sm:max-w-[75%]",
                STYLES[item.sender].bubble,
              )}
            >
              {item.content}
            </p>
            {item.error && (
              <div role="alert" className="flex max-w-[85%] flex-wrap items-center justify-end gap-x-3 gap-y-1.5 text-sm">
                <span className="flex items-start gap-1.5 text-destructive">
                  <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                  {item.error}
                </span>
                <Button
                  variant="outline"
                  className="h-9 px-3"
                  disabled={isSending}
                  onClick={() => onRetry(item)}
                >
                  Try again
                </Button>
              </div>
            )}
          </li>
        ))}
        {isSending && (
          <li className="flex items-start">
            <span className="sr-only">Waiting for a reply</span>
            <span aria-hidden className="flex gap-1.5 rounded-2xl rounded-bl-md bg-muted px-4 py-4">
              {[0, 1, 2].map((dot) => (
                <span
                  key={dot}
                  className="size-2 animate-[typing_1.2s_ease-out_infinite] rounded-full bg-muted-foreground"
                  style={{ animationDelay: `${dot * 0.15}s` }}
                />
              ))}
            </span>
          </li>
        )}
      </ol>
    </div>
  );
}
