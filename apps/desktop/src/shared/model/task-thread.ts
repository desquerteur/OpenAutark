// #53: task discussions never invite anyone or include a bridge or a colleague.
// Owns: eligibility and the ordered agent ids for display and the click-time check.
// Never: grants access. The runtime checks the actual card, parent and task as well.
import { HUMAN_ID } from '../ids.ts';
import type { Conversation, Member } from './chat.ts';

export function threadAgents(chat: Conversation, members: readonly Member[]): string[] | undefined {
  if (chat.archivedAt !== undefined || chat.settings.system || chat.settings.hiddenFromList) return;
  const active = members.filter(m => m.leftAt === undefined);
  if (!active.some(m => m.memberId === HUMAN_ID && m.kind === 'human') ||
      active.some(m => m.memberId !== HUMAN_ID && m.kind !== 'agent')) return;
  const ids = active.filter(m => m.kind === 'agent').map(m => m.memberId).sort();
  return ids.length ? ids : undefined;
}
