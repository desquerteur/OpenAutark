// #53: one normal B-078 thread on the task's current handover card. No task or
// schedule moves, no copied history. A move leaves discussion in the original chat;
// deleting its card keeps the discussion as a sub-chat (chat/children.ts).
// Owns: rechecking the audience and card at click time. Never: invites or changes a lead.
import { createHash } from 'node:crypto';
import { WorkforceError } from '../../shared/errors.ts';
import { HUMAN_ID } from '../../shared/ids.ts';
import type { Conversation } from '../../shared/model/chat.ts';
import type { Task } from '../../shared/model/tasks.ts';
import type { RuntimeServices } from '../contracts.ts';
import { threadAgents } from '../../shared/model/task-thread.ts';
import { threadOf } from '../chat/children.ts';
import { onlyMe } from './access.ts';

type Services = Pick<RuntimeServices, 'chats' | 'tasks' | 'db'>;

export function taskThread(s: Services, task: Task, conversationId: string, messageId: string, agentIds: string[]): Conversation {
  const stale = () => new WorkforceError('conflict', 'The task or its chat changed. Reopen the task.');
  if (task.parentId || task.conversationId !== conversationId || task.messageId !== messageId || onlyMe(s, task)) throw stale();
  const parent = s.chats.get(conversationId);
  const card = s.chats.message(messageId);
  if (!parent || parent.settings.anchorId || card?.conversationId !== parent.id ||
      card.state !== 'final' || card.kind !== 'task' || card.taskId !== task.id) throw stale();
  const agents = threadAgents(parent, s.chats.members(parent.id));
  if (!agents || JSON.stringify(agents) !== JSON.stringify([...agentIds].sort())) throw stale();
  const lead = task.assigneeKind === 'agent' ? task.assigneeId : undefined;
  if (lead && !agents.includes(lead)) throw stale();
  const found = threadOf(s, messageId);
  if (found) {
    const room = s.chats.get(found);
    if (!room || room.settings.parentId !== parent.id || JSON.stringify(threadAgents(room, s.chats.members(room.id))) !== JSON.stringify(agents)) {
      throw new WorkforceError('conflict', 'The thread has different members. Check it in the original chat.');
    }
    return room;
  }
  // The same card opened offline on two PCs must converge without merging different audiences.
  const key = JSON.stringify([task.id, parent.id, messageId, agents]);
  const taskThreadId = 'ch_' + createHash('sha256').update(key).digest('hex').slice(0, 24);
  if (s.chats.get(taskThreadId)) throw stale();
  return s.chats.create({
    taskThreadId, agentIds: agents, createdBy: HUMAN_ID, title: task.title.slice(0, 120),
    ...(lead ? { lead } : {}), ...(parent.spaceId ? { spaceId: parent.spaceId } : {}),
    settings: { parentId: parent.id, anchorId: messageId },
  });
}
