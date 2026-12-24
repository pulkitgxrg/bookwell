import { cn } from "cn";
import type { ComponentProps } from "react";
import { errorMessage } from "@/lib/fetch-json";
import type { ChatStatus } from "@/lib/types";

export const POLL_MS = 5000;

export const STATUS_LABELS: Record<ChatStatus, string> = {
  escalated: "Needs staff",
  answered: "With the bot",
  open: "New",
};

export function StatusBadge({ status }: { status: ChatStatus }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium",
        status === "escalated" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground",
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export function Select({ label, className, ...props }: ComponentProps<"select"> & { label: string }) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-muted-foreground">
      {label}
      <select
        className={cn(
          "h-9 w-full rounded-lg border border-input bg-background px-2 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          className,
        )}
        {...props}
      />
    </label>
  );
}

export function LoadError({ error }: { error: Error }) {
  return (
    <p role="alert" className="p-4 text-sm text-destructive">
      {errorMessage(error)}
    </p>
  );
}
