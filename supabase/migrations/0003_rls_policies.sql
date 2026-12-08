-- CivicAssist AI V2.0 — Migration 0003: Row Level Security (RLS)

create or replace function public.is_admin_or_reviewer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and not is_suspended
      and role in ('reviewer', 'administrator')
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and not is_suspended
      and role = 'administrator'
  );
$$;

alter table public.profiles enable row level security;
alter table public.knowledge_items enable row level security;
alter table public.eligibility_rules enable row level security;
alter table public.uploaded_documents enable row level security;
alter table public.citizen_feedback enable row level security;
alter table public.ai_error_logs enable row level security;
alter table public.audit_logs enable row level security;

-- Public read access to knowledge base (never requires login to browse schemes/scholarships)
create policy "Public read knowledge_items" on public.knowledge_items
  for select using (true);

create policy "Public read eligibility_rules" on public.eligibility_rules
  for select using (true);

-- Only authorized reviewers/admins can modify knowledge base records
create policy "Admin manage knowledge_items" on public.knowledge_items
  for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());

create policy "Admin manage eligibility_rules" on public.eligibility_rules
  for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());

-- Profiles
create policy "Users read own profile" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

create policy "Users update own language" on public.profiles
  for update using (id = auth.uid())
  with check (
    id = auth.uid()
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and is_suspended = (select p.is_suspended from public.profiles p where p.id = auth.uid())
  );

create policy "Admins manage profiles" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- Uploaded documents (private to uploader or admin)
create policy "Manage own uploaded_documents" on public.uploaded_documents
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id is null or user_id = auth.uid());

-- Citizen feedback (anyone can submit feedback; only admins/reviewers read & triage)
create policy "Anyone can submit citizen_feedback" on public.citizen_feedback
  for insert with check (true);

create policy "Staff read and update citizen_feedback" on public.citizen_feedback
  for select using (public.is_admin_or_reviewer());

create policy "Staff update citizen_feedback" on public.citizen_feedback
  for update using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());

-- AI error logs & Audit logs
create policy "Admins read ai_error_logs" on public.ai_error_logs
  for select using (public.is_admin_or_reviewer());

create policy "Insert ai_error_logs" on public.ai_error_logs
  for insert with check (true);

create policy "Admins read audit_logs" on public.audit_logs
  for select using (public.is_admin_or_reviewer());

create policy "Staff append audit_logs" on public.audit_logs
  for insert with check (public.is_admin_or_reviewer());
