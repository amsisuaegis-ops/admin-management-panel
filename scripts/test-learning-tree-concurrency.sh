#!/usr/bin/env bash
set -euo pipefail

DB_URL="${SUPABASE_DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

psql "$DB_URL" -v ON_ERROR_STOP=1 <<'SQL'
insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values (
  '00000000-0000-0000-0000-000000000601',
  'authenticated', 'authenticated', 'learning-tree-concurrency@example.invalid', '',
  now(), '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, now(), now()
);
insert into public.students (
  id, first_name, last_name, phone, status, created_by, auth_user_id
) values (
  '00000000-0000-0000-0000-000000000602',
  'Concurrency', 'CI', '+10000000002', 'active',
  '00000000-0000-0000-0000-000000000601',
  '00000000-0000-0000-0000-000000000601'
);
insert into public.learning_paths (
  id, student_id, title, status, starts_on, ends_on, created_by
) values (
  '00000000-0000-0000-0000-000000000603',
  '00000000-0000-0000-0000-000000000602',
  'Learning tree concurrency CI', 'published', current_date - 1, current_date + 1,
  '00000000-0000-0000-0000-000000000601'
);
insert into public.learning_path_nodes (
  id, path_id, parent_id, title, node_type, completion_mode, target_count, position
) values
  ('00000000-0000-0000-0000-000000000604',
   '00000000-0000-0000-0000-000000000603', null,
   'Concurrency root', 'section', null, null, 0),
  ('00000000-0000-0000-0000-000000000605',
   '00000000-0000-0000-0000-000000000603', '00000000-0000-0000-0000-000000000604',
   'Concurrency chapter', 'chapter', null, null, 0),
  ('00000000-0000-0000-0000-000000000606',
   '00000000-0000-0000-0000-000000000603', '00000000-0000-0000-0000-000000000605',
   'Concurrency count activity', 'task', 'count', 3, 0);
SQL

wait_until_sleeping() {
  local app_name="$1"
  local attempt
  for attempt in $(seq 1 80); do
    if psql "$DB_URL" -XAtqc \
      "select 1 from pg_stat_activity where application_name = '$app_name' and state = 'active' and query like '%pg_sleep(3)%' limit 1" \
      | grep -qx 1; then
      return 0
    fi
    sleep 0.1
  done
  echo "Timed out waiting for transaction holder: $app_name" >&2
  return 1
}

elapsed_seconds() {
  local start_ns="$1"
  local end_ns
  end_ns="$(date +%s%N)"
  awk -v start="$start_ns" -v end="$end_ns" 'BEGIN { printf "%.3f", (end-start)/1000000000 }'
}

PGAPPNAME=learning-tree-progress-holder psql "$DB_URL" -X -v ON_ERROR_STOP=1 \
  -c "begin;
      insert into public.learning_path_progress
        (path_id, node_id, student_id, is_completed, completed_count)
      values
        ('00000000-0000-0000-0000-000000000603',
         '00000000-0000-0000-0000-000000000606',
         '00000000-0000-0000-0000-000000000602', false, 1);
      select pg_sleep(3);
      commit;" >"$TMP_DIR/progress-holder.log" 2>&1 &
progress_holder_pid=$!
wait_until_sleeping learning-tree-progress-holder

progress_start="$(date +%s%N)"
set +e
psql "$DB_URL" -X -v ON_ERROR_STOP=1 \
  -c "update public.learning_path_nodes set target_count = 0 where id = '00000000-0000-0000-0000-000000000606'" \
  >"$TMP_DIR/progress-contender.log" 2>&1
progress_status=$?
set -e
progress_elapsed="$(elapsed_seconds "$progress_start")"
wait "$progress_holder_pid"

if [[ "$progress_status" -eq 0 ]]; then
  echo "FAIL: conflicting node update unexpectedly succeeded." >&2
  exit 1
fi
if ! grep -q "learning_node_progress_conflict" "$TMP_DIR/progress-contender.log"; then
  cat "$TMP_DIR/progress-contender.log" >&2
  echo "FAIL: contender did not fail with learning_node_progress_conflict." >&2
  exit 1
fi
if ! awk -v elapsed="$progress_elapsed" 'BEGIN { exit !(elapsed >= 2.0) }'; then
  echo "FAIL: progress/node race was not blocked long enough ($progress_elapsed s)." >&2
  exit 1
fi
echo "PASS: progress write vs target-count mutation serialized ($progress_elapsed s); conflicting update rejected."

PGAPPNAME=learning-tree-mutation-holder psql "$DB_URL" -X -v ON_ERROR_STOP=1 \
  -c "begin;
      update public.learning_path_nodes
         set title = title || ' locked'
       where id = '00000000-0000-0000-0000-000000000604';
      select pg_sleep(3);
      commit;" >"$TMP_DIR/mutation-holder.log" 2>&1 &
mutation_holder_pid=$!
wait_until_sleeping learning-tree-mutation-holder

mutation_start="$(date +%s%N)"
psql "$DB_URL" -X -v ON_ERROR_STOP=1 \
  -c "insert into public.learning_path_nodes
        (id, path_id, parent_id, title, node_type, completion_mode, target_count, position)
      values
        ('00000000-0000-0000-0000-000000000607',
         '00000000-0000-0000-0000-000000000603',
         '00000000-0000-0000-0000-000000000604',
         'Concurrent chapter', 'chapter', null, null, 1)" \
  >"$TMP_DIR/mutation-contender.log" 2>&1
mutation_elapsed="$(elapsed_seconds "$mutation_start")"
wait "$mutation_holder_pid"

if ! awk -v elapsed="$mutation_elapsed" 'BEGIN { exit !(elapsed >= 2.0) }'; then
  echo "FAIL: concurrent tree mutation did not wait for the path advisory lock ($mutation_elapsed s)." >&2
  exit 1
fi
echo "PASS: concurrent tree mutation waited for the per-path advisory lock ($mutation_elapsed s)."

psql "$DB_URL" -XAtqc \
  "select case when count(*) = 1 then 'PASS' else 'FAIL' end from public.learning_path_nodes where id = '00000000-0000-0000-0000-000000000607'" \
  | grep -qx PASS
echo "All two-session learning-tree concurrency checks passed."
