import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Chat } from "@/components/chat/chat";
import { DemoLabel, EmergencyNotice, Wordmark } from "@/components/notices";
import { getClinic } from "@/lib/clinics";

const ASSISTANT_NOTICE = "You are chatting with an automated assistant, not a person.";

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getClinic(slug);
  return { title: clinic?.name };
}

export default async function ChatPage({ params }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinic(slug);
  if (!clinic) notFound();

  return (
    <div className="flex h-dvh bg-muted md:p-4">
      <aside className="hidden w-64 shrink-0 flex-col gap-8 p-4 pr-8 md:flex">
        <Wordmark />
        <Link
          href="/"
          className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-2 outline-none hover:bg-background focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ArrowLeft aria-hidden className="size-4" />
          All clinics
        </Link>
        <div className="mt-auto space-y-4 border-t pt-5 text-sm">
          <p className="text-muted-foreground">{ASSISTANT_NOTICE}</p>
          <EmergencyNotice />
        </div>
      </aside>

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden bg-background md:rounded-3xl md:border">
        <header className="border-b">
          <div className="flex items-center gap-3 px-4 py-3 sm:px-8 md:py-5">
            <Link
              href="/"
              aria-label="All clinics"
              className="-ml-2 flex size-11 shrink-0 items-center justify-center rounded-lg outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring md:hidden"
            >
              <ArrowLeft aria-hidden className="size-5" />
            </Link>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
              <h1 className="text-lg leading-tight font-medium">{clinic.name}</h1>
              <DemoLabel />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t bg-muted px-4 py-2 text-xs md:hidden">
            <p className="text-muted-foreground">{ASSISTANT_NOTICE}</p>
            <EmergencyNotice />
          </div>
        </header>

        <Chat key={clinic.slug} slug={clinic.slug} />
      </main>
    </div>
  );
}
