-- Individual learning paths and nested chapters, sections, and activities.
insert into public.app_permissions (permission_key, module, description) values
  ('learning_paths.read', 'learning_paths', 'مشاهده مسیرهای یادگیری و پیشرفت هنرجویان'),
  ('learning_paths.create', 'learning_paths', 'تعریف هدف و مسیر یادگیری'),
  ('learning_paths.update', 'learning_paths', 'ویرایش و انتشار مسیرهای یادگیری')
on conflict (permission_key) do nothing;

insert into public.app_role_permissions (role_id, permission_id)
select r.id, p.id
from public.app_roles r
join public.app_permissions p on p.permission_key in (
  'learning_paths.read', 'learning_paths.create', 'learning_paths.update'
)
where r.code in ('super_admin', 'admin', 'manager')
on conflict do nothing;

create table public.learning_paths (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text check (description is null or char_length(description) <= 2000),
  category text not null default 'academic' check (category in ('academic', 'skill', 'personal', 'professional')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  starts_on date,
  ends_on date,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (starts_on is null or ends_on is null or ends_on >= starts_on)
);
create index learning_paths_student_status_idx on public.learning_paths(student_id, status, ends_on);
create index learning_paths_created_at_idx on public.learning_paths(created_at desc);
create trigger learning_paths_set_updated_at before update on public.learning_paths
for each row execute function private.set_updated_at();

create table public.learning_path_nodes (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  parent_id uuid,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  description text check (description is null or char_length(description) <= 1500),
  node_type text not null default 'task' check (node_type in ('chapter', 'section', 'video', 'lesson', 'task', 'practice', 'reading', 'project', 'milestone')),
  completion_mode text check (completion_mode is null or completion_mode in ('checkbox', 'count')),
  target_count integer check (target_count is null or target_count between 1 and 10000),
  unit_label text check (unit_label is null or char_length(unit_label) <= 40),
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes between 1 and 100000),
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint learning_path_nodes_id_path_unique unique (id, path_id),
  constraint learning_path_nodes_parent_same_path_fk foreign key (parent_id, path_id)
    references public.learning_path_nodes(id, path_id) on delete cascade,
  constraint learning_path_nodes_completion_shape check (
    (node_type in ('chapter', 'section') and completion_mode is null and target_count is null)
    or (node_type not in ('chapter', 'section') and completion_mode = 'checkbox' and target_count is null)
    or (node_type not in ('chapter', 'section') and completion_mode = 'count' and target_count is not null)
  )
);
create index learning_path_nodes_tree_idx on public.learning_path_nodes(path_id, parent_id, position, created_at);
create trigger learning_path_nodes_set_updated_at before update on public.learning_path_nodes
for each row execute function private.set_updated_at();

create table public.learning_path_progress (
  id uuid primary key default gen_random_uuid(),
  path_id uuid not null references public.learning_paths(id) on delete cascade,
  node_id uuid not null,
  student_id uuid not null references public.students(id) on delete cascade,
  is_completed boolean not null default false,
  completed_count integer not null default 0 check (completed_count >= 0),
  student_note text check (student_note is null or char_length(student_note) <= 500),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint learning_path_progress_once unique (node_id, student_id),
  constraint learning_path_progress_node_same_path_fk foreign key (node_id, path_id)
    references public.learning_path_nodes(id, path_id) on delete cascade
);
create index learning_path_progress_student_idx on public.learning_path_progress(student_id, path_id);

alter table public.learning_paths enable row level security;
alter table public.learning_path_nodes enable row level security;
alter table public.learning_path_progress enable row level security;

create policy "learning_paths_read_manager_or_student" on public.learning_paths for select to authenticated
using (
  (select private.has_permission('learning_paths.read'))
  or (status = 'published' and exists (
    select 1 from public.students s join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where s.id = learning_paths.student_id and s.auth_user_id = (select auth.uid()) and s.status = 'active'
  ))
);
create policy "learning_paths_create_manager" on public.learning_paths for insert to authenticated
with check ((select private.has_permission('learning_paths.create')) and created_by = (select auth.uid()));
create policy "learning_paths_update_manager" on public.learning_paths for update to authenticated
using ((select private.has_permission('learning_paths.update')))
with check ((select private.has_permission('learning_paths.update')));

create policy "learning_path_nodes_read_manager_or_student" on public.learning_path_nodes for select to authenticated
using (
  (select private.has_permission('learning_paths.read'))
  or exists (
    select 1 from public.learning_paths lp
    join public.students s on s.id = lp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where lp.id = learning_path_nodes.path_id and lp.status = 'published'
      and s.status = 'active' and s.auth_user_id = (select auth.uid())
  )
);
create policy "learning_path_nodes_create_manager" on public.learning_path_nodes for insert to authenticated
with check (
  (select private.has_permission('learning_paths.create'))
  and exists (select 1 from public.learning_paths lp where lp.id = learning_path_nodes.path_id and lp.created_by = (select auth.uid()))
);
create policy "learning_path_nodes_update_manager" on public.learning_path_nodes for update to authenticated
using ((select private.has_permission('learning_paths.update')))
with check ((select private.has_permission('learning_paths.update')));

create policy "learning_path_progress_read_manager_or_student" on public.learning_path_progress for select to authenticated
using (
  (select private.has_permission('learning_paths.read'))
  or exists (
    select 1 from public.learning_paths lp
    join public.students s on s.id = lp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where lp.id = learning_path_progress.path_id and s.id = learning_path_progress.student_id
      and lp.status = 'published' and s.status = 'active' and s.auth_user_id = (select auth.uid())
  )
);
revoke all on public.learning_paths, public.learning_path_nodes, public.learning_path_progress from anon, authenticated;
grant select, insert, update on public.learning_paths, public.learning_path_nodes to authenticated;
grant select on public.learning_path_progress to authenticated;

create or replace function public.set_learning_path_progress(
  p_node_id uuid, p_is_completed boolean, p_completed_count integer default 0, p_student_note text default null
) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v_student_id uuid; v_path_id uuid; v_completion_mode text; v_target_count integer;
  v_node_type text; v_starts_on date; v_ends_on date;
begin
  if (select auth.uid()) is null then raise exception 'not_authenticated'; end if;
  if p_is_completed is null or p_completed_count is null or p_completed_count < 0
     or char_length(coalesce(p_student_note, '')) > 500 then raise exception 'invalid_progress'; end if;

  select s.id, lp.id, lpn.completion_mode, lpn.target_count, lpn.node_type, lp.starts_on, lp.ends_on
    into v_student_id, v_path_id, v_completion_mode, v_target_count, v_node_type, v_starts_on, v_ends_on
  from public.learning_path_nodes lpn
  join public.learning_paths lp on lp.id = lpn.path_id
  join public.students s on s.id = lp.student_id
  join public.profiles p on p.id = s.auth_user_id and p.is_active = true
  where lpn.id = p_node_id and s.auth_user_id = (select auth.uid())
    and s.status = 'active' and lp.status = 'published' limit 1;
  if not found then raise exception 'learning_activity_not_available'; end if;
  if v_node_type in ('chapter', 'section') or exists (
    select 1 from public.learning_path_nodes child where child.parent_id = p_node_id
  ) then raise exception 'learning_group_not_completable'; end if;
  if (v_starts_on is not null and current_date < v_starts_on)
     or (v_ends_on is not null and current_date > v_ends_on) then raise exception 'learning_path_not_active_today'; end if;

  if v_completion_mode = 'checkbox' then
    if p_completed_count not in (0, 1) then raise exception 'invalid_progress_count'; end if;
    p_completed_count := case when p_is_completed then 1 else 0 end;
  elsif v_completion_mode = 'count' then
    if p_completed_count > v_target_count then raise exception 'progress_exceeds_target'; end if;
    p_is_completed := p_completed_count = v_target_count;
  else raise exception 'invalid_completion_mode'; end if;

  insert into public.learning_path_progress(path_id, node_id, student_id, is_completed, completed_count, student_note, completed_at, updated_at)
  values (v_path_id, p_node_id, v_student_id, p_is_completed, p_completed_count,
    nullif(btrim(coalesce(p_student_note, '')), ''), case when p_is_completed then now() else null end, now())
  on conflict (node_id, student_id) do update set
    is_completed = excluded.is_completed, completed_count = excluded.completed_count,
    student_note = excluded.student_note, completed_at = excluded.completed_at, updated_at = now();
  return p_is_completed;
end;
$$;
revoke all on function public.set_learning_path_progress(uuid, boolean, integer, text) from public, anon, authenticated;
grant execute on function public.set_learning_path_progress(uuid, boolean, integer, text) to authenticated;

comment on table public.learning_paths is 'Individual academic, professional, skill, and personal learning paths assigned to students.';
comment on table public.learning_path_nodes is 'Ordered hierarchical chapters, sections, and completable activities within a learning path.';
comment on table public.learning_path_progress is 'Persistent student completion state for individual learning activities.';
