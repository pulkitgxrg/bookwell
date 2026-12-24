import { ChatFrame } from "@/components/chat/chat-frame";
import { ChatSkeleton } from "@/components/chat/chat-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <ChatFrame title={<Skeleton className="h-5 w-44" />}>
      <ChatSkeleton />
    </ChatFrame>
  );
}
