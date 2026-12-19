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
