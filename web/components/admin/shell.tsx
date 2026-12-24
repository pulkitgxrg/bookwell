"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { Wordmark } from "@/components/notices";
import { Button } from "@/components/ui/button";
import { errorMessage, fetchJson, RequestError } from "@/lib/fetch-json";
import { DashboardSkeleton } from "./skeletons";
import { POLL_MS } from "./ui";

const LOGIN_PATH = "/admin/login";
const LINKS = [
  { href: "/admin", label: "Conversations" },
  { href: "/admin/knowledge-base", label: "Knowledge base" },
];

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const me = useQuery({
    queryKey: ["admin", "me"],
    queryFn: () => fetchJson<{ username: string }>("/api/admin/me"),
    refetchInterval: POLL_MS,
  });

  const logout = useMutation({
    mutationFn: () => fetchJson("/api/admin/logout", "POST"),
    onSuccess: () => window.location.replace(LOGIN_PATH),
  });
  
  const username = me.data?.username;
  const loginExpired = me.error instanceof RequestError && me.error.status === 401;
  const error = logout.error ?? me.error;

  useEffect(() => {
    if (loginExpired && username === undefined) window.location.replace(LOGIN_PATH);
  }, [loginExpired, username]);

  useEffect(() => {
    const reload = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };

    window.addEventListener("pageshow", reload);

    return () => window.removeEventListener("pageshow", reload);
  }, []);

  if (username === undefined) {
    if (!error || loginExpired) return <DashboardSkeleton />;

    return (
      <main className="p-6">
        <p role="alert">{errorMessage(error)}</p>
        <Button variant="outline" className="mt-4 h-9 px-3" onClick={() => void me.refetch()}>
          Try again
        </Button>
      </main>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b bg-muted px-4 py-2">
        <Wordmark />
        <nav aria-label="Dashboard" className="order-last flex w-full gap-1 sm:order-none sm:w-auto">
          {LINKS.map(({ href, label }) => (
            <a
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              className={cn(
                "rounded-lg px-3 py-2 text-sm outline-none hover:bg-background focus-visible:ring-3 focus-visible:ring-ring",
                pathname === href && "bg-background font-medium",
              )}
            >
              {label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-muted-foreground sm:inline">{username}</span>
          <Button variant="outline" className="h-9 px-3" disabled={logout.isPending} onClick={() => logout.mutate()}>
            Log out
          </Button>
        </div>
      </header>

      {loginExpired ? (
        <p role="alert" className="border-b bg-accent px-4 py-2.5 text-sm">
          Your login has ended.{" "}
          <a href={LOGIN_PATH} target="_blank" className="font-medium text-brand-text underline underline-offset-4">
            Log in again in a new tab
          </a>
          , then come back here. Nothing you have typed is lost.
        </p>
      ) : (
        error && (
          <p role="alert" className="border-b px-4 py-2.5 text-sm text-destructive">
            {errorMessage(error)}
          </p>
        )
      )}

      <main className="min-h-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
