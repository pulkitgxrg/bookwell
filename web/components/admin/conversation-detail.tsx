import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorMessage, fetchJson } from "@/lib/fetch-json";
import { humanize } from "@/lib/format";
import type { Conversation } from "@/lib/types";
import { ReplyBox } from "./reply-box";
import { DetailSkeleton } from "./skeletons";
import { Thread } from "./thread";
import { LoadError, POLL_MS, StatusBadge } from "./ui";

type Props = {
  id: string;
  draft: string;
  onDraftChange: (text: string) => void;
  onBack: () => void;
};

export function ConversationDetail({ id, draft, onDraftChange, onBack }: Props) {
  const url = `/api/admin/conversations/${encodeURIComponent(id)}`;
  const queryClient = useQueryClient();
  const { data, error } = useQuery({
    queryKey: ["admin", "conversation", id],
    queryFn: () => fetchJson<Conversation>(url),
    refetchInterval: POLL_MS,
  });

  const onSettled = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  const reply = useMutation({
    mutationFn: (text: string) => fetchJson(`${url}/messages`, "POST", { text }),
    onSuccess: () => onDraftChange(""),
    onSettled,
  });
  
  const resolve = useMutation({ mutationFn: () => fetchJson(`${url}/resolve`, "POST"), onSettled });
  const isBusy = reply.isPending || resolve.isPending;
  const actionError = reply.error ?? resolve.error;

  const back = (
    <Button variant="ghost" size="icon" aria-label="Back to the list" className="-ml-2 size-11 md:hidden" onClick={onBack}>
      <ArrowLeft aria-hidden className="size-5" />
    </Button>
  );

  if (data === undefined) {
    return (
      <div className="p-2">
        {back}
        {error ? <LoadError error={error} /> : <DetailSkeleton />}
      </div>
    );
  }

  const isEscalated = data.status === "escalated";

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-2 border-b px-4 py-2">
        {back}
        <h2 className="min-w-0 truncate font-medium">{data.clinic_name}</h2>
        <StatusBadge status={data.status} />
        {isEscalated && (
          <Button
            variant="outline"
            className="ml-auto h-9 px-3"
            disabled={isBusy}
            onClick={() => {
              reply.reset();
              resolve.mutate();
            }}
          >
            Resolve
          </Button>
        )}
      </header>

      <dl className="grid gap-x-6 gap-y-2 border-b px-4 py-3 text-sm sm:grid-cols-[auto_1fr_auto]">
        <Detail label="Section" value={data.section && humanize(data.section)} />
        <Detail label="Reason" value={data.reason} />
        <Detail
          label="Suggested next step"
          value={data.proposed_action && humanize(data.proposed_action)}
          note="Nothing has been done yet."
        />
      </dl>

      {error && (
        <p role="alert" className="border-b px-4 py-2 text-sm text-destructive">
          This chat is not updating. {errorMessage(error)}
        </p>
      )}

      <Thread messages={data.messages} />

      <footer className="border-t p-3">
        {actionError && (
          <p role="alert" className="mb-2 text-sm text-destructive">
            {errorMessage(actionError)}
          </p>
        )}
        {isEscalated ? (
          <ReplyBox
            text={draft}
            isBusy={isBusy}
            onChange={onDraftChange}
            onSend={() => {
              resolve.reset();
              reply.mutate(draft.trim());
            }}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            The bot is answering this chat. You can reply when it needs staff.
          </p>
        )}
      </footer>
    </div>
  );
}

function Detail({ label, value, note }: { label: string; value: string | null; note?: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">
        {value ?? "None"}
        {value && note && <span className="block text-xs text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}
