-- CivicAssist AI V2.0 — Migration 0001: Profiles & Centralized Government Knowledge Base
create extension if not exists "pgcrypto";

create type public.user_role as enum ('citizen', 'reviewer', 'administrator');
create type public.service_type as enum ('welfare_scheme', 'educational_assistance');
create type public.gov_level as enum ('central', 'state', 'joint');
create type public.verification_status as enum ('verified', 'unverified', 'outdated');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.user_role not null default 'citizen',
  full_name text not null default '',
  preferred_language text not null default 'te' check (preferred_language in ('te', 'en', 'hi')),
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, preferred_language)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'preferred_language', 'te')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Centralized Knowledge Base (Shared by Government & Welfare Schemes + Educational Assistance + AI RAG)
create table public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  service_type public.service_type not null,
  official_scheme_name text not null,
  official_scheme_name_te text not null,
  official_scheme_name_hi text not null default '',
  category text not null,
  subcategory text not null default '',
  government_level public.gov_level not null default 'state',
  state text not null default 'Andhra Pradesh',
  department text not null,
  department_te text not null default '',
  description text not null,
  description_te text not null,
  description_hi text not null default '',
  target_beneficiaries text not null,
  target_beneficiaries_te text not null default '',
  benefits text not null,
  benefits_te text not null,
  benefits_hi text not null default '',
  eligibility_conditions jsonb not null default '[]'::jsonb,
  eligibility_conditions_te jsonb not null default '[]'::jsonb,
  income_requirements text not null default 'No fixed income ceiling specified / check official portal',
  income_requirements_te text not null default '',
  required_documents jsonb not null default '[]'::jsonb,
  required_documents_te jsonb not null default '[]'::jsonb,
  application_procedure jsonb not null default '[]'::jsonb,
  application_procedure_te jsonb not null default '[]'::jsonb,
  application_deadline text,
  official_application_url text not null,
  official_source_url text not null,
  source_document text not null default '',
  last_verified_at timestamptz not null default now(),
  verification_status public.verification_status not null default 'verified',
  is_popular boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_knowledge_service_type on public.knowledge_items(service_type);
create index idx_knowledge_category on public.knowledge_items(category);
create index idx_knowledge_verification_status on public.knowledge_items(verification_status);

create trigger trg_knowledge_items_updated_at
  before update on public.knowledge_items
  for each row execute function public.set_updated_at();

create table public.eligibility_rules (
  id uuid primary key default gen_random_uuid(),
  knowledge_item_id uuid not null unique references public.knowledge_items(id) on delete cascade,
  min_age integer,
  max_age integer,
  max_annual_income numeric(12, 2),
  occupations text[] not null default '{}',
  education_levels text[] not null default '{}',
  institution_types text[] not null default '{}',
  allowed_states text[] not null default '{}',
  require_rice_or_bpl_card boolean not null default false,
  require_landholding boolean not null default false,
  gender_filter text not null default 'all' check (gender_filter in ('all', 'female', 'male')),
  min_academic_percentage numeric(5, 2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_eligibility_rules_updated_at
  before update on public.eligibility_rules
  for each row execute function public.set_updated_at();
