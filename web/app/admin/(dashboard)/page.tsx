import type { Metadata } from "next";
import { Suspense } from "react";
import { Conversations } from "@/components/admin/conversations";
import { getClinics } from "@/lib/clinics";

export const metadata: Metadata = { title: "Conversations" };

export default async function ConversationsPage() {
  const clinics = await getClinics();
  return (
    <Suspense>
      <Conversations clinics={clinics} />
    </Suspense>
  );
}
