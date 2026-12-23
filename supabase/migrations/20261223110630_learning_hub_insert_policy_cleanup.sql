-- Merge create and edit insert permissions into one permissive policy.
-- This preserves create ownership checks while allowing authorized editors to add nodes to existing paths.
drop policy if exists "learning_path_nodes_insert_editor" on public.learning_path_nodes;
drop policy if exists "learning_path_nodes_create_manager" on public.learning_path_nodes;

create policy "learning_path_nodes_create_manager" on public.learning_path_nodes for insert to authenticated
with check (
  (
    (select private.has_permission('learning_paths.create'))
    and exists (
      select 1 from public.learning_paths lp
      where lp.id = learning_path_nodes.path_id and lp.created_by = (select auth.uid())
    )
  )
  or
  (
    (select private.has_permission('learning_paths.update'))
    and exists (
      select 1 from public.learning_paths lp
      where lp.id = learning_path_nodes.path_id
    )
  )
);
