-- CivicAssist AI V2.0 — Migration 0002: Uploaded Documents, Feedback, AI Error Logs & Audit Logs

create table public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  file_name text not null,
  mime_type text not null check (mime_type in ('application/pdf', 'image/jpeg', 'image/png', 'text/plain')),
  file_size_bytes integer not null check (file_size_bytes > 0 and file_size_bytes <= 10485760),
  extracted_text text,
  simplified_summary jsonb,
  language text not null default 'te' check (language in ('te', 'en', 'hi')),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

create index idx_uploaded_documents_user_id on public.uploaded_documents(user_id);

create table public.citizen_feedback (
  id uuid primary key default gen_random_uuid(),
  knowledge_item_id uuid references public.knowledge_items(id) on delete set null,
  rating integer check (rating between 1 and 5),
  feedback_type text not null default 'accuracy' check (feedback_type in ('accuracy', 'outdated_link', 'helpful', 'ai_quality')),
  comment text not null,
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

create index idx_citizen_feedback_status on public.citizen_feedback(status);

create table public.ai_error_logs (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null,
  language text not null default 'te',
  error_code text not null,
  error_message text not null,
  created_at timestamptz not null default now()
);

create index idx_ai_error_logs_created_at on public.ai_error_logs(created_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_role public.user_role,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_audit_logs_created_at on public.audit_logs(created_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents-temp', 'documents-temp', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;
