// #53: open a discussion only on request, never just from viewing a task.
// Owns: the action and its audience. Never: forwards messages or changes task state.
import { useRef, useState } from 'preact/hooks';
import { threadAgents } from '../../shared/model/task-thread.ts';
import type { TaskView } from '../../shared/model/tasks.ts';
import { taskDiscussion } from '../chat/thread-index.ts';
import { threadLine, threadsByAnchor } from '../chat/threads.ts';
import { go } from '../lib/router.ts';
import { rpc } from '../lib/rpc.ts';
import { can } from '../lib/session.ts';
import { toggleThread } from '../lib/shell-state.ts';
import { agentName, conversationMap } from '../lib/store.ts';
import { toastError } from '../lib/toasts.ts';

export function TaskThread({ task }: { task: TaskView }) {
  const [busy, setBusy] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const { id, conversationId, messageId } = task;
  const chat = conversationId && conversationMap.value.get(conversationId);
  if (!chat || !messageId || chat.settings.anchorId || task.private || task.parentId || !can('tasks.thread')) return null;
  const agents = threadAgents(chat, chat.members);
  if (!agents || (task.assigneeKind === 'agent' && task.assigneeId && !agents.includes(task.assigneeId))) return null;
  const discussion = taskDiscussion(threadsByAnchor.value.get(messageId), chat.id, agents);
  const preview = discussion && threadLine(discussion);
  const open = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const room = await rpc.call('tasks.thread', { id, conversationId: chat.id, messageId, agentIds: agents });
      if (!button.current?.isConnected) return;
      const latest = conversationMap.peek().get(chat.id);
      if (!latest || JSON.stringify(threadAgents(latest, latest.members)) !== JSON.stringify(agents)) {
        throw new Error('The chat members changed. Reopen the task.');
      }
      toggleThread(chat.id, room.id, true);
      go.chat(chat.id);
    } catch (error) {
      toastError(error, 'Could not open task thread');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="task-thread">
      <button ref={button} type="button" class="text-button" disabled={busy} onClick={() => void open()}>Open task thread</button>
      <span class="muted">You and {agents.map(id => agentName(id)).join(', ')}{preview && ' · ' + preview}</span>
    </div>
  );
}
