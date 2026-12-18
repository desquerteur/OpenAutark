// #53: one normal B-078 thread on the task's current handover card. No task or
// schedule moves, no copied history. A move leaves discussion in the original chat;
// deleting its card keeps the discussion as a sub-chat (chat/children.ts).
// Owns: rechecking the audience and card at click time. Never: invites or changes a lead.
import { WorkforceError } from '../../shared/errors.ts';
import { HUMAN_ID } from '../../shared/ids.ts';
import type { Conversation } from '../../shared/model/chat.ts';
import type { Task } from '../../shared/model/tasks.ts';
import type { RuntimeServices } from '../contracts.ts';
import { existingTaskThread } from '../chat/children.ts';
import { taskCardThread } from '../chat/task-card-thread.ts';

type Services = Pick<RuntimeServices, 'chats' | 'db'>;

export function taskThread(s: Services, task: Task, conversationId: string, messageId: string, agentIds: string[]): Conversation {
  const stale = () => new WorkforceError('conflict', 'The task or its chat changed. Reopen the task.');
  const parent = s.chats.get(conversationId);
  const card = s.chats.message(messageId);
  if (!parent || !card) throw stale();
  const identity = taskCardThread(task, parent, card, s.chats.members(parent.id));
  if (!identity || JSON.stringify(identity.agents) !== JSON.stringify([...agentIds].sort())) throw stale();
  const { taskThreadId, agents, lead } = identity;
  const room = existingTaskThread(s, parent.id, messageId, identity);
  if (room) return room;
  return s.chats.create({
    taskThreadId, agentIds: agents, createdBy: HUMAN_ID, title: task.title.slice(0, 120),
    ...(lead ? { lead } : {}), ...(parent.spaceId ? { spaceId: parent.spaceId } : {}),
    settings: { parentId: parent.id, anchorId: messageId },
  });
}
