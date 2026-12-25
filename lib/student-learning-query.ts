/**
 * Minimal projection for read-only learning previews.
 *
 * Preview pages only render the learning hierarchy; they do not display or
 * mutate progress. Fetching the progress relationship here can multiply the
 * response size by every student's progress rows for every node.
 */
export const STUDENT_LEARNING_PREVIEW_SELECT =
  "id,title,description,category,starts_on,ends_on,learning_path_nodes(id,parent_id,title,description,node_type,position,is_archived)";
