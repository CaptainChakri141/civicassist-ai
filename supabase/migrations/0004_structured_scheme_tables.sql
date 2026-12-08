-- CivicAssist AI V2.0 — Migration 0004: Normalized 8-Sector Government Scheme Database Extensions

do $$
begin
  alter type public.verification_status add value if not exists 'partially_verified';
  alter type public.verification_status add value if not exists 'pending_verification';
  alter type public.verification_status add value if not exists 'inactive';
  alter type public.verification_status add value if not exists 'temporarily_closed';
exception
  when duplicate_object then null;
end $$;

alter table public.knowledge_items
  add column if not exists short_name text not null default '',
  add column if not exists scheme_type text not null default 'welfare',
  add column if not exists responsible_ministry text not null default '',
  add column if not exists benefit_type text not null default 'direct_cash_assistance',
  add column if not exists benefit_amount text not null default '',
  add column if not exists benefit_frequency text not null default '',
  add column if not exists benefit_duration text not null default '',
  add column if not exists payment_method text not null default '',
  add column if not exists application_status text not null default 'ongoing',
  add column if not exists application_mode text not null default 'multiple_channels',
  add column if not exists official_status_tracking_url text,
  add column if not exists official_guidelines_url text,
  add column if not exists offline_application_locations text not null default '',
  add column if not exists responsible_authority text not null default '',
  add column if not exists helpline_number text;

-- G. scheme_categories (8 beneficiary sectors)
create table if not exists public.scheme_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name_en text not null,
  name_te text not null,
  name_hi text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- H. scheme_category_mapping (allows multi-sector membership without duplicating master scheme records)
create table if not exists public.scheme_category_mapping (
  scheme_id uuid not null references public.knowledge_items(id) on delete cascade,
  category_id uuid not null references public.scheme_categories(id) on delete cascade,
  primary key (scheme_id, category_id)
);

-- B. scheme_eligibility
create table if not exists public.scheme_eligibility (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null unique references public.knowledge_items(id) on delete cascade,
  eligible_age_minimum integer,
  eligible_age_maximum integer,
  gender_requirement text not null default 'Not applicable',
  occupation_requirement text not null default 'Not applicable',
  education_requirement text not null default 'Not applicable',
  income_requirement text not null default 'Not applicable',
  residence_requirement text not null default 'India',
  category_requirement text not null default 'All eligible categories',
  landholding_requirement text not null default 'Not applicable',
  other_eligibility_conditions text[] not null default '{}',
  exclusion_conditions text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- C. scheme_benefits
create table if not exists public.scheme_benefits (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null unique references public.knowledge_items(id) on delete cascade,
  benefit_type text not null,
  benefit_amount text not null,
  benefit_frequency text not null,
  benefit_duration text not null default 'Ongoing / per scheme cycle',
  payment_method text not null,
  additional_benefits text not null default '',
  benefit_conditions text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- D. scheme_documents
create table if not exists public.scheme_documents (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.knowledge_items(id) on delete cascade,
  document_name text not null,
  document_name_te text not null default '',
  document_description text not null default '',
  mandatory_or_optional text not null default 'mandatory' check (mandatory_or_optional in ('mandatory', 'optional', 'conditional')),
  applicable_beneficiary_type text not null default 'All applicants',
  verification_notes text not null default '',
  sort_order integer not null default 0
);
create index if not exists idx_scheme_documents_scheme_id on public.scheme_documents(scheme_id);

-- E. scheme_application_steps
create table if not exists public.scheme_application_steps (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.knowledge_items(id) on delete cascade,
  step_number integer not null check (step_number >= 1),
  step_text_en text not null,
  step_text_te text not null default '',
  step_text_hi text not null default ''
);
create index if not exists idx_scheme_application_steps_scheme_id on public.scheme_application_steps(scheme_id, step_number);

-- F. scheme_sources
create table if not exists public.scheme_sources (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.knowledge_items(id) on delete cascade,
  official_source_name text not null,
  official_source_url text not null,
  official_guidelines_url text,
  official_notification_url text,
  source_document_name text not null default '',
  source_publication_date date,
  source_last_updated date,
  last_verified_at timestamptz not null default now(),
  verification_status text not null default 'verified',
  verification_notes text not null default ''
);
create index if not exists idx_scheme_sources_scheme_id on public.scheme_sources(scheme_id);

-- I. scheme_verification_history
create table if not exists public.scheme_verification_history (
  id uuid primary key default gen_random_uuid(),
  scheme_id uuid not null references public.knowledge_items(id) on delete cascade,
  verified_by uuid references auth.users(id) on delete set null,
  previous_status text,
  new_status text not null,
  verification_notes text not null default '',
  verified_at timestamptz not null default now()
);
create index if not exists idx_scheme_verification_history_scheme_id on public.scheme_verification_history(scheme_id, verified_at desc);

-- RLS Policies for extended tables
alter table public.scheme_categories enable row level security;
alter table public.scheme_category_mapping enable row level security;
alter table public.scheme_eligibility enable row level security;
alter table public.scheme_benefits enable row level security;
alter table public.scheme_documents enable row level security;
alter table public.scheme_application_steps enable row level security;
alter table public.scheme_sources enable row level security;
alter table public.scheme_verification_history enable row level security;

create policy "Public read scheme_categories" on public.scheme_categories for select using (true);
create policy "Public read scheme_category_mapping" on public.scheme_category_mapping for select using (true);
create policy "Public read scheme_eligibility" on public.scheme_eligibility for select using (true);
create policy "Public read scheme_benefits" on public.scheme_benefits for select using (true);
create policy "Public read scheme_documents" on public.scheme_documents for select using (true);
create policy "Public read scheme_application_steps" on public.scheme_application_steps for select using (true);
create policy "Public read scheme_sources" on public.scheme_sources for select using (true);
create policy "Public read scheme_verification_history" on public.scheme_verification_history for select using (true);

create policy "Admin manage scheme_categories" on public.scheme_categories for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin manage scheme_category_mapping" on public.scheme_category_mapping for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin manage scheme_eligibility" on public.scheme_eligibility for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin manage scheme_benefits" on public.scheme_benefits for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin manage scheme_documents" on public.scheme_documents for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin manage scheme_application_steps" on public.scheme_application_steps for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin manage scheme_sources" on public.scheme_sources for all using (public.is_admin_or_reviewer()) with check (public.is_admin_or_reviewer());
create policy "Admin insert scheme_verification_history" on public.scheme_verification_history for insert with check (public.is_admin_or_reviewer());
