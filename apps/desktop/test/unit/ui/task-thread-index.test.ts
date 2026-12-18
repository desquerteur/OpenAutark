// #53: choose the card's reply summary without leaking other audiences' activity.
// Owns: both list orders, mismatches and ordinary thread lookup. Never: real chat state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ConversationSummary } from '../../../src/shared/model/chat.ts';
import { indexThreads, taskDiscussion, singleThread } from '../../../src/ui/chat/thread-index.ts';

function room(id: string, agents: string[], count: number) {
  return {
    id, settings: { parentId: 'ch_parent', anchorId: 'msg_card' },
    members: ['human', ...agents].map(memberId => ({ memberId, kind: memberId === 'human' ? 'human' : 'agent' })),
    replies: { count, authorId: agents[0] },
  } as ConversationSummary;
}

const team = room('ch_team', ['ag_max', 'ag_mara'], 8);
const solo = room('ch_solo', ['ag_mara'], 1);
for (const list of [[team, solo], [solo, team]]) {
  test('only current audience count and author when first is ' + list[0].id, () => {
    const rows = indexThreads(list).get('msg_card');
    assert.equal(singleThread(rows), undefined);
    assert.deepEqual(taskDiscussion(rows, 'ch_parent', ['ag_mara'])?.replies, { count: 1, authorId: 'ag_mara' });
    assert.equal(taskDiscussion(rows, 'ch_parent', ['ag_mara', 'ag_max'])?.id, team.id);
    assert.equal(taskDiscussion(rows, 'ch_parent', ['ag_max']), undefined);
    assert.equal(taskDiscussion(rows, 'ch_other', ['ag_mara']), undefined);
  });
}

test('no fallback to the wrong sole room, a hidden room or two ambiguous matches', () => {
  const rows = indexThreads([team]).get('msg_card');
  assert.equal(singleThread(rows), team);
  assert.equal(taskDiscussion(rows, 'ch_parent', ['ag_mara']), undefined);
  assert.equal(taskDiscussion([{ ...solo, settings: { ...solo.settings, hiddenFromList: true } }], 'ch_parent', ['ag_mara']), undefined);
  assert.equal(taskDiscussion([solo, { ...solo, id: 'ch_other' }], 'ch_parent', ['ag_mara']), undefined);
});
