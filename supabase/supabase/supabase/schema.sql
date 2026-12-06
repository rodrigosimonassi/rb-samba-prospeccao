-- R.B Samba | Central de Prospecção
-- Execute no SQL Editor do seu projeto Supabase depois de criar o projeto.
create extension if not exists pgcrypto;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  city text not null,
  state text default 'SP',
  type text not null default 'Bar / Restaurante',
  potential text not null default 'Médio',
  contact_name text,
  phone text,
  instagram text,
  website text,
  stage text not null default 'Encontrado'
    check (stage in ('Encontrado','Contato identificado','Abordagem realizada','Em negociação','Proposta enviada','Show fechado','Sem interesse')),
  notes text,
  next_follow_up_at timestamptz,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.interactions (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('WhatsApp','Instagram','Telefone','E-mail','Presencial','Outro')),
  direction text not null check (direction in ('Enviado','Recebido','Nota interna')),
  message text,
  outcome text,
  created_at timestamptz not null default now()
);

alter table public.leads enable row level security;
alter table public.interactions enable row level security;

create policy "Users manage their own leads"
on public.leads for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users manage their own interactions"
on public.interactions for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create index if not exists leads_user_stage_idx on public.leads(user_id, stage);
create index if not exists leads_followup_idx on public.leads(next_follow_up_at);
create index if not exists interactions_lead_created_idx on public.interactions(lead_id, created_at desc);
