create table clinics (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  created_at timestamptz not null default now()
);

create table knowledge_base (
  id bigint generated always as identity primary key,
  clinic_id uuid not null references clinics(id) on delete cascade,
  section text not null,
  title text not null,
  content text not null,
  updated_at timestamptz not null default now(),
  unique (clinic_id, section, title)
);

create table conversations (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references clinics(id) on delete cascade,
  session_id uuid not null,
  status text not null default 'open' check (status in ('open', 'answered', 'escalated')),
  section text,
  proposed_action text,
  reason text,
  updated_at timestamptz not null default now(),
  unique (clinic_id, session_id)
);

create table messages (
  id bigint generated always as identity primary key,
  conversation_id uuid not null references conversations(id) on delete cascade,
  client_message_id uuid,
  reply_to bigint unique references messages(id) on delete cascade,
  sender text not null check (sender in ('patient', 'bot', 'staff')),
  content text not null,
  proposed_action text,
  created_at timestamptz not null default now(),
  unique (conversation_id, client_message_id)
);

alter table clinics enable row level security;
alter table knowledge_base enable row level security;
alter table conversations enable row level security;
alter table messages enable row level security;
