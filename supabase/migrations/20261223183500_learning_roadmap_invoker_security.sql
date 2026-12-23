-- Run roadmap RPCs as the authenticated caller and enforce writes with RLS.
create policy "learning_roadmaps_create_manager" on public.learning_roadmaps
for insert to authenticated
with check (
  (select private.has_permission('learning_paths.create'))
  and created_by = (select auth.uid())
);

create policy "learning_roadmaps_update_manager" on public.learning_roadmaps
for update to authenticated
using ((select private.has_permission('learning_paths.update')))
with check ((select private.has_permission('learning_paths.update')));

create policy "learning_roadmap_nodes_create_manager" on public.learning_roadmap_nodes
for insert to authenticated
with check (
  (select private.has_permission('learning_paths.create'))
  and exists (select 1 from public.learning_roadmaps r where r.id = learning_roadmap_nodes.roadmap_id)
);

create policy "learning_roadmap_nodes_update_manager" on public.learning_roadmap_nodes
for update to authenticated
using ((select private.has_permission('learning_paths.update')))
with check (
  (select private.has_permission('learning_paths.update'))
  and exists (select 1 from public.learning_roadmaps r where r.id = learning_roadmap_nodes.roadmap_id)
);

create policy "learning_roadmap_nodes_delete_manager" on public.learning_roadmap_nodes
for delete to authenticated
using (
  (select private.has_permission('learning_paths.update'))
  and exists (select 1 from public.learning_roadmaps r where r.id = learning_roadmap_nodes.roadmap_id)
);

grant insert, update on public.learning_roadmaps to authenticated;
grant select, insert, update, delete on public.learning_roadmap_nodes to authenticated;

alter function public.save_learning_roadmap(uuid, text, text, jsonb) security invoker;
alter function public.archive_learning_roadmap(uuid) security invoker;
