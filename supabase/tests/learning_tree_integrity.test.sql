
select plan(49);

-- Isolated fixtures: this file runs only against the disposable local Supabase DB.
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '00000000-0000-0000-0000-000000000101',
  'authenticated', 'authenticated', 'learning-tree-ci@example.invalid', '',
  now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()
);

insert into public.students (
  id, first_name, last_name, phone, status, created_by, auth_user_id
) values (
  '00000000-0000-0000-0000-000000000201',
  'Learning', 'Tree CI', '+10000000001', 'active',
  '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000101'
);

insert into public.learning_paths (
  id, student_id, title, status, starts_on, ends_on, created_by
) values (
  '00000000-0000-0000-0000-000000000301',
  '00000000-0000-0000-0000-000000000201',
  'Learning tree integrity CI', 'published', current_date - 1, current_date + 1,
  '00000000-0000-0000-0000-000000000101'
);

insert into public.learning_path_nodes (
  id, path_id, parent_id, title, node_type, completion_mode, target_count, position
) values
  ('00000000-0000-0000-0000-000000000401',
   '00000000-0000-0000-0000-000000000301', null,
   'Root section', 'section', null, null, 0),
  ('00000000-0000-0000-0000-000000000402',
   '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000401',
   'Chapter', 'chapter', null, null, 0),
  ('00000000-0000-0000-0000-000000000403',
   '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000402',
   'Checkbox activity', 'task', 'checkbox', null, 0),
  ('00000000-0000-0000-0000-000000000404',
   '00000000-0000-0000-0000-000000000301', '00000000-0000-0000-0000-000000000402',
   'Count activity', 'task', 'count', 3, 1);

insert into public.learning_roadmaps (id, name, created_by)
values (
  '00000000-0000-0000-0000-000000000501',
  'Learning tree integrity CI',
  '00000000-0000-0000-0000-000000000101'
);

insert into public.learning_roadmap_nodes (
  id, roadmap_id, parent_id, title, node_type, position
) values
  ('00000000-0000-0000-0000-000000000502',
   '00000000-0000-0000-0000-000000000501', null,
   'Course', 'course', 0),
  ('00000000-0000-0000-0000-000000000503',
   '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000502',
   'Chapter', 'chapter', 0),
  ('00000000-0000-0000-0000-000000000504',
   '00000000-0000-0000-0000-000000000501', '00000000-0000-0000-0000-000000000503',
   'Lesson', 'lesson', 0);

select ok(
  (select p.prosecdef from pg_proc p
   where p.oid = 'public.set_learning_path_progress(uuid,boolean,integer,text,text)'::regprocedure),
  'progress RPC executes with definer privileges'
);

select ok(
  has_function_privilege('authenticated',
    'public.set_learning_path_progress(uuid,boolean,integer,text,text)', 'EXECUTE'),
  'authenticated students can execute the guarded progress RPC'
);

select ok(
  not has_function_privilege('anon',
    'public.set_learning_path_progress(uuid,boolean,integer,text,text)', 'EXECUTE'),
  'anonymous and PUBLIC callers cannot execute the guarded progress RPC'
);

select ok(
  not has_table_privilege('authenticated', 'public.learning_path_progress', 'INSERT'),
  'authenticated clients cannot insert progress directly'
);

select ok(
  not has_table_privilege('authenticated', 'public.learning_path_progress', 'UPDATE'),
  'authenticated clients cannot update progress directly'
);

select ok(
  not has_column_privilege('authenticated', 'public.learning_path_progress', 'node_id', 'INSERT'),
  'column-level INSERT grants are also revoked'
);

select ok(
  not has_column_privilege('authenticated', 'public.learning_path_progress', 'completed_count', 'UPDATE'),
  'column-level UPDATE grants are also revoked'
);

select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.learning_path_nodes'::regclass
      and tgname = 'learning_path_nodes_integrity_guard'
      and not tgisinternal
  ),
  'learning path node integrity trigger is installed'
);

select throws_ok(
  $$insert into public.learning_path_nodes
    (path_id, parent_id, title, node_type, completion_mode, target_count)
    values ('00000000-0000-0000-0000-000000000301', null, 'Invalid root', 'chapter', null, null)$$,
  'P0001', 'invalid_learning_node_parent',
  'non-section root nodes are rejected'
);

select throws_ok(
  $$insert into public.learning_path_nodes
    (path_id, parent_id, title, node_type, completion_mode, target_count)
    values ('00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000401',
      'Activity under section', 'task', 'checkbox', null)$$,
  'P0001', 'invalid_learning_node_parent',
  'activities cannot be attached directly to sections'
);

select throws_ok(
  $$insert into public.learning_path_progress
    (path_id, node_id, student_id, is_completed, completed_count)
    values ('00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000402',
      '00000000-0000-0000-0000-000000000201', false, 0)$$,
  'P0001', 'learning_group_not_completable',
  'group nodes cannot receive student progress'
);

select throws_ok(
  $$insert into public.learning_path_progress
    (path_id, node_id, student_id, is_completed, completed_count)
    values ('00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000404',
      '00000000-0000-0000-0000-000000000201', true, 4)$$,
  'P0001', 'progress_exceeds_target',
  'count progress cannot exceed its configured target'
);

select lives_ok(
  $$insert into public.learning_path_progress
    (path_id, node_id, student_id, is_completed, completed_count)
    values ('00000000-0000-0000-0000-000000000301',
      '00000000-0000-0000-0000-000000000404',
      '00000000-0000-0000-0000-000000000201', true, 3)$$,
  'valid count progress is accepted'
);

select ok(
  exists (
    select 1 from public.learning_path_progress
    where node_id = '00000000-0000-0000-0000-000000000404'
      and completed_count = 3 and is_completed = true
  ),
  'valid progress is persisted'
);

select throws_ok(
  $$delete from public.learning_path_nodes
    where id = '00000000-0000-0000-0000-000000000404'$$,
  'P0001', 'learning_path_nodes_have_progress',
  'a node with progress cannot be deleted'
);

select throws_ok(
  $$update public.learning_path_nodes
      set node_type = 'lesson', completion_mode = null, target_count = null
    where id = '00000000-0000-0000-0000-000000000404'$$,
  'P0001', 'learning_node_progress_conflict',
  'a progress-bearing activity cannot be converted into a group'
);

insert into public.learning_roadmap_revisions (
  id, roadmap_id, revision_number, status, snapshot, name, description, created_by, reviewed_at
) values (
  '00000000-0000-0000-0000-000000000507',
  '00000000-0000-0000-0000-000000000501',
  1,
  'approved',
  '[
    {"id":"00000000-0000-0000-0000-000000000502","parent_id":null,"title":"Course","description":null,"node_type":"course","estimated_minutes":null,"position":0},
    {"id":"00000000-0000-0000-0000-000000000503","parent_id":"00000000-0000-0000-0000-000000000502","title":"Chapter","description":null,"node_type":"chapter","estimated_minutes":null,"position":0},
    {"id":"00000000-0000-0000-0000-000000000504","parent_id":"00000000-0000-0000-0000-000000000503","title":"Lesson","description":null,"node_type":"lesson","estimated_minutes":null,"position":0}
  ]'::jsonb,
  'Learning tree integrity CI',
  null,
  '00000000-0000-0000-0000-000000000101',
  now()
);

select ok(
  (select count(*) = 3 from public.learning_roadmap_nodes
   where roadmap_id = '00000000-0000-0000-0000-000000000501'),
  'valid course, chapter, and lesson hierarchy is accepted'
);

select throws_ok(
  $$insert into public.learning_roadmap_nodes
    (roadmap_id, parent_id, title, node_type)
    values ('00000000-0000-0000-0000-000000000501',
      '00000000-0000-0000-0000-000000000503', 'Invalid nested chapter', 'chapter')$$,
  'P0001', 'invalid_learning_roadmap_hierarchy',
  'roadmap nodes must use the exact parent type'
);

select throws_ok(
  $$update public.learning_roadmap_nodes
      set node_type = 'course', parent_id = null
    where id = '00000000-0000-0000-0000-000000000503'$$,
  'P0001', 'invalid_learning_roadmap_hierarchy',
  'a roadmap parent cannot change type while its child becomes invalid'
);

select set_config(
  'request.jwt.claim.sub',
  '00000000-0000-0000-0000-000000000101',
  false
);
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-0000-0000-000000000101","role":"authenticated"}',
  false
);

select is(
  auth.uid(),
  '00000000-0000-0000-0000-000000000101'::uuid,
  'local JWT claims resolve to the synthetic student identity'
);

select is(
  public.set_learning_path_progress(
    '00000000-0000-0000-0000-000000000403', true, 1, null, 'UTC'
  ),
  true,
  'the authenticated RPC records a valid checkbox completion'
);

select ok(
  exists (
    select 1 from public.learning_path_progress
    where node_id = '00000000-0000-0000-0000-000000000403'
      and student_id = '00000000-0000-0000-0000-000000000201'
      and is_completed = true and completed_count = 1
  ),
  'RPC completion is persisted for the authenticated student'
);

-- Removed source nodes are retained as archived records even when they have no progress.
insert into public.learning_path_nodes (
  id, path_id, parent_id, title, node_type, completion_mode, position,
  source_roadmap_node_id, is_archived
) values (
  '00000000-0000-0000-0000-000000000405',
  '00000000-0000-0000-0000-000000000301',
  '00000000-0000-0000-0000-000000000402',
  'Archived source activity', 'episode', 'checkbox', 2,
  '00000000-0000-0000-0000-000000000605', true
);

select lives_ok(
  $test$ select public.update_learning_path(
    '00000000-0000-0000-0000-000000000301',
    'Learning tree integrity CI',
    null,
    'academic',
    current_date - 1,
    current_date + 1,
    '[
      {"id":"00000000-0000-0000-0000-000000000401","parent_id":null,"title":"Root section","node_type":"section","completion_mode":null,"target_count":null,"unit_label":null,"estimated_minutes":null,"position":0},
      {"id":"00000000-0000-0000-0000-000000000402","parent_id":"00000000-0000-0000-0000-000000000401","title":"Chapter","node_type":"chapter","completion_mode":null,"target_count":null,"unit_label":null,"estimated_minutes":null,"position":0},
      {"id":"00000000-0000-0000-0000-000000000403","parent_id":"00000000-0000-0000-0000-000000000402","title":"Checkbox activity","node_type":"task","completion_mode":"checkbox","target_count":null,"unit_label":null,"estimated_minutes":null,"position":0},
      {"id":"00000000-0000-0000-0000-000000000404","parent_id":"00000000-0000-0000-0000-000000000402","title":"Count activity","node_type":"task","completion_mode":"count","target_count":3,"unit_label":null,"estimated_minutes":null,"position":1}
    ]'::jsonb,
    (select updated_at from public.learning_paths
      where id = '00000000-0000-0000-0000-000000000301')
  ) $test$,
  'editing an assigned path succeeds when an archived source node is omitted'
);

select ok(
  exists (
    select 1 from public.learning_path_nodes
     where id = '00000000-0000-0000-0000-000000000405'
       and path_id = '00000000-0000-0000-0000-000000000301'
       and is_archived = true
  ),
  'an omitted archived source node remains stored and archived after path editing'
);

select ok(
  exists (
    select 1 from public.learning_path_progress
     where node_id = '00000000-0000-0000-0000-000000000403'
       and student_id = '00000000-0000-0000-0000-000000000201'
       and is_completed = true and completed_count = 1
  ),
  'editing the active tree preserves existing student progress'
);

select ok(
  position('pg_advisory_xact_lock' in pg_get_functiondef(
    'private.guard_learning_path_node_integrity()'::regprocedure
  )) > 0,
  'learning path mutations use transaction-scoped advisory locking'
);

select ok(
  position('pg_advisory_xact_lock' in pg_get_functiondef(
    'private.guard_learning_roadmap_node_integrity()'::regprocedure
  )) > 0,
  'roadmap mutations use transaction-scoped advisory locking'
);

select ok(
  position('for share of n, lp, s, p' in lower(pg_get_functiondef(
    'private.guard_learning_path_progress_integrity()'::regprocedure
  ))) > 0,
  'progress writes lock the node, path, student, and active profile rows'
);


select ok(
  exists (
    select 1 from pg_trigger
    where tgrelid = 'public.learning_path_nodes'::regclass
      and tgname = 'learning_path_nodes_realtime_invalidation'
      and not tgisinternal
  ),
  'learning path node mutations trigger a parent-path Realtime invalidation'
);

select lives_ok(
  $test$ do $body$
  declare
    v_before timestamptz;
    v_after timestamptz;
  begin
    update public.learning_paths
       set updated_at = '2000-01-01 00:00:00+00'
     where id = '00000000-0000-0000-0000-000000000301';
    v_before := '2000-01-01 00:00:00+00';
    update public.learning_path_nodes
       set title = 'Checkbox activity updated'
     where id = '00000000-0000-0000-0000-000000000403';
    select updated_at into v_after from public.learning_paths
     where id = '00000000-0000-0000-0000-000000000301';
    if v_after <= v_before then
      raise exception 'learning_path_realtime_invalidation_missing';
    end if;
  end;
  $body$ $test$,
  'updating a curriculum node touches its parent path for Realtime delivery'
);


select ok(
  to_regclass('public.learning_roadmap_revisions') is not null,
  'versioned learning roadmap revisions table exists'
);

select ok(
  exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'learning_paths'
      and column_name = 'source_roadmap_id'),
  'student learning paths retain their source roadmap mapping'
);

select ok(
  exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'learning_path_nodes'
      and column_name = 'source_roadmap_node_id'),
  'student learning nodes retain stable source node identifiers'
);

select ok(
  exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'learning_path_nodes'
      and column_name = 'is_archived')
  and exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'learning_roadmap_nodes'
      and column_name = 'is_archived'),
  'removed curriculum nodes are archived rather than deleted'
);

select ok(
  (select prosecdef from pg_proc
    where oid = 'public.approve_learning_roadmap_revision(uuid)'::regprocedure),
  'roadmap approval runs through the guarded transaction function'
);

select ok(
  has_function_privilege('authenticated',
    'public.approve_learning_roadmap_revision(uuid)', 'EXECUTE'),
  'authenticated managers can invoke the approval RPC'
);

select ok(
  not has_table_privilege('authenticated', 'public.learning_roadmap_revisions', 'INSERT'),
  'revision rows cannot be inserted directly by authenticated clients'
);

select ok(
  (
    select length(pg_get_functiondef('public.approve_learning_roadmap_revision(uuid)'::regprocedure))
         - length(replace(lower(pg_get_functiondef('public.approve_learning_roadmap_revision(uuid)'::regprocedure)), 'order by item.ordinal', ''))
  ) >= length('order by item.ordinal') * 2,
  'revision approval applies master and student nodes in validated parent-first snapshot order'
);

select ok(
  to_regprocedure('public.update_learning_path(uuid,text,text,text,date,date,jsonb,timestamptz)') is not null,
  'Assigned Path update RPC requires the expected updated_at token'
);

select ok(
  to_regprocedure('public.update_learning_path(uuid,text,text,text,date,date,jsonb)') is null,
  'the legacy unversioned Assigned Path RPC is no longer callable'
);

select ok(
  position('learning_path_stale_version' in pg_get_functiondef(
    'public.update_learning_path(uuid,text,text,text,date,date,jsonb,timestamptz)'::regprocedure
  )) > 0,
  'Assigned Path update rejects stale editor snapshots inside the locked transaction'
);

select ok(
  has_function_privilege('authenticated',
    'public.update_learning_path(uuid,text,text,text,date,date,jsonb,timestamptz)', 'EXECUTE'),
  'the version-checked Assigned Path update RPC remains executable by authenticated managers'
);

select ok(
  to_regprocedure('public.submit_learning_roadmap_revision(uuid,uuid,text,text,jsonb)') is not null,
  'Collection submission RPC requires the expected approved revision ID'
);

select ok(
  to_regprocedure('public.submit_learning_roadmap_revision(uuid,text,text,jsonb)') is null,
  'the legacy unversioned Collection submission RPC is no longer callable'
);

select ok(
  position('learning_roadmap_stale_revision' in pg_get_functiondef(
    'public.submit_learning_roadmap_revision(uuid,uuid,text,text,jsonb)'::regprocedure
  )) > 0
  and has_function_privilege('authenticated',
    'public.submit_learning_roadmap_revision(uuid,uuid,text,text,jsonb)', 'EXECUTE'),
  'Collection submission rejects stale approved revisions and remains manager-RPC gated'
);

insert into public.app_user_roles (user_id, role_id, granted_by)
select
  '00000000-0000-0000-0000-000000000101',
  id,
  '00000000-0000-0000-0000-000000000101'
from public.app_roles
where code = 'super_admin'
on conflict do nothing;

select throws_ok(
  $test$ select public.update_learning_path(
    '00000000-0000-0000-0000-000000000301',
    'Stale editor title',
    null,
    'academic',
    null,
    null,
    '[{"id":"00000000-0000-0000-0000-000000000401","parent_id":null,"title":"Root section","node_type":"section","position":0}]'::jsonb,
    '2000-01-01 00:00:00+00'::timestamptz
  ) $test$,
  'P0001',
  'learning_path_stale_version',
  'Assigned Path RPC rejects an outdated updated_at token'
);

select throws_ok(
  $test$ select public.submit_learning_roadmap_revision(
    '00000000-0000-0000-0000-000000000501',
    '00000000-0000-0000-0000-000000000599',
    'Stale collection title',
    null,
    '[{},{}]'::jsonb
  ) $test$,
  'P0001',
  'learning_roadmap_stale_revision',
  'Collection RPC rejects an outdated approved revision ID'
);


select ok(
  exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'learning_roadmap_revisions'
      and column_name = 'base_revision_id'),
  'each proposed Collection revision stores its approved base revision'
);

insert into public.learning_roadmap_revisions (
  id, roadmap_id, revision_number, status, snapshot, name, description, created_by
) values (
  '00000000-0000-0000-0000-000000000508',
  '00000000-0000-0000-0000-000000000501',
  2, 'pending',
  '[
    {"id":"00000000-0000-0000-0000-000000000502","parent_id":null,"title":"Course","description":null,"node_type":"course","estimated_minutes":null,"position":0},
    {"id":"00000000-0000-0000-0000-000000000503","parent_id":"00000000-0000-0000-0000-000000000502","title":"Chapter","description":null,"node_type":"chapter","estimated_minutes":null,"position":0},
    {"id":"00000000-0000-0000-0000-000000000504","parent_id":"00000000-0000-0000-0000-000000000503","title":"Lesson","description":null,"node_type":"lesson","estimated_minutes":null,"position":0}
  ]'::jsonb,
  'Concurrent proposal A', null, '00000000-0000-0000-0000-000000000101'
);

select is(
  (select base_revision_id from public.learning_roadmap_revisions
    where id = '00000000-0000-0000-0000-000000000508'),
  '00000000-0000-0000-0000-000000000507'::uuid,
  'a pending Collection proposal captures its current approved base'
);

select lives_ok(
  $test$ select public.approve_learning_roadmap_revision(
    '00000000-0000-0000-0000-000000000508'
  ) $test$,
  'the proposal based on the current approved revision can be approved'
);

-- Model a stale pending proposal left behind by an older concurrent writer.
-- The production insert trigger always captures the current base; bypass only
-- that trigger for this synthetic historical state, then restore it immediately.
alter table public.learning_roadmap_revisions
  disable trigger learning_roadmap_revision_capture_base;

insert into public.learning_roadmap_revisions (
  id, roadmap_id, revision_number, status, snapshot, name, description, created_by,
  base_revision_id
) values (
  '00000000-0000-0000-0000-000000000509',
  '00000000-0000-0000-0000-000000000501',
  3, 'pending',
  '[
    {"id":"00000000-0000-0000-0000-000000000502","parent_id":null,"title":"Course","description":null,"node_type":"course","estimated_minutes":null,"position":0},
    {"id":"00000000-0000-0000-0000-000000000503","parent_id":"00000000-0000-0000-0000-000000000502","title":"Chapter","description":null,"node_type":"chapter","estimated_minutes":null,"position":0},
    {"id":"00000000-0000-0000-0000-000000000504","parent_id":"00000000-0000-0000-0000-000000000503","title":"Lesson","description":null,"node_type":"lesson","estimated_minutes":null,"position":0}
  ]'::jsonb,
  'Stale proposal B', null, '00000000-0000-0000-0000-000000000101',
  '00000000-0000-0000-0000-000000000507'
);

alter table public.learning_roadmap_revisions
  enable trigger learning_roadmap_revision_capture_base;

select throws_ok(
  $test$ select public.approve_learning_roadmap_revision(
    '00000000-0000-0000-0000-000000000509'
  ) $test$,
  'P0001',
  'learning_roadmap_stale_revision',
  'a pending proposal based on a superseded revision cannot overwrite the latest approval'
);

select ok(
  position('perform 1' in pg_get_functiondef(
    'public.submit_learning_roadmap_revision(uuid,uuid,text,text,jsonb)'::regprocedure
  )) > 0
  and position('perform 1' in pg_get_functiondef(
    'public.submit_learning_roadmap_revision(uuid,uuid,text,text,jsonb)'::regprocedure
  )) < position('select id into v_roadmap_id' in pg_get_functiondef(
    'public.submit_learning_roadmap_revision(uuid,uuid,text,text,jsonb)'::regprocedure
  )),
  'roadmap submission locks a pending revision before its roadmap, matching approval lock order'
);

select * from finish();
