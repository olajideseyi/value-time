create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  company text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clients_id_user_id_key unique (id, user_id)
);
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid,
  name text not null,
  description text,
  status text not null default 'planning' check (status in ('planning','active','on_hold','completed','cancelled')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  start_date date,
  due_date date,
  budget numeric(12,2),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_id_user_id_key unique (id, user_id),
  constraint projects_client_owner_fkey foreign key (client_id,user_id) references public.clients(id,user_id) on delete set null
);
alter table public.tasks add column if not exists project_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='tasks_project_owner_fkey') then
    alter table public.tasks add constraint tasks_project_owner_fkey foreign key (project_id,user_id) references public.projects(id,user_id) on delete set null;
  end if;
end $$;
create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid,
  title text not null,
  agenda text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text,
  meeting_url text,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint meetings_client_owner_fkey foreign key (client_id,user_id) references public.clients(id,user_id) on delete set null
);
create index if not exists clients_user_created_idx on public.clients(user_id,created_at desc);
create index if not exists projects_user_status_idx on public.projects(user_id,status,due_date);
create index if not exists meetings_user_starts_idx on public.meetings(user_id,starts_at);
create index if not exists tasks_user_project_idx on public.tasks(user_id,project_id);
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.meetings enable row level security;
drop policy if exists "Users manage their own clients" on public.clients;
create policy "Users manage their own clients" on public.clients for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage their own projects" on public.projects;
create policy "Users manage their own projects" on public.projects for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Users manage their own meetings" on public.meetings;
create policy "Users manage their own meetings" on public.meetings for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select,insert,update,delete on public.clients, public.projects, public.meetings to authenticated;
