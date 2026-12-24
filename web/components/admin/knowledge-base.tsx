"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { fetchJson } from "@/lib/fetch-json";
import { humanize } from "@/lib/format";
import type { Clinic, Entry } from "@/lib/types";
import { EntryEditor } from "./entry-editor";
import { NewEntry } from "./new-entry";
import { EntriesSkeleton } from "./skeletons";
import { LoadError, Select } from "./ui";

export function KnowledgeBase({ clinics, clinic }: { clinics: Clinic[]; clinic?: Clinic }) {
  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-6">
      <div className="space-y-2">
        <h1 className="text-xl font-medium">Knowledge base</h1>
        <p className="max-w-prose text-sm text-muted-foreground">
          The bot answers from these entries, so a saved change applies from the next patient message. Running the
          seed script again overwrites edits made here.
        </p>
      </div>
      <div className="flex max-w-xs">
        <Select
          label="Clinic"
          value={clinic?.slug ?? ""}
          onChange={(event) => {
            window.location.search = new URLSearchParams({ clinic: event.target.value }).toString();
          }}
        >
          <option value="" disabled>
            Choose a clinic
          </option>
          {clinics.map(({ slug, name }) => (
            <option key={slug} value={slug}>
              {name}
            </option>
          ))}
        </Select>
      </div>
      {clinic && <Entries key={clinic.slug} slug={clinic.slug} />}
    </div>
  );
}

const NEW_ENTRY = 0;

function Entries({ slug }: { slug: string }) {
  const queryKey = ["admin", "knowledge-base", slug];
  const queryClient = useQueryClient();
  const { data: entries, error } = useQuery({
    queryKey,
    queryFn: () => fetchJson<Entry[]>(`/api/admin/knowledge-base?${new URLSearchParams({ clinic: slug })}`),
    staleTime: Infinity,
  });
  const [unsaved, setUnsaved] = useState<ReadonlySet<number>>(new Set());

  const hasUnsaved = unsaved.size > 0;
  useEffect(() => {
    if (!hasUnsaved) return;

    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasUnsaved]);

  const markUnsaved = useCallback((id: number, isUnsaved: boolean) => {
    setUnsaved((current) => {
      if (current.has(id) === isUnsaved) return current;
      const next = new Set(current);
      if (isUnsaved) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  if (entries === undefined) return error ? <LoadError error={error} /> : <EntriesSkeleton />;

  const updateEntries = (update: (current: Entry[]) => Entry[]) =>
    queryClient.setQueryData<Entry[]>(queryKey, (current) => current && update(current));

  const sections = [...Map.groupBy(entries, (entry) => entry.section)].sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className="space-y-8 pb-10">
      <NewEntry
        clinic={slug}
        onSaved={(entry) => updateEntries((current) => [...current, entry])}
        onUnsavedChange={(isUnsaved) => markUnsaved(NEW_ENTRY, isUnsaved)}
      />
      {sections.length === 0 && <p className="text-sm">This clinic has no entries yet.</p>}
      {sections.map(([section, items]) => (
        <section key={section} aria-labelledby={`section-${section}`}>
          <h2 id={`section-${section}`} className="mb-2 font-medium">
            {humanize(section)}
          </h2>
          <ul className="divide-y rounded-xl border">
            {items.map((entry) => (
              <li key={entry.id} className="px-4 py-3">
                <EntryEditor
                  entry={entry}
                  onUnsavedChange={markUnsaved}
                  onSaved={(saved) =>
                    updateEntries((current) => current.map((item) => (item.id === saved.id ? saved : item)))
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
