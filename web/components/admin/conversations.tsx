"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { errorMessage, fetchJson } from "@/lib/fetch-json";
import { formatTime, humanize } from "@/lib/format";
import type { ChatStatus, Clinic, ConversationSummary } from "@/lib/types";
import { ConversationDetail } from "./conversation-detail";
import { ListSkeleton } from "./skeletons";
import { LoadError, POLL_MS, Select, STATUS_LABELS, StatusBadge } from "./ui";

const SENDERS = { patient: "Patient", bot: "Bot", staff: "Staff" };
const STATUSES = Object.keys(STATUS_LABELS) as ChatStatus[];

export function Conversations({ clinics }: { clinics: Clinic[] }) {
  const params = useSearchParams();
  const clinic = params.get("clinic") ?? "";
  const status = STATUSES.find((item) => item === params.get("status")) ?? "";
  const selectedId = params.get("id");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const { data, error } = useQuery({
    queryKey: ["admin", "conversations", clinic, status],
    queryFn: () => {
      const filters = new URLSearchParams();
      if (clinic) filters.set("clinic", clinic);
      if (status) filters.set("status", status);
      return fetchJson<ConversationSummary[]>(`/api/admin/conversations?${filters}`);
    },
    refetchInterval: POLL_MS,
    placeholderData: keepPreviousData,
  });

  const setParam = (name: string, value: string | null) => {
    const next = new URLSearchParams(params);

    if (value) next.set(name, value);
    else next.delete(name);
    
    window.history.pushState(null, "", `?${next}`);
  };

  return (
    <div className="flex h-full">
      <section
        aria-label="Conversation list"
        className={cn("w-full flex-col md:flex md:w-88 md:shrink-0 md:border-r", selectedId ? "hidden" : "flex")}
      >
        <h1 className="sr-only">Conversations</h1>
        <div className="flex gap-2 border-b p-3">
          <Select label="Clinic" value={clinic} onChange={(event) => setParam("clinic", event.target.value)}>
            <option value="">All clinics</option>
            {clinics.map(({ slug, name }) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </Select>
          <Select label="Status" value={status} onChange={(event) => setParam("status", event.target.value)}>
            <option value="">All</option>
            {STATUSES.map((item) => (
              <option key={item} value={item}>
                {STATUS_LABELS[item]}
              </option>
            ))}
          </Select>
        </div>

        {error && data && (
          <p role="alert" className="border-b px-3 py-2 text-sm text-destructive">
            The list is not updating. {errorMessage(error)}
          </p>
        )}
        {data === undefined ? (
          error ? <LoadError error={error} /> : <ListSkeleton />
        ) : data.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {clinic || status ? "No conversations match these filters." : "No patient has sent a message yet."}
          </p>
        ) : (
          <ul className="min-h-0 flex-1 divide-y overflow-y-auto">
            {data.map((item) => (
              <li key={item.id}>
                <Row item={item} isSelected={item.id === selectedId} onSelect={() => setParam("id", item.id)} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        aria-label="Selected conversation"
        className={cn("min-w-0 flex-1 md:block", !selectedId && "hidden")}
      >
        {selectedId ? (
          <ConversationDetail
            key={selectedId}
            id={selectedId}
            draft={drafts[selectedId] ?? ""}
            onDraftChange={(text) => setDrafts((current) => ({ ...current, [selectedId]: text }))}
            onBack={() => setParam("id", null)}
          />
        ) : (
          <p className="p-6 text-sm text-muted-foreground">Select a conversation to read it.</p>
        )}
      </section>
    </div>
  );
}

type RowProps = { item: ConversationSummary; isSelected: boolean; onSelect: () => void };

function Row({ item, isSelected, onSelect }: RowProps) {
  return (
    <button
      type="button"
      aria-current={isSelected || undefined}
      onClick={onSelect}
      className={cn(
        "block w-full space-y-1 px-3 py-2.5 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset",
        isSelected && "bg-accent hover:bg-accent",
      )}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="truncate font-medium">{item.clinic_name}</span>
        <StatusBadge status={item.status} />
      </span>
      {item.last_sender && (
        <span dir="auto" className="line-clamp-2 wrap-anywhere">
          <span className="text-muted-foreground">{SENDERS[item.last_sender]}: </span>
          {item.last_message}
        </span>
      )}
      <span className="flex justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{item.section && humanize(item.section)}</span>
        <time dateTime={item.updated_at} className="shrink-0 tabular-nums">
          {formatTime(item.updated_at)}
        </time>
      </span>
    </button>
  );
}
