import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { DemoLabel, EmergencyNotice, Wordmark } from "@/components/notices";
import { getClinics } from "@/lib/clinics";

export default async function Home() {
  const clinics = await getClinics();

  return (
    <div className="min-h-dvh bg-muted md:p-4">
      <div className="mx-auto flex min-h-dvh max-w-6xl flex-col bg-background md:min-h-[calc(100dvh-2rem)] md:rounded-3xl md:border">
        <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-b px-4 py-4 sm:px-8">
          <Wordmark />
          <DemoLabel />
        </header>

        <main className="flex-1 px-4 py-10 sm:px-8 sm:py-16">
          <h1 className="text-3xl font-light tracking-tight text-balance sm:text-5xl">
            Which clinic do you want to message?
          </h1>
          <p className="mt-4 max-w-prose text-muted-foreground">
            You will chat with an automated assistant. Clinic staff can join when you need a person.
          </p>
          {clinics.length === 0 ? (
            <p className="mt-10">There are no clinics yet.</p>
          ) : (
            <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {clinics.map((clinic) => (
                <li key={clinic.slug}>
                  <Link
                    href={`/c/${clinic.slug}`}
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
          )}
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t px-4 py-5 text-sm sm:px-8">
          <EmergencyNotice />
          <p className="text-muted-foreground">Every clinic here is fictional.</p>
        </footer>
      </div>
    </div>
  );
}
