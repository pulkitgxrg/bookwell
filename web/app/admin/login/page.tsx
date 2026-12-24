import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/login-form";
import { Wordmark } from "@/components/notices";

export const metadata: Metadata = { title: "Staff login" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-muted p-4">
      <div className="w-full max-w-sm rounded-3xl border bg-background p-6 sm:p-8">
        <Wordmark />
        <h1 className="mt-8 text-2xl font-light tracking-tight">Staff login</h1>
        <LoginForm />
      </div>
    </main>
  );
}
