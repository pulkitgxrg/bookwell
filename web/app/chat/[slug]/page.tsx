import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Chat } from "@/components/chat/chat";
import { ChatFrame } from "@/components/chat/chat-frame";
import { getClinic } from "@/lib/clinics";

export async function generateMetadata({ params }: PageProps<"/chat/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const clinic = await getClinic(slug);
  return { title: clinic?.name };
}

export default async function ChatPage({ params }: PageProps<"/chat/[slug]">) {
  const { slug } = await params;
  const clinic = await getClinic(slug);
  if (!clinic) notFound();

  return (
    <ChatFrame title={clinic.name}>
      <Chat key={clinic.slug} slug={clinic.slug} />
    </ChatFrame>
  );
}
