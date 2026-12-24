import { useMutation } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/fetch-json";
import { humanize } from "@/lib/format";
import type { Entry } from "@/lib/types";
import { Select } from "./ui";

export type EntryValues = Pick<Entry, "section" | "title" | "content">;

type Props = {
  initial: EntryValues;
  sections?: string[];
  onSave: (values: EntryValues) => Promise<Entry>;
  onSaved: (entry: Entry) => void;
  onClose: () => void;
  onUnsavedChange: (isUnsaved: boolean) => void;
};

export function EntryForm({ initial, sections, onSave, onSaved, onClose, onUnsavedChange }: Props) {
  const [values, setValues] = useState(initial);
  const [isConfirming, setIsConfirming] = useState(false);
  const { title, content, section } = values;

  const save = useMutation({
    mutationFn: () => onSave(values),
    onSuccess: (entry) => {
      onUnsavedChange(false);
      onSaved(entry);
    },
    onError: () => setIsConfirming(false),
  });

  const isDifferent = (next: EntryValues) =>
    next.title !== initial.title || next.content !== initial.content || next.section !== initial.section;

  const change = (update: Partial<EntryValues>) => {
    const next = { ...values, ...update };
    setValues(next);
    setIsConfirming(false);
    onUnsavedChange(isDifferent(next));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isConfirming) save.mutate();
    else setIsConfirming(true);
  };

  const isChanged = isDifferent(values);
  const isComplete = section !== "" && title.trim() !== "" && content.trim() !== "";
  const isSaving = save.isPending;

  return (
    <form onSubmit={submit} className="space-y-3 text-sm">
      {sections && (
        <div className="flex max-w-xs">
          <Select
            label="Section"
            autoFocus
            value={section}
            disabled={isSaving}
            onChange={(event) => change({ section: event.target.value })}
          >
            <option value="" disabled>
              Choose a section
            </option>
            {sections.map((item) => (
              <option key={item} value={item}>
                {humanize(item)}
              </option>
            ))}
          </Select>
        </div>
      )}
      <label className="block space-y-1">
        <span>Title</span>
        <Input
          autoFocus={!sections}
          value={title}
          maxLength={200}
          readOnly={isSaving}
          onChange={(event) => change({ title: event.target.value })}
          className="h-9"
        />
      </label>
      <label className="block space-y-1">
        <span>Content</span>
        <Textarea
          dir="auto"
          value={content}
          maxLength={4000}
          readOnly={isSaving}
          onChange={(event) => change({ content: event.target.value })}
          className="min-h-28"
        />
      </label>
      {save.error && (
        <p role="alert" className="text-destructive">
          {errorMessage(save.error)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <p role="status" className="mr-auto">
          {isSaving
            ? ""
            : isConfirming
              ? "Patients will get answers based on this. Save it?"
              : isChanged && "Not saved yet"}
        </p>
        <Button
          type="button"
          variant="outline"
          className="h-9 px-3"
          disabled={isSaving}
          onClick={() => {
            onUnsavedChange(false);
            onClose();
          }}
        >
          {isChanged ? "Discard changes" : "Cancel"}
        </Button>
        <Button type="submit" className="h-9 px-4" disabled={!isChanged || !isComplete || isSaving}>
          {isSaving ? "Saving" : isConfirming ? "Yes, save" : "Save"}
        </Button>
      </div>
    </form>
  );
}
