import { useState } from "react";
import { Button } from "@/components/ui/button";
import { fetchJson } from "@/lib/fetch-json";
import type { Entry } from "@/lib/types";
import { EntryForm } from "./entry-form";

type Props = {
  entry: Entry;
  onSaved: (entry: Entry) => void;
  onUnsavedChange: (id: number, isUnsaved: boolean) => void;
};

export function EntryEditor({ entry, onSaved, onUnsavedChange }: Props) {
  const [mode, setMode] = useState<"view" | "edit" | "saved">("view");

  if (mode === "edit") {
    return (
      <EntryForm
        initial={entry}
        onSave={({ title, content }) =>
          fetchJson(`/api/admin/knowledge-base/${entry.id}`, "PUT", { title, content })
        }
        onSaved={(saved) => {
          onSaved(saved);
          setMode("saved");
        }}
        onClose={() => setMode("view")}
        onUnsavedChange={(isUnsaved) => onUnsavedChange(entry.id, isUnsaved)}
      />
    );
  }

  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <div className="min-w-0">
        <h3 className="font-medium">{entry.title}</h3>
        <p dir="auto" className="mt-1 max-w-prose wrap-anywhere whitespace-pre-wrap text-muted-foreground">
          {entry.content}
        </p>
        <p role="status" className="font-medium text-brand-text">
          {mode === "saved" && "Saved. The bot will use it from the next message."}
        </p>
      </div>
      <Button variant="outline" className="h-9 px-3" aria-label={`Edit ${entry.title}`} onClick={() => setMode("edit")}>
        Edit
      </Button>
    </div>
  );
}
