"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="p-6 sm:p-10">
      <div role="alert" className="max-w-prose">
        <h1 className="text-2xl font-normal">This page could not be loaded</h1>
        <p className="mt-2 text-muted-foreground">
          The Bookwell server may not be responding. Wait a moment, then try again.
        </p>
      </div>
      <Button variant="outline" className="mt-6 h-11 px-5" onClick={() => retry()}>
        Try again
      </Button>
    </main>
  );
}
