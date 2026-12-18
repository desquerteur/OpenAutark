// #53: Work and the chat action must agree even if both PCs are offline.
// Owns: current handover eligibility and a stable id scoped to the exact audience.
// Never: supplies a deterministic id for ordinary messages, shared copies or stale cards.
import { createHash } from 'node:crypto';
import type { Conversation, Member, Message } from '../../shared/model/chat.ts';
import { threadAgents } from '../../shared/model/task-thread.ts';
import type { Task } from '../../shared/model/tasks.ts';

export function taskCardThread(task: Task, parent: Conversation, card: Message, members: readonly Member[]) {
  // Only top-level tasks qualify: no inherited privacy or shared step anchors.
  if (task.parentId || task.private || task.conversationId !== parent.id || task.messageId !== card.id ||
      parent.settings.anchorId || card.conversationId !== parent.id || card.state !== 'final' ||
      card.kind !== 'task' || card.taskId !== task.id) return;
  const agents = threadAgents(parent, members);
  const lead = task.assigneeKind === 'agent' ? task.assigneeId : undefined;
  if (!agents || (lead && !agents.includes(lead))) return;
  const key = JSON.stringify([task.id, parent.id, card.id, agents]);
  const taskThreadId = 'ch_' + createHash('sha256').update(key).digest('hex').slice(0, 24);
  return { taskThreadId, agents, lead };
}
