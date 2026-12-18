// #53: owner PCs may open a task discussion from Work or the chat while offline.
// Owns: real sync rows, both histories and audience isolation. Never: real devices or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agent } from '../chat/harness.ts';
import { link, makePc, Net, settle } from './sync-net.ts';
import { nestChats } from '../../../src/ui/chat/list-order.ts';
import { openThread } from '../../../src/runtime/chat/children.ts';
import { taskThread } from '../../../src/runtime/tasks/thread.ts';

async function pair() {
  const net = new Net();
  const a = makePc(net, 'dev_a');
  const b = makePc(net, 'dev_b');
  link(a, b);
  for (const pc of [a, b]) {
    pc.h.org.add(agent('ag_mara', 'Mara', { deviceId: 'dev_a' }));
    pc.h.org.add(agent('ag_max', 'Max', { deviceId: 'dev_a', mode: 'manager' }));
  }
  const chat = a.h.chats.create({ agentIds: ['ag_max', 'ag_mara'], createdBy: 'human' });
  const task = a.h.tasks.create({ conversationId: chat.id, title: 'Apples', assigneeId: 'ag_mara', createdBy: 'human' });
  const plain = a.h.chats.send({ conversationId: chat.id, authorId: 'ag_mara', body: 'Plain message' });
  await settle();
  net.up = false;
  const work = (pc: typeof a) => taskThread(pc.h, pc.h.tasks.get(task.id)!, chat.id, task.messageId!, ['ag_max', 'ag_mara']);
  const inChat = (pc: typeof a) => openThread(pc.h, task.messageId!, 'human');
  const reconnect = async () => {
    await settle();
    net.up = true;
    assert.ok(await a.sync.catchUp('dev_b', undefined));
    assert.ok(await b.sync.catchUp('dev_a', undefined));
    await settle();
  };
  return { a, b, chat, task, plain, work, inChat, reconnect };
}

for (const entry of ['Work', 'Chat']) {
  test('offline Work + ' + entry + ' converge on one task thread with both histories', async () => {
    const { a, b, chat, work, inChat, reconnect } = await pair();
    const left = work(a);
    const right = entry === 'Work' ? work(b) : inChat(b);
    a.h.chats.send({ conversationId: left.id, authorId: 'ag_mara', body: 'Alpha' });
    b.h.chats.send({ conversationId: right.id, authorId: 'ag_mara', body: 'Beta' });
    await reconnect();
    for (const pc of [a, b]) {
      assert.deepEqual(pc.h.chats.messages(work(pc).id).map(m => m.body).sort(), ['Alpha', 'Beta']);
      assert.equal(inChat(pc).id, left.id);
      assert.equal(work(pc).id, right.id);
      assert.equal(pc.h.chats.lead(left.id), 'ag_mara');
      assert.ok(!pc.h.chats.messages(chat.id).some(m => m.body === 'Alpha' || m.body === 'Beta'));
    }
  });
}

test('different audiences keep separate histories after reconnect', async () => {
  const { a, b, chat, task, work, inChat, reconnect } = await pair();
  const left = work(a);
  b.h.chats.setMembers(chat.id, { remove: ['ag_max'] }, 'human');
  const right = inChat(b);
  assert.notEqual(left.id, right.id);
  a.h.chats.send({ conversationId: left.id, authorId: 'ag_mara', body: 'Team' });
  b.h.chats.send({ conversationId: right.id, authorId: 'ag_mara', body: 'Restricted' });
  await reconnect();
  for (const pc of [a, b]) {
    assert.deepEqual(pc.h.chats.messages(left.id).map(m => m.body), ['Team']);
    assert.deepEqual(pc.h.chats.messages(right.id).map(m => m.body), ['Restricted']);
    assert.ok(!pc.h.chats.members(right.id).some(m => m.memberId === 'ag_max'));
    const roster = pc.h.chats.members(chat.id).filter(m => m.kind === 'agent' && m.leftAt === undefined).map(m => m.memberId);
    const expected = roster.includes('ag_max') ? left.id : right.id;
    assert.equal(inChat(pc).id, expected);
    assert.equal(taskThread(pc.h, pc.h.tasks.get(task.id)!, chat.id, task.messageId!, roster).id, expected);
  }
  a.h.tasks.remove(task.id, 'human');
  await settle();
  for (const pc of [a, b]) {
    const rows = pc.h.chats.list();
    const tree = nestChats(rows);
    assert.deepEqual(tree.find(node => node.chat.id === chat.id)?.children.map(c => c.id).sort(), [left.id, right.id].sort());
    assert.deepEqual(pc.h.chats.messages(left.id).map(m => m.body), ['Team']);
    assert.deepEqual(pc.h.chats.messages(right.id).map(m => m.body), ['Restricted']);
    assert.ok(!pc.h.chats.members(right.id).some(m => m.memberId === 'ag_max'));
  }
});

test('ordinary messages still get ordinary local thread ids', async () => {
  const { a, b, plain } = await pair();
  assert.notEqual(openThread(a.h, plain.id, 'human').id, openThread(b.h, plain.id, 'human').id);
});
