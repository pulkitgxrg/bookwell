import type { Metadata } from "next";
import { KnowledgeBase } from "@/components/admin/knowledge-base";
import { getClinics } from "@/lib/clinics";

export const metadata: Metadata = { title: "Knowledge base" };

export default async function KnowledgeBasePage({ searchParams }: PageProps<"/admin/knowledge-base">) {
  const [clinics, { clinic }] = await Promise.all([getClinics(), searchParams]);
  const selected = clinics.find((item) => item.slug === clinic);
  
  return <KnowledgeBase clinics={clinics} clinic={selected} />;
}
