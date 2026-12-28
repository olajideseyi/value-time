-- Project collaboration: invitations, memberships, assigned work and activity.
create table if not exists public.project_members (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 email text not null,
 role text not null default 'member' check (role in ('admin','member','viewer')),
 invited_by uuid not null references auth.users(id),
 joined_at timestamptz not null default now(),
 unique(project_id,user_id),
 unique(project_id,email)
);
create table if not exists public.project_invitations (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 invited_email text not null,
 role text not null default 'member' check (role in ('admin','member','viewer')),
 invited_by uuid not null references auth.users(id) on delete cascade,
 status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
 accepted_user_id uuid references auth.users(id) on delete set null,
 token uuid not null default gen_random_uuid() unique,
 expires_at timestamptz not null default now() + interval '7 days',
 created_at timestamptz not null default now()
);
create unique index if not exists project_invites_pending_unique on public.project_invitations(project_id,lower(invited_email)) where status='pending';
create table if not exists public.project_activity (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 actor_user_id uuid not null references auth.users(id) on delete cascade,
 actor_email text,
 event_type text not null,
 message text not null,
 metadata jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now()
);
alter table public.tasks add column if not exists assigned_to uuid references auth.users(id) on delete set null;
create index if not exists project_members_user_idx on public.project_members(user_id,project_id);
create index if not exists project_invitations_email_idx on public.project_invitations(lower(invited_email),status,expires_at);
create index if not exists project_activity_project_created_idx on public.project_activity(project_id,created_at desc);
create index if not exists tasks_assigned_to_idx on public.tasks(assigned_to,due_at);
create index if not exists project_activity_actor_user_idx on public.project_activity(actor_user_id);
create index if not exists project_invitations_accepted_user_idx on public.project_invitations(accepted_user_id);
create index if not exists project_invitations_invited_by_idx on public.project_invitations(invited_by);
create index if not exists project_members_invited_by_idx on public.project_members(invited_by);
create index if not exists projects_client_id_user_idx on public.projects(client_id,user_id);
create index if not exists tasks_project_id_user_idx on public.tasks(project_id,user_id);
create index if not exists meetings_client_id_user_idx on public.meetings(client_id,user_id);
create index if not exists projects_client_id_user_idx on public.projects(client_id,user_id);
create index if not exists tasks_project_id_user_idx on public.tasks(project_id,user_id);
create index if not exists meetings_client_id_user_idx on public.meetings(client_id,user_id);
alter table public.project_members enable row level security;
alter table public.project_invitations enable row level security;
alter table public.project_activity enable row level security;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create or replace function private.is_project_owner(p_project_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.projects p where p.id=p_project_id and p.user_id=(select auth.uid())) $$;
create or replace function private.is_project_member(p_project_id uuid)
returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.project_members pm where pm.project_id=p_project_id and pm.user_id=(select auth.uid())) $$;
revoke all on function private.is_project_owner(uuid) from public;
revoke all on function private.is_project_member(uuid) from public;
grant execute on function private.is_project_owner(uuid),private.is_project_member(uuid) to authenticated;
drop policy if exists "Project owners manage collaborators" on public.project_members;
drop policy if exists "Project collaborators view their team" on public.project_members;
create policy "Project owners manage collaborators" on public.project_members for all to authenticated using (private.is_project_owner(project_id)) with check (private.is_project_owner(project_id));
create policy "Collaborators view their own membership" on public.project_members for select to authenticated using (user_id=(select auth.uid()));
create policy "Invitees join accepted projects" on public.project_members for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(
  select 1 from public.project_invitations i where i.project_id=project_members.project_id
  and i.accepted_user_id=(select auth.uid()) and i.status='accepted'
  and lower(i.invited_email)=lower(coalesce((select auth.jwt()->>'email'),''))
 )
);
drop policy if exists "Project owners manage invitations" on public.project_invitations;
create policy "Project owners manage invitations" on public.project_invitations for all to authenticated using (private.is_project_owner(project_id)) with check (private.is_project_owner(project_id));
drop policy if exists "Invitees view their invitations" on public.project_invitations;
create policy "Invitees view their invitations" on public.project_invitations for select to authenticated using (
 lower(invited_email)=lower(coalesce(auth.jwt()->>'email','')) and
 (status='pending' and expires_at>now() or accepted_user_id=(select auth.uid()))
);
drop policy if exists "Invitees accept their invitations" on public.project_invitations;
create policy "Invitees accept their invitations" on public.project_invitations for update to authenticated
 using (lower(invited_email)=lower(coalesce(auth.jwt()->>'email','')) and status='pending' and expires_at>now())
 with check (lower(invited_email)=lower(coalesce(auth.jwt()->>'email','')) and status='accepted' and accepted_user_id=(select auth.uid()));
drop policy if exists "Project members view shared projects" on public.projects;
create policy "Project members view shared projects" on public.projects for select to authenticated using (private.is_project_member(id));
drop policy if exists "Project invitees preview invited projects" on public.projects;
create policy "Project invitees preview invited projects" on public.projects for select to authenticated using (
 exists(select 1 from public.project_invitations i where i.project_id=projects.id and lower(i.invited_email)=lower(coalesce(auth.jwt()->>'email','')) and i.status='pending' and i.expires_at>now())
);
drop policy if exists "Project members view shared tasks" on public.tasks;
create policy "Project members view shared tasks" on public.tasks for select to authenticated using (project_id is not null and private.is_project_member(project_id));
drop policy if exists "Assigned project members update their tasks" on public.tasks;
create policy "Assigned project members update their tasks" on public.tasks for update to authenticated
 using (assigned_to=(select auth.uid()) and project_id is not null and exists(select 1 from public.project_members pm where pm.project_id=tasks.project_id and pm.user_id=(select auth.uid()) and pm.role in ('admin','member')))
 with check (assigned_to=(select auth.uid()) and project_id is not null and exists(select 1 from public.project_members pm where pm.project_id=tasks.project_id and pm.user_id=(select auth.uid()) and pm.role in ('admin','member')));
drop policy if exists tasks_insert_own on public.tasks;
create policy tasks_insert_own on public.tasks for insert to authenticated with check (
 user_id=(select auth.uid()) and (project_id is null or private.is_project_owner(project_id))
 and (assigned_to is null or exists(select 1 from public.project_members pm where pm.project_id=tasks.project_id and pm.user_id=tasks.assigned_to))
);
drop policy if exists tasks_update_own on public.tasks;
create policy tasks_update_own on public.tasks for update to authenticated using (user_id=(select auth.uid())) with check (
 user_id=(select auth.uid()) and (project_id is null or private.is_project_owner(project_id))
 and (assigned_to is null or exists(select 1 from public.project_members pm where pm.project_id=tasks.project_id and pm.user_id=tasks.assigned_to))
);
drop policy if exists "Project members create their assigned tasks" on public.tasks;
create policy "Project members create their assigned tasks" on public.tasks for insert to authenticated with check (
 user_id=(select auth.uid()) and project_id is not null and assigned_to=(select auth.uid()) and exists(select 1 from public.project_members pm where pm.project_id=tasks.project_id and pm.user_id=(select auth.uid()) and pm.role in ('admin','member'))
);
drop policy if exists "Project owners view team-created tasks" on public.tasks;
create policy "Project owners view team-created tasks" on public.tasks for select to authenticated using (project_id is not null and private.is_project_owner(project_id));
drop policy if exists "Project owners update team tasks" on public.tasks;
create policy "Project owners update team tasks" on public.tasks for update to authenticated using (project_id is not null and private.is_project_owner(project_id)) with check (project_id is not null and private.is_project_owner(project_id) and (assigned_to is null or exists(select 1 from public.project_members pm where pm.project_id=tasks.project_id and pm.user_id=tasks.assigned_to and pm.role in ('admin','member'))));
drop policy if exists "Project owners delete team tasks" on public.tasks;
create policy "Project owners delete team tasks" on public.tasks for delete to authenticated using (project_id is not null and private.is_project_owner(project_id));
drop policy if exists "Project members view activity" on public.project_activity;
create policy "Project members view activity" on public.project_activity for select to authenticated using (private.is_project_owner(project_id) or private.is_project_member(project_id));
drop policy if exists "Project members add activity" on public.project_activity;
create policy "Project members add activity" on public.project_activity for insert to authenticated with check (
 actor_user_id=(select auth.uid()) and (private.is_project_owner(project_id) or private.is_project_member(project_id))
);
grant select,insert,delete on public.project_invitations to authenticated;
grant update(status,accepted_user_id) on public.project_invitations to authenticated;
grant select,insert,update,delete on public.project_members to authenticated;
grant select,insert on public.project_activity to authenticated;
revoke update,delete on public.project_activity from authenticated;
create or replace function public.accept_project_invitation(invitation_id uuid)
returns uuid language plpgsql security invoker set search_path=''
as $$
declare v_project_id uuid; v_email text; v_role text; v_inviter uuid;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required'; end if;
 select i.project_id,i.invited_email,i.role,i.invited_by into v_project_id,v_email,v_role,v_inviter
 from public.project_invitations i where i.id=invitation_id
 and lower(i.invited_email)=lower(coalesce(auth.jwt()->>'email',''))
 and i.status='pending' and i.expires_at>now() for update;
 if not found then raise exception 'Invitation is invalid, expired, or belongs to another account'; end if;
 update public.project_invitations set status='accepted',accepted_user_id=(select auth.uid()) where id=invitation_id;
 insert into public.project_members(project_id,user_id,email,role,invited_by)
 values(v_project_id,(select auth.uid()),lower(v_email),v_role,v_inviter)
 on conflict(project_id,user_id) do nothing;
 return v_project_id;
end;
$$;
revoke all on function public.accept_project_invitation(uuid) from public;
grant execute on function public.accept_project_invitation(uuid) to authenticated;
grant select,insert,update,delete on public.project_members to authenticated;
