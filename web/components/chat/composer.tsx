import { SendHorizontal } from "lucide-react";
import { type KeyboardEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const MAX_LENGTH = 1000;
const SHOW_COUNT_FROM = 800;

type Props = { disabled: boolean; onSend: (text: string) => void };

export function Composer({ disabled, onSend }: Props) {
  const [text, setText] = useState("");
  const canSend = !disabled && text.trim() !== "";

  const submit = () => {
    if (!canSend) return;
    onSend(text.trim());
    setText("");
  };

  const onKeyDown = (event: KeyboardEvent) => {
    // isComposing: Enter is choosing a word in a Hindi or other input keyboard.
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="rounded-3xl border border-input bg-background p-2 transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30"
    >
      <label htmlFor="message" className="sr-only">
        Your message
      </label>
      <Textarea
        id="message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        maxLength={MAX_LENGTH}
        placeholder="Type your message"
        aria-describedby="message-hint"
        enterKeyHint="send"
        dir="auto"
        className="max-h-40 min-h-12 resize-none border-0 px-3 py-2.5 text-base focus-visible:ring-0 md:text-base"
      />
      <div className="flex items-center justify-between gap-3 pl-3">
        <p id="message-hint" className="text-xs text-muted-foreground tabular-nums">
          {text.length >= SHOW_COUNT_FROM ? (
            `${text.length} of ${MAX_LENGTH} characters`
          ) : (
            <span className="hidden sm:inline">Enter to send, Shift + Enter for a new line</span>
          )}
        </p>
        <Button type="submit" size="icon" aria-label="Send message" disabled={!canSend} className="size-11 rounded-full">
          <SendHorizontal aria-hidden className="size-5" />
        </Button>
      </div>
    </form>
  );
}
