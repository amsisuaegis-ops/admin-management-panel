-- Cover remaining foreign-key lookups identified by Supabase advisors.
create index if not exists learning_roadmaps_created_by_idx
  on public.learning_roadmaps(created_by);

create index if not exists student_password_resets_auth_user_id_idx
  on public.student_password_resets(auth_user_id);

create index if not exists student_password_resets_created_by_idx
  on public.student_password_resets(created_by);
