import { Skeleton } from "@/components/ui/skeleton";

export function ChatSkeleton() {
  return (
    <div role="status" className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-6 pb-4 sm:px-8">
      <span className="sr-only">Loading your chat</span>
      <div className="flex flex-1 flex-col gap-4">
        <Skeleton className="h-11 w-2/5 self-end rounded-2xl" />
        <Skeleton className="h-20 w-3/5 rounded-2xl" />
        <Skeleton className="h-11 w-1/3 self-end rounded-2xl" />
      </div>
      <Skeleton className="h-28 rounded-3xl" />
    </div>
  );
}
