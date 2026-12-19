-- Support the announcements.created_by foreign key during deletes and updates on auth.users.
create index if not exists announcements_created_by_idx
  on public.announcements (created_by);
