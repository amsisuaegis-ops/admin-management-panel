-- Add dedicated language and general-purpose learning path categories.
alter table public.learning_paths
  drop constraint if exists learning_paths_category_check;

alter table public.learning_paths
  add constraint learning_paths_category_check
  check (category in ('academic', 'skill', 'personal', 'professional', 'language', 'other'));

create or replace function public.create_learning_path(
  p_student_id uuid, p_title text, p_description text, p_category text,
  p_status text, p_starts_on date, p_ends_on date, p_nodes jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_path_id uuid; v_item jsonb; v_node_id uuid; v_parent_id uuid;
  v_position integer := 0; v_node_count integer;
begin
  if (select auth.uid()) is null or not private.has_permission('learning_paths.create') then
    raise exception 'not_authorized';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 2 and 160
     or p_description is not null and char_length(p_description) > 2000
     or p_category not in ('academic', 'skill', 'personal', 'professional', 'language', 'other')
     or p_status not in ('draft', 'published')
     or p_starts_on is not null and p_ends_on is not null and p_ends_on < p_starts_on
     or jsonb_typeof(p_nodes) <> 'array' then raise exception 'invalid_learning_path'; end if;
  v_node_count := jsonb_array_length(p_nodes);
  if v_node_count < 1 or v_node_count > 200 then raise exception 'invalid_learning_path_nodes'; end if;
  if not exists (select 1 from public.students s where s.id = p_student_id and s.status = 'active'
    and (p_status <> 'published' or s.auth_user_id is not null)) then raise exception 'student_not_ready'; end if;

  insert into public.learning_paths(student_id, title, description, category, status, starts_on, ends_on, created_by)
  values (p_student_id, btrim(p_title), nullif(btrim(coalesce(p_description, '')), ''),
    p_category, p_status, p_starts_on, p_ends_on, (select auth.uid()))
  returning id into v_path_id;

  for v_item in select value from jsonb_array_elements(p_nodes) loop
    v_node_id := nullif(v_item->>'id', '')::uuid;
    v_parent_id := nullif(v_item->>'parent_id', '')::uuid;
    if v_node_id is null then raise exception 'invalid_learning_node_id'; end if;
    if v_parent_id is null and v_item->>'node_type' <> 'section' then
      raise exception 'invalid_learning_node_parent';
    end if;
    if v_parent_id is not null and not exists (
      select 1 from public.learning_path_nodes where id = v_parent_id and path_id = v_path_id
        and node_type in ('chapter', 'section')
    ) then raise exception 'invalid_learning_node_parent'; end if;
    insert into public.learning_path_nodes(
      id, path_id, parent_id, title, description, node_type, completion_mode,
      target_count, unit_label, estimated_minutes, position
    ) values (
      v_node_id, v_path_id, v_parent_id, btrim(v_item->>'title'),
      nullif(btrim(coalesce(v_item->>'description', '')), ''), v_item->>'node_type',
      nullif(v_item->>'completion_mode', ''), nullif(v_item->>'target_count', '')::integer,
      nullif(v_item->>'unit_label', ''), nullif(v_item->>'estimated_minutes', '')::integer,
      coalesce(nullif(v_item->>'position', '')::integer, v_position)
    );
    v_position := v_position + 1;
  end loop;
  return v_path_id;
end;
$$;
