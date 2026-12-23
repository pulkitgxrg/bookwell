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
