// #53: one anchor may have distinct histories after offline roster changes.
// Owns: list-order independent thread selection. Never: grants access or opens a panel.
import type { ConversationSummary } from '../../shared/model/chat.ts';
import { threadAgents } from '../../shared/model/task-thread.ts';

export function indexThreads(chats: readonly ConversationSummary[]) {
  const index = new Map<string, ConversationSummary[]>();
  for (const chat of chats) {
    const anchor = chat.settings.anchorId;
    if (!anchor) continue;
    const rows = index.get(anchor);
    if (rows) rows.push(chat);
    else index.set(anchor, [chat]);
  }
  return index;
}

type Rooms = readonly ConversationSummary[] | undefined;

/** Never guess by list order when an ordinary link cannot distinguish two rooms. */
export function singleThread(rows: Rooms): ConversationSummary | undefined {
  return rows?.length === 1 ? rows[0] : undefined;
}

/** Only for a preview. The click always resolves the current card and roster again on the PC. */
export function taskDiscussion(rows: Rooms, parentId: string, agents: readonly string[]): ConversationSummary | undefined {
  const key = JSON.stringify(agents);
  return singleThread(rows?.filter(room => room.settings.parentId === parentId &&
    JSON.stringify(threadAgents(room, room.members)) === key));
}
