"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, fetchJson, RequestError } from "@/lib/fetch-json";

const NO_COOKIE =
  "The browser did not keep the login cookie. When running on local http, set COOKIE_SECURE=false.";

export function LoginForm() {
  const router = useRouter();
  const login = useMutation({
    mutationFn: async (form: FormData) => {
      await fetchJson("/api/admin/login", "POST", {
        username: form.get("username"),
        password: form.get("password"),
      });
      await fetchJson("/api/admin/me").catch((reason) => {
        throw reason instanceof RequestError && reason.status === 401 ? new Error(NO_COOKIE) : reason;
      });
    },
    onSuccess: () => router.push("/admin"),
  });
  const isBusy = login.isPending || login.isSuccess;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    login.mutate(new FormData(event.currentTarget));
  };

  return (
    <form method="post" onSubmit={submit} className="mt-6 space-y-4">
      <label className="block space-y-1.5 text-sm">
        <span>Username</span>
        <Input name="username" autoComplete="username" autoCapitalize="none" required className="h-11" />
      </label>
      <label className="block space-y-1.5 text-sm">
        <span>Password</span>
        <Input name="password" type="password" autoComplete="current-password" required className="h-11" />
      </label>
      {login.error && (
        <p role="alert" className="text-sm text-destructive">
          {errorMessage(login.error)}
        </p>
      )}
      <Button type="submit" disabled={isBusy} className="h-11 w-full text-base">
        {isBusy ? "Logging in" : "Log in"}
      </Button>
    </form>
  );
}
