import type { FormEvent, KeyboardEvent } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const MAX_LENGTH = 2000;

type Props = { text: string; isBusy: boolean; onChange: (text: string) => void; onSend: () => void };

export function ReplyBox({ text, isBusy, onChange, onSend }: Props) {
  const canSend = !isBusy && text.trim() !== "";

  const submit = (event: FormEvent | KeyboardEvent) => {
    event.preventDefault();
    if (canSend) onSend();
  };

  return (
    <form onSubmit={submit}>
      <label htmlFor="reply" className="sr-only">
        Reply to the patient
      </label>
      <Textarea
        id="reply"
        dir="auto"
        value={text}
        maxLength={MAX_LENGTH}
        readOnly={isBusy}
        placeholder="Reply to the patient"
        aria-describedby="reply-hint"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit(event);
        }}
        className="max-h-40"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p id="reply-hint" className="text-xs text-muted-foreground">
          The bot stays quiet until you press Resolve.
        </p>
        <Button type="submit" disabled={!canSend} className="h-9 px-4">
          Send reply
        </Button>
      </div>
    </form>
  );
}
