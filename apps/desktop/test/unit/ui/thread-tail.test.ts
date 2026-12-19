// The summary still identifies the old tail throughout these events.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Message } from '../../../src/shared/model/chat.ts';
import { threadTail } from '../../../src/ui/chat/thread-display.ts';

const last = { id: 'msg_old', conversationId: 'ch_room', seq: 2, body: 'Old' } as Message;

function request() {
  const renders: (Message | undefined)[] = [];
  const tail = threadTail(last.conversationId, last.seq, row => renders.push(row));
  let resolve!: (rows: Message[]) => void;
  const ready = new Promise<Message[]>(done => { resolve = done; }).then(tail.snapshot);
  return { tail, renders, finish() { resolve([last]); return ready; } };
}

test('removal before the off-page lookup resolves never renders the deleted reply', async () => {
  const { tail, renders, finish } = request();
  tail.removed(last);
  await finish();
  assert.deepEqual(renders, []);
});

test('unrelated removals preserve the pending reply; a later matching removal clears it', async () => {
  const { tail, renders, finish } = request();
  tail.removed({ ...last, id: 'msg_other' });
  tail.removed({ ...last, conversationId: 'ch_other' });
  await finish();
  tail.removed({ ...last, id: 'msg_other' });
  assert.deepEqual(renders, [last]);
  tail.removed(last);
  assert.deepEqual(renders, [last, undefined]);
});

test('an edit or a closed panel supersedes an older lookup', async () => {
  const a = request();
  const edit = { ...last, body: 'New' };
  a.tail.updated(edit);
  await a.finish();
  assert.deepEqual(a.renders, [edit]);
  const b = request();
  b.tail.cancel();
  await b.finish();
  assert.deepEqual(b.renders, []);
});
