-- Email-free student activation with one-time hashed invitation tokens.
create table if not exists public.student_invitations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  created_by uuid not null references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (expires_at > created_at)
);

create index if not exists student_invitations_student_id_idx
  on public.student_invitations(student_id, created_at desc);
create index if not exists student_invitations_expiry_idx
  on public.student_invitations(expires_at)
  where consumed_at is null and revoked_at is null;

alter table public.student_invitations enable row level security;
revoke all on public.student_invitations from anon, authenticated;
grant all on public.student_invitations to service_role;

create or replace function public.create_student_invitation(
  p_student_id uuid,
  p_token_hash text,
  p_expires_at timestamptz,
  p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation_id uuid;
  v_student_id uuid;
begin
  if p_token_hash !~ '^[a-f0-9]{64}$' or p_expires_at <= now()
     or p_expires_at > now() + interval '49 hours' then
    raise exception 'invalid_invitation_parameters';
  end if;

  select s.id into v_student_id
  from public.students s
  where s.id = p_student_id and s.status = 'active' and s.auth_user_id is null
  for update;

  if not found then
    raise exception 'student_not_eligible';
  end if;

  update public.student_invitations
  set revoked_at = now()
  where student_id = p_student_id
    and consumed_at is null
    and revoked_at is null;

  insert into public.student_invitations(student_id, token_hash, created_by, expires_at)
  values (p_student_id, p_token_hash, p_created_by, p_expires_at)
  returning id into v_invitation_id;

  return v_invitation_id;
end;
$$;

create or replace function public.redeem_student_invitation(
  p_token_hash text,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.student_invitations%rowtype;
  v_student public.students%rowtype;
  v_student_id uuid;
  v_student_role_id uuid;
begin
  -- Lock the student first in both invitation creation and redemption to avoid deadlocks.
  select student_id into v_student_id
  from public.student_invitations
  where token_hash = p_token_hash;

  if not found then
    raise exception 'invitation_invalid_or_expired';
  end if;

  select * into v_student
  from public.students
  where id = v_student_id
  for update;

  if not found or v_student.status <> 'active' or v_student.auth_user_id is not null then
    raise exception 'student_not_eligible';
  end if;

  select * into v_invitation
  from public.student_invitations
  where token_hash = p_token_hash and student_id = v_student_id
  for update;

  if not found or v_invitation.consumed_at is not null
     or v_invitation.revoked_at is not null
     or v_invitation.expires_at <= now() then
    raise exception 'invitation_invalid_or_expired';
  end if;

  select id into v_student_role_id
  from public.app_roles
  where code = 'student';

  if v_student_role_id is null then
    raise exception 'student_role_missing';
  end if;

  update public.students
  set auth_user_id = p_user_id
  where id = v_student.id and auth_user_id is null and status = 'active';

  if not found then
    raise exception 'student_already_linked';
  end if;

  insert into public.app_user_roles(user_id, role_id, granted_by)
  values (p_user_id, v_student_role_id, v_invitation.created_by)
  on conflict (user_id, role_id) do nothing;

  update public.student_invitations
  set consumed_at = now()
  where id = v_invitation.id;

  return v_student.id;
end;
$$;

revoke all on function public.create_student_invitation(uuid, text, timestamptz, uuid) from public, anon, authenticated;
revoke all on function public.redeem_student_invitation(text, uuid) from public, anon, authenticated;
grant execute on function public.create_student_invitation(uuid, text, timestamptz, uuid) to service_role;
grant execute on function public.redeem_student_invitation(text, uuid) to service_role;

-- Students can read their own record; all student-facing data is limited to active students.
drop policy if exists "sports_styles_read_authorized_or_assigned" on public.sports_styles;
create policy "sports_styles_read_authorized_or_assigned"
on public.sports_styles for select to authenticated
using (
  (select private.has_permission('sports.read'))
  or (
    is_active = true
    and exists (
      select 1 from public.training_programs tp
      join public.students s on s.id = tp.student_id
      join public.profiles p on p.id = s.auth_user_id and p.is_active = true
      where tp.style_id = sports_styles.id
        and tp.status = 'published'
        and s.auth_user_id = (select auth.uid())
        and s.status = 'active'
    )
  )
);

drop policy if exists "training_programs_read_authorized_or_owner" on public.training_programs;
create policy "training_programs_read_authorized_or_owner"
on public.training_programs for select to authenticated
using (
  (select private.has_permission('exercises.read'))
  or (
    status = 'published'
    and exists (
      select 1 from public.students s
      join public.profiles p on p.id = s.auth_user_id and p.is_active = true
      where s.id = training_programs.student_id
        and s.auth_user_id = (select auth.uid())
        and s.status = 'active'
    )
  )
);

drop policy if exists "training_exercises_read_authorized_or_owner" on public.training_exercises;
create policy "training_exercises_read_authorized_or_owner"
on public.training_exercises for select to authenticated
using (
  (select private.has_permission('exercises.read'))
  or exists (
    select 1 from public.training_programs tp
    join public.students s on s.id = tp.student_id
    join public.profiles p on p.id = s.auth_user_id and p.is_active = true
    where tp.id = training_exercises.program_id
      and tp.status = 'published'
      and s.auth_user_id = (select auth.uid())
      and s.status = 'active'
  )
);
