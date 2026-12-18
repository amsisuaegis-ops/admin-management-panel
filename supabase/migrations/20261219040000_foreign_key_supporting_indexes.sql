-- Add supporting indexes for foreign keys reported by Supabase's performance advisor.
-- These indexes reduce child-table scans when referenced auth users or parent rows
-- are updated/deleted, and support common ownership/style filters.
create index if not exists class_sessions_created_by_idx
  on public.class_sessions (created_by);

create index if not exists class_students_created_by_idx
  on public.class_students (created_by);

create index if not exists classes_created_by_idx
  on public.classes (created_by);

create index if not exists sports_styles_created_by_idx
  on public.sports_styles (created_by);

create index if not exists student_invitations_created_by_idx
  on public.student_invitations (created_by);

create index if not exists students_created_by_idx
  on public.students (created_by);

create index if not exists terms_created_by_idx
  on public.terms (created_by);

create index if not exists training_programs_created_by_idx
  on public.training_programs (created_by);

create index if not exists training_programs_style_id_idx
  on public.training_programs (style_id);
