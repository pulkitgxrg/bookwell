import { cn } from "cn";
import { formatTime } from "@/lib/format";
import type { Message } from "@/lib/types";
import { useStickToBottom } from "@/lib/use-stick-to-bottom";

const STYLES = {
  patient: { label: "Patient", row: "items-start", bubble: "bg-patient" },
  bot: { label: "Bot", row: "items-end", bubble: "bg-muted" },
  staff: { label: "Staff", row: "items-end", bubble: "border border-foreground" },
};

export function Thread({ messages }: { messages: Message[] }) {
  const scroll = useStickToBottom(messages.length);

  return (
    <div
      {...scroll}
      role="region"
      aria-label="Messages"
      tabIndex={0}
      className="min-h-0 flex-1 overflow-y-auto outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
    >
      <ol className="flex flex-col gap-3 px-4 py-4 text-sm">
        {messages.map(({ id, sender, content, created_at }) => (
          <li key={id} className={cn("flex flex-col gap-1", STYLES[sender].row)}>
            <span className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{STYLES[sender].label}</span>{" "}
              <time dateTime={created_at} className="tabular-nums">
                {formatTime(created_at)}
              </time>
            </span>
            <p
              dir="auto"
              className={cn("max-w-prose rounded-xl px-3 py-2 wrap-anywhere whitespace-pre-wrap", STYLES[sender].bubble)}
            >
              {content}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
