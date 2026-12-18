// #53: two disconnected owner PCs opening the same task's thread converge.
// Owns: real sync rows and separate chat histories. Never: devices or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agent } from '../chat/harness.ts';
import { link, makePc, Net, settle } from './sync-net.ts';
import { taskThread } from '../../../src/runtime/tasks/thread.ts';

test('independent opens sync as one task thread; its messages stay out of the parent', async () => {
  const net = new Net();
  const a = makePc(net, 'dev_a');
  const b = makePc(net, 'dev_b');
  link(a, b);
  for (const pc of [a, b]) pc.h.org.add(agent('ag_mara', 'Mara', { deviceId: 'dev_a' }));
  const chat = a.h.chats.create({ agentIds: ['ag_mara'], createdBy: 'human' });
  const task = a.h.tasks.create({ conversationId: chat.id, title: 'Apples', assigneeId: 'ag_mara', createdBy: 'human' });
  await settle();
  const open = (pc: typeof a) => taskThread(pc.h, pc.h.tasks.get(task.id)!, chat.id, task.messageId!, ['ag_mara']);
  net.up = false;
  const room = open(a);
  assert.equal(open(b).id, room.id);
  for (const [pc, body] of [[a, 'Alpha'], [b, 'Beta']] as const) {
    pc.h.chats.send({ conversationId: room.id, authorId: 'ag_mara', authorKind: 'agent', body });
  }
  await settle();
  net.up = true;
  assert.ok(await a.sync.catchUp('dev_b', undefined));
  assert.ok(await b.sync.catchUp('dev_a', undefined));
  await settle();
  for (const pc of [a, b]) {
    assert.equal(open(pc).id, room.id);
    assert.deepEqual(pc.h.chats.messages(room.id).map(m => m.body).sort(), ['Alpha', 'Beta']);
    assert.ok(!pc.h.chats.messages(chat.id).some(m => m.body === 'Alpha' || m.body === 'Beta'));
  }
});
