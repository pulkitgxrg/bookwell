import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EmergencyNotice, Wordmark } from "@/components/notices";
import { Skeleton } from "@/components/ui/skeleton";
import { getClinics } from "@/lib/clinics";

export default function Home() {
  return (
    <div className="min-h-dvh bg-muted md:p-4">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col bg-background md:min-h-[calc(100dvh-2rem)] md:rounded-3xl md:border">
        <header className="border-b px-4 py-4 sm:px-8">
          <Wordmark />
        </header>

        <main className="flex-1 px-4 py-10 sm:px-8 sm:py-16">
          <h1 className="text-3xl font-light tracking-tight text-balance sm:text-5xl">
            Which clinic do you want to message?
          </h1>
          <p className="mt-4 max-w-prose text-muted-foreground">
            You will chat with an automated assistant. Clinic staff can join when you need a person.
          </p>
          <Suspense fallback={<ClinicsSkeleton />}>
            <Clinics />
          </Suspense>
        </main>

        <footer className="border-t px-4 py-5 text-sm sm:px-8">
          <EmergencyNotice />
        </footer>
      </div>
    </div>
  );
}

async function Clinics() {
  const clinics = await getClinics();
  if (clinics.length === 0) return <p className="mt-10">There are no clinics yet.</p>;

  return (
    <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {clinics.map((clinic) => (
        <li key={clinic.slug}>
          <Link
            href={`/chat/${clinic.slug}`}
            className="group flex h-full items-center justify-between gap-4 rounded-2xl border bg-muted px-5 py-6 text-lg transition-colors outline-none hover:border-primary hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring"
          >
            {clinic.name}
            <ArrowRight
              aria-hidden
              className="size-5 shrink-0 text-brand-text transition-transform duration-200 ease-out group-hover:translate-x-1"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ClinicsSkeleton() {
  return (
    <div role="status" className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <span className="sr-only">Loading clinics</span>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-19 rounded-2xl" />
      ))}
    </div>
  );
}
