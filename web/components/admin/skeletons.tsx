import { Skeleton } from "@/components/ui/skeleton";

const rows = (count: number) => Array.from({ length: count }, (_, index) => index);

export function ListSkeleton() {
  return (
    <div role="status" className="divide-y">
      <span className="sr-only">Loading conversations</span>
      {rows(6).map((row) => (
        <div key={row} className="space-y-2 px-3 py-3">
          <div className="flex justify-between gap-6">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-4 w-16" />
          </div>
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading the conversation</span>
      <div className="border-b px-4 py-4">
        <Skeleton className="h-5 w-48" />
      </div>
      <div className="space-y-2 border-b px-4 py-4">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <div className="flex flex-col gap-4 px-4 py-4">
        <Skeleton className="h-9 w-2/5 rounded-xl" />
        <Skeleton className="h-14 w-1/2 self-end rounded-xl" />
        <Skeleton className="h-9 w-1/3 rounded-xl" />
      </div>
    </div>
  );
}

export function EntriesSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Loading entries</span>
      <Skeleton className="mb-3 h-5 w-32" />
      <div className="divide-y rounded-xl border">
        {rows(4).map((row) => (
          <div key={row} className="space-y-2 px-4 py-4">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <main role="status" className="h-dvh bg-background">
      <span className="sr-only">Checking your login</span>
      <div className="flex items-center gap-6 border-b bg-muted px-4 py-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="hidden h-8 w-56 sm:block" />
      </div>
      <div className="space-y-4 p-4">
        <Skeleton className="h-9 w-72 max-w-full" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-4 w-2/5" />
      </div>
    </main>
  );
}
