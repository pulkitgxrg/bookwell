export type Clinic = { slug: string; name: string };

export type ChatStatus = "open" | "answered" | "escalated";

export type Message = {
  id: number;
  client_message_id: string | null;
  sender: "patient" | "bot" | "staff";
  content: string;
  created_at: string;
};

export type ChatHistory = { status: ChatStatus; messages: Message[] };

export type ConversationSummary = {
  id: string;
  clinic_slug: string;
  clinic_name: string;
  status: ChatStatus;
  section: string | null;
  updated_at: string;
  last_sender: Message["sender"] | null;
  last_message: string | null;
};

export type Conversation = {
  id: string;
  clinic_slug: string;
  clinic_name: string;
  status: ChatStatus;
  section: string | null;
  reason: string | null;
  proposed_action: string | null;
  updated_at: string;
  messages: Message[];
};

export type Entry = {
  id: number;
  section: string;
  title: string;
  content: string;
  updated_at: string;
};
