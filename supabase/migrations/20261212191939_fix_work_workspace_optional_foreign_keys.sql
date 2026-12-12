alter table public.projects drop constraint if exists projects_client_owner_fkey;
alter table public.projects add constraint projects_client_owner_fkey foreign key (client_id,user_id) references public.clients(id,user_id) on delete set null (client_id);
alter table public.tasks drop constraint if exists tasks_project_owner_fkey;
alter table public.tasks add constraint tasks_project_owner_fkey foreign key (project_id,user_id) references public.projects(id,user_id) on delete set null (project_id);
alter table public.meetings drop constraint if exists meetings_client_owner_fkey;
alter table public.meetings add constraint meetings_client_owner_fkey foreign key (client_id,user_id) references public.clients(id,user_id) on delete set null (client_id);
