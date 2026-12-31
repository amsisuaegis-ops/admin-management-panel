-- Bind each pending collection revision to the approved revision it was based on.
-- Submission-time optimistic locking alone is insufficient: two editors can submit
-- against the same approved revision before either proposal is approved.
alter table public.learning_roadmap_revisions
  add column if not exists base_revision_id uuid
  references public.learning_roadmap_revisions(id) on delete restrict;

-- Recover the base for pending proposals created before this guard was introduced.
update public.learning_roadmap_revisions pending
   set base_revision_id = (
     select approved.id
       from public.learning_roadmap_revisions approved
      where approved.roadmap_id = pending.roadmap_id
        and approved.status = 'approved'
        and approved.revision_number < pending.revision_number
      order by approved.revision_number desc
      limit 1
   )
 where pending.status = 'pending'
   and pending.base_revision_id is null;

create or replace function private.capture_learning_roadmap_revision_base()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'pending' then
    select approved.id
      into new.base_revision_id
      from public.learning_roadmap_revisions approved
     where approved.roadmap_id = new.roadmap_id
       and approved.status = 'approved'
     order by approved.revision_number desc
     limit 1;
  end if;
  return new;
end;
$$;

create or replace function private.guard_learning_roadmap_revision_approval_base()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_revision_id uuid;
begin
  if new.base_revision_id is distinct from old.base_revision_id then
    raise exception 'learning_roadmap_revision_base_immutable';
  end if;

  if old.status = 'pending' and new.status = 'approved' then
    select approved.id
      into v_current_revision_id
      from public.learning_roadmap_revisions approved
     where approved.roadmap_id = new.roadmap_id
       and approved.status = 'approved'
     order by approved.revision_number desc
     limit 1;

    if new.base_revision_id is distinct from v_current_revision_id then
      raise exception 'learning_roadmap_stale_revision';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists learning_roadmap_revision_capture_base
  on public.learning_roadmap_revisions;
create trigger learning_roadmap_revision_capture_base
before insert on public.learning_roadmap_revisions
for each row execute function private.capture_learning_roadmap_revision_base();

drop trigger if exists learning_roadmap_revision_guard_approval_base
  on public.learning_roadmap_revisions;
create trigger learning_roadmap_revision_guard_approval_base
before update on public.learning_roadmap_revisions
for each row execute function private.guard_learning_roadmap_revision_approval_base();

revoke all on function private.capture_learning_roadmap_revision_base() from public, anon, authenticated;
revoke all on function private.guard_learning_roadmap_revision_approval_base() from public, anon, authenticated;

comment on column public.learning_roadmap_revisions.base_revision_id is
  'Approved revision snapshot on which this pending revision was based; approval rejects stale proposals.';
