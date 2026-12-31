import type { LearningTreeSourceNode } from "./types.ts";

export type CollectionSourceRecord = {
  id: string; parent_id: string | null; node_type: "course" | "chapter" | "lesson";
  title: string; description?: string | null; position: number; [key: string]: unknown;
};

export type AssignedPathSourceRecord = {
  id: string; parent_id: string | null; node_type: string;
  title: string; description?: string | null; position: number; [key: string]: unknown;
};

export function adaptCollectionNode<T extends CollectionSourceRecord>(record: T): LearningTreeSourceNode {
  return { ...record, id: record.id, parentId: record.parent_id, nodeType: record.node_type,
    title: record.title, description: record.description ?? null, position: record.position };
}

export function adaptAssignedPathNode<T extends AssignedPathSourceRecord>(record: T): LearningTreeSourceNode {
  return { ...record, id: record.id, parentId: record.parent_id, nodeType: record.node_type,
    title: record.title, description: record.description ?? null, position: record.position,
    sourceId: typeof record.source_roadmap_node_id === "string" ? record.source_roadmap_node_id : null };
}
