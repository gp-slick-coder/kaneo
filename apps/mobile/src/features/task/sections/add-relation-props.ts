import type { TaskRelation } from "@/lib/api/types";

export type AddRelationProps = {
  onClose: () => void;
  taskId: string;
  projectId: string;
  relations: TaskRelation[];
  workspaceId?: string | null;
};
