-- Repair the legacy Network+ learning path shape without changing any activity IDs,
-- titles, completion settings, or ordering. Insert one chapter between the course
-- section and its 20 direct video children.

do $$
declare
  v_path_id uuid;
  v_section_id uuid;
  v_chapter_id uuid;
  v_video_count integer;
  v_progress_count integer;
  v_moved_count integer;
begin
  select lp.id
    into v_path_id
    from public.learning_paths lp
    join public.students s on s.id = lp.student_id
   where lp.title = 'Course Roadmap'
     and s.student_code = 'STU-4B3A28B3';

  -- The production repair target is intentionally absent from clean CI databases.
  -- In that case this data migration is a no-op; when present, all expected shape
  -- and preservation checks below are strict.
  if not found then
    return;
  end if;

  if (select count(*)
        from public.learning_paths lp
        join public.students s on s.id = lp.student_id
       where lp.title = 'Course Roadmap'
         and s.student_code = 'STU-4B3A28B3') <> 1 then
    raise exception 'legacy Course Roadmap target is ambiguous';
  end if;

  select id
    into v_section_id
    from public.learning_path_nodes
   where path_id = v_path_id
     and parent_id is null
     and node_type = 'section'
     and title = 'Network+';

  if not found then
    raise exception 'expected Network+ root section was not found';
  end if;

  select count(*)::integer
    into v_video_count
    from public.learning_path_nodes
   where path_id = v_path_id
     and parent_id = v_section_id
     and node_type = 'video';

  if v_video_count <> 20 then
    raise exception 'expected exactly 20 direct Network+ videos, found %', v_video_count;
  end if;

  if exists (
    select 1
      from public.learning_path_nodes
     where path_id = v_path_id
       and parent_id = v_section_id
       and node_type <> 'video'
  ) then
    raise exception 'unexpected non-video child found under Network+ root';
  end if;

  select count(*)::integer
    into v_progress_count
    from public.learning_path_progress p
    join public.learning_path_nodes n on n.id = p.node_id
   where n.path_id = v_path_id
     and n.parent_id = v_section_id
     and n.node_type = 'video';

  if v_progress_count <> 0 then
    raise exception 'refusing to move % videos with existing progress rows', v_progress_count;
  end if;

  if exists (
    select 1
      from public.learning_path_nodes
     where path_id = v_path_id
       and parent_id = v_section_id
       and node_type = 'chapter'
       and title = 'محتوای آموزشی'
  ) then
    raise exception 'repair chapter already exists; refusing ambiguous migration state';
  end if;

  insert into public.learning_path_nodes (
    path_id, parent_id, title, node_type, position
  ) values (
    v_path_id, v_section_id, 'محتوای آموزشی', 'chapter', 1
  )
  returning id into v_chapter_id;

  update public.learning_path_nodes
     set parent_id = v_chapter_id,
         updated_at = now()
   where path_id = v_path_id
     and parent_id = v_section_id
     and node_type = 'video';

  get diagnostics v_moved_count = row_count;

  if v_moved_count <> 20 then
    raise exception 'expected to move 20 videos, moved %', v_moved_count;
  end if;

  if exists (
    select 1
      from public.learning_path_nodes
     where path_id = v_path_id
       and parent_id = v_section_id
       and node_type = 'video'
  ) then
    raise exception 'some videos remain directly under Network+ root';
  end if;
end;
$$;
