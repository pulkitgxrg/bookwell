import { useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { errorMessage, fetchJson } from "@/lib/fetch-json";
import { humanize } from "@/lib/format";
import type { Entry } from "@/lib/types";
import { EntryForm } from "./entry-form";

const EMPTY = { section: "", title: "", content: "" };

type Props = {
  clinic: string;
  onSaved: (entry: Entry) => void;
  onUnsavedChange: (isUnsaved: boolean) => void;
};

export function NewEntry({ clinic, onSaved, onUnsavedChange }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [added, setAdded] = useState<Entry | null>(null);
  const { data: sections, error } = useQuery({
    queryKey: ["admin", "knowledge-base-sections"],
    queryFn: () => fetchJson<string[]>("/api/admin/knowledge-base/sections"),
    staleTime: Infinity,
  });

  if (isOpen && sections) {
    return (
      <section aria-labelledby="new-entry" className="rounded-xl border px-4 py-3">
        <h2 id="new-entry" className="mb-3 font-medium">
          New entry
        </h2>
        <EntryForm
          initial={EMPTY}
          sections={sections}
          onSave={(values) => fetchJson("/api/admin/knowledge-base", "POST", { clinic, ...values })}
          onSaved={(entry) => {
            onSaved(entry);
            setAdded(entry);
            setIsOpen(false);
          }}
          onClose={() => setIsOpen(false)}
          onUnsavedChange={onUnsavedChange}
        />
      </section>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <Button
        className="h-9 px-3"
        disabled={!sections}
        onClick={() => {
          setAdded(null);
          setIsOpen(true);
        }}
      >
        <Plus aria-hidden />
        Add entry
      </Button>
      <p role="status" className="font-medium text-brand-text">
        {added && `Added "${added.title}" to ${humanize(added.section)}.`}
      </p>
      {error && !sections && (
        <p role="alert" className="text-destructive">
          {errorMessage(error)}
        </p>
      )}
    </div>
  );
}
