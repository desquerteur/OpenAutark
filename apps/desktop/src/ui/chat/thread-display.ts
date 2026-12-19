// Thread replies can arrive in opposite orders after offline work.
// Owns: presentation only. Never: change the store, paging floor, sequence numbers or receipts.
import type { Message } from '../../shared/model/chat.ts';

/** Fetch just the tail reply if older traffic pushed it off the newest sequence page. */
export function missingReply(seq: number | undefined, page: readonly Message[]) {
  if (seq !== undefined && page.length && seq < page[0].seq) return { beforeSeq: seq + 1, limit: 1 };
}

/** Matches MessageRepo.replies, including SQLite's binary id order for identical timestamps. */
export function threadDisplay(page: readonly Message[], extra?: Message): Message[] {
  const rows = page.slice();
  if (extra && !rows.some(row => row.id === extra.id)) rows.push(extra);
  return rows.sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** One off-page lookup. A live edit supersedes its snapshot; cleanup invalidates it. */
export function threadTail(threadId: string, seq: number, show: (line: Message | undefined) => void) {
  // The sequence is known immediately, but removal events contain only IDs.
  // Remember them only until this one response arrives, never for the life of the panel.
  const removedIds = new Set<string>();
  let active = true;
  const finish = () => { active = false; removedIds.clear(); };
  let shownId: string | undefined;
  const display = (line: Message | undefined) => {
    shownId = line?.id;
    show(line);
  };
  return {
    snapshot([line]: Message[]) {
      if (!active) return;
      const valid = line?.conversationId === threadId && line.seq === seq && !removedIds.has(line.id);
      finish();
      if (valid) display(line);
    },
    updated(line: Message) {
      if (line.conversationId !== threadId || line.seq !== seq) return;
      if (removedIds.has(line.id)) return;
      finish();
      display(line);
    },
    removed({ id, conversationId }: { id: string; conversationId: string }) {
      if (conversationId !== threadId) return;
      if (active) removedIds.add(id);
      if (shownId === id) display(undefined);
    },
    pending: () => active,
    cancel: finish,
  };
}
