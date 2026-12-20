-- AgentGuard authenticated backend schema for Supabase PostgreSQL.
-- Apply only to a dedicated AgentGuard project. All browser roles are read-only;
-- Next.js server routes perform authorized mutations with the service role.

create table if not exists public.agentguard_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.agentguard_agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  provider text not null default 'mcp' check (provider in ('mcp', 'google', 'custom')),
  category text not null default 'AI agent',
  description text not null default '',
  status text not null default 'pending' check (status in ('active', 'paused', 'revoked', 'pending')),
  permissions jsonb not null default '[]'::jsonb,
  icon text not null default 'code',
  color text not null default 'green',
  key_prefix text not null default '',
  last_active timestamptz,
  spend numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Plaintext virtual keys are never stored. Only a SHA-256 hash and a safe prefix.
create table if not exists public.agentguard_gateway_keys (
  id uuid primary key default gen_random_uuid(),
  agent_id uuid not null references public.agentguard_agents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  key_hash text not null unique,
  key_prefix text not null,
  status text not null default 'active' check (status in ('active', 'revoked')),
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table if not exists public.agentguard_user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  global_kill_switch boolean not null default false,
  privacy jsonb not null default '{"enabled":true,"card":true,"cnic":true,"password":true,"id":true}'::jsonb,
  monthly_spend_limit numeric not null default 200,
  updated_at timestamptz not null default now()
);

create table if not exists public.agentguard_guard_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null default '',
  rule_type text not null check (rule_type in ('spend', 'approval', 'privacy', 'delete')),
  enabled boolean not null default true,
  value text,
  config jsonb not null default '{}'::jsonb,
  icon text not null default 'message',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Recipient history is used by the server to decide whether approval is needed.
create table if not exists public.agentguard_recipients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid not null references public.agentguard_agents(id) on delete cascade,
  email text not null,
  verified boolean not null default false,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, agent_id, email)
);

-- Security events are insert-only through the server. Raw payloads and secrets
-- must never be written to metadata or detail columns.
create table if not exists public.agentguard_activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid references public.agentguard_agents(id) on delete set null,
  agent_name text not null,
  action text not null,
  title text not null,
  detail text not null default '',
  status text not null check (status in ('allowed', 'blocked', 'review', 'redacted')),
  amount numeric,
  sensitive_types jsonb not null default '[]'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  source text not null default 'dashboard',
  request_id text,
  approval_id uuid,
  created_at timestamptz not null default now()
);

-- Only redacted payloads and a request hash are retained for approval/replay checks.
create table if not exists public.agentguard_approval_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid references public.agentguard_agents(id) on delete set null,
  agent_name text not null,
  action text not null,
  request_hash text not null,
  redacted_payload text not null default '',
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'expired', 'used')),
  created_by uuid not null references auth.users(id),
  decided_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  decided_at timestamptz
);

-- No authenticated/anon role can read this table. Server-only AES-256-GCM envelopes.
create table if not exists public.agentguard_integration_credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  agent_id uuid references public.agentguard_agents(id) on delete cascade,
  provider text not null,
  scopes jsonb not null default '[]'::jsonb,
  ciphertext text not null,
  iv text not null,
  auth_tag text not null,
  key_id text not null,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agentguard_agents_user_idx on public.agentguard_agents (user_id, created_at desc);
create index if not exists agentguard_keys_hash_idx on public.agentguard_gateway_keys (key_hash);
create index if not exists agentguard_keys_agent_idx on public.agentguard_gateway_keys (agent_id, status);
create index if not exists agentguard_rules_user_idx on public.agentguard_guard_rules (user_id, created_at);
create index if not exists agentguard_activity_user_created_idx on public.agentguard_activity_events (user_id, created_at desc);
create index if not exists agentguard_approvals_user_status_idx on public.agentguard_approval_requests (user_id, status, created_at desc);
create index if not exists agentguard_recipients_lookup_idx on public.agentguard_recipients (user_id, agent_id, email);
create unique index if not exists agentguard_one_active_key_idx on public.agentguard_gateway_keys (agent_id) where status = 'active';

-- Create a profile automatically for each Supabase Auth user.
create or replace function public.agentguard_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.agentguard_profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists agentguard_on_auth_user_created on auth.users;
create trigger agentguard_on_auth_user_created
  after insert on auth.users
  for each row execute function public.agentguard_handle_new_user();

alter table public.agentguard_profiles enable row level security;
alter table public.agentguard_agents enable row level security;
alter table public.agentguard_gateway_keys enable row level security;
alter table public.agentguard_user_settings enable row level security;
alter table public.agentguard_guard_rules enable row level security;
alter table public.agentguard_recipients enable row level security;
alter table public.agentguard_activity_events enable row level security;
alter table public.agentguard_approval_requests enable row level security;
alter table public.agentguard_integration_credentials enable row level security;

-- User-level read policies. There are deliberately no browser write policies:
-- mutations require an authenticated Next.js route and server-side authorization.
drop policy if exists "agentguard_profiles_select_own" on public.agentguard_profiles;
create policy "agentguard_profiles_select_own" on public.agentguard_profiles
  for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "agentguard_agents_select_own" on public.agentguard_agents;
create policy "agentguard_agents_select_own" on public.agentguard_agents
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "agentguard_settings_select_own" on public.agentguard_user_settings;
create policy "agentguard_settings_select_own" on public.agentguard_user_settings
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "agentguard_rules_select_own" on public.agentguard_guard_rules;
create policy "agentguard_rules_select_own" on public.agentguard_guard_rules
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "agentguard_recipients_select_own" on public.agentguard_recipients;
create policy "agentguard_recipients_select_own" on public.agentguard_recipients
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "agentguard_activity_select_own" on public.agentguard_activity_events;
create policy "agentguard_activity_select_own" on public.agentguard_activity_events
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "agentguard_approvals_select_own" on public.agentguard_approval_requests;
create policy "agentguard_approvals_select_own" on public.agentguard_approval_requests
  for select to authenticated using ((select auth.uid()) = user_id);

-- Revoke default Supabase privileges, then grant only the intended read access.
revoke all on public.agentguard_profiles, public.agentguard_agents, public.agentguard_gateway_keys,
  public.agentguard_user_settings, public.agentguard_guard_rules, public.agentguard_recipients,
  public.agentguard_activity_events, public.agentguard_approval_requests,
  public.agentguard_integration_credentials from anon, authenticated;
grant select on public.agentguard_profiles, public.agentguard_agents, public.agentguard_user_settings,
  public.agentguard_guard_rules, public.agentguard_recipients, public.agentguard_activity_events,
  public.agentguard_approval_requests to authenticated;
grant all on public.agentguard_profiles, public.agentguard_agents, public.agentguard_gateway_keys,
  public.agentguard_user_settings, public.agentguard_guard_rules, public.agentguard_recipients,
  public.agentguard_activity_events, public.agentguard_approval_requests,
  public.agentguard_integration_credentials to service_role;

-- Keep secrets out of logs and client responses by construction.
comment on table public.agentguard_gateway_keys is 'SHA-256 hashes only; plaintext virtual keys are returned once at creation.';
comment on table public.agentguard_integration_credentials is 'Server-only AES-256-GCM encrypted integration credentials.';
comment on table public.agentguard_activity_events is 'Sanitized security events; no raw payloads or credentials.';
