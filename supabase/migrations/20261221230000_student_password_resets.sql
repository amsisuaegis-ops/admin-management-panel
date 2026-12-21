-- One-time password reset tokens for already-linked student accounts.
create table if not exists public.student_password_resets (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index if not exists student_password_resets_student_idx
  on public.student_password_resets(student_id, created_at desc);
create index if not exists student_password_resets_expiry_idx
  on public.student_password_resets(expires_at)
  where consumed_at is null and revoked_at is null;

alter table public.student_password_resets enable row level security;
revoke all on public.student_password_resets from public, anon, authenticated;
grant all on public.student_password_resets to service_role;

create or replace function public.create_student_password_reset(
  p_student_id uuid,
  p_auth_user_id uuid,
  p_token_hash text,
  p_expires_at timestamptz,
  p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $
declare
  v_reset_id uuid;
  v_student public.students%rowtype;
begin
  if p_token_hash !~ '^[a-f0-9]{64}(p_token_hash text)
returns table(student_id uuid, auth_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reset public.student_password_resets%rowtype;
  v_student public.students%rowtype;
begin
  select * into v_reset
  from public.student_password_resets
  where token_hash = p_token_hash
  for update;

  if not found
     or v_reset.consumed_at is not null
     or v_reset.revoked_at is not null
     or v_reset.expires_at <= now() then
    raise exception 'reset_token_invalid_or_expired';
  end if;

  select * into v_student
  from public.students
  where id = v_reset.student_id
  for update;

  if not found
     or v_student.status <> 'active'
     or v_student.auth_user_id is distinct from v_reset.auth_user_id then
    raise exception 'student_account_not_eligible';
  end if;

  update public.student_password_resets
  set consumed_at = now()
  where id = v_reset.id;

  return query select v_reset.student_id, v_reset.auth_user_id;
end;
$$;

revoke all on function public.claim_student_password_reset(text) from public, anon, authenticated;
grant execute on function public.claim_student_password_reset(text) to service_role;

     or p_expires_at <= now()
     or p_expires_at > now() + interval '31 minutes' then
    raise exception 'invalid_reset_parameters';
  end if;

  select * into v_student
  from public.students
  where id = p_student_id
  for update;

  if not found
     or v_student.status <> 'active'
     or v_student.auth_user_id is distinct from p_auth_user_id then
    raise exception 'student_account_not_eligible';
  end if;

  update public.student_password_resets
  set revoked_at = now()
  where student_id = p_student_id
    and consumed_at is null
    and revoked_at is null;

  insert into public.student_password_resets(
    student_id, auth_user_id, token_hash, created_by, expires_at
  )
  values (p_student_id, p_auth_user_id, p_token_hash, p_created_by, p_expires_at)
  returning id into v_reset_id;

  return v_reset_id;
end;
$;

revoke all on function public.create_student_password_reset(uuid, uuid, text, timestamptz, uuid) from public, anon, authenticated;
grant execute on function public.create_student_password_reset(uuid, uuid, text, timestamptz, uuid) to service_role;

create or replace function public.claim_student_password_reset(p_token_hash text)
returns table(student_id uuid, auth_user_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reset public.student_password_resets%rowtype;
  v_student public.students%rowtype;
begin
  select * into v_reset
  from public.student_password_resets
  where token_hash = p_token_hash
  for update;

  if not found
     or v_reset.consumed_at is not null
     or v_reset.revoked_at is not null
     or v_reset.expires_at <= now() then
    raise exception 'reset_token_invalid_or_expired';
  end if;

  select * into v_student
  from public.students
  where id = v_reset.student_id
  for update;

  if not found
     or v_student.status <> 'active'
     or v_student.auth_user_id is distinct from v_reset.auth_user_id then
    raise exception 'student_account_not_eligible';
  end if;

  update public.student_password_resets
  set consumed_at = now()
  where id = v_reset.id;

  return query select v_reset.student_id, v_reset.auth_user_id;
end;
$$;

revoke all on function public.claim_student_password_reset(text) from public, anon, authenticated;
grant execute on function public.claim_student_password_reset(text) to service_role;
