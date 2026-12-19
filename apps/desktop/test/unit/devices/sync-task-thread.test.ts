// #53: owner PCs may open a task discussion from Work or the chat while offline.
// Owns: real sync rows, both histories and audience isolation. Never: real devices or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agent } from '../chat/harness.ts';
import { link, makePc, Net, settle } from './sync-net.ts';
import { threadAgents } from '../../../src/shared/model/task-thread.ts';
import { indexThreads, taskDiscussion } from '../../../src/ui/chat/thread-index.ts';
import { threadDisplay, missingReply } from '../../../src/ui/chat/thread-display.ts';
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
  const reconnect = async (since?: number, roomsFirst = false) => {
    await settle();
    net.up = true;
    const [first, second] = roomsFirst ? [b, a] : [a, b];
    assert.ok(await first.sync.catchUp(second.id, since));
    assert.ok(await second.sync.catchUp(first.id, since));
    await settle();
  };
  return { net, a, b, chat, task, plain, work, inChat, reconnect };
}

function preview(pc: Awaited<ReturnType<typeof pair>>['a'], parentId: string, anchor: string) {
  const rows = pc.h.chats.list();
  const parent = rows.find(row => row.id === parentId)!;
  const agents = threadAgents(parent, parent.members)!;
  return taskDiscussion(indexThreads(rows).get(anchor), parentId, agents)?.replies;
}

for (const reverse of [false, true]) {
  for (const tied of [false, true]) {
    test('offline preview matches the last displayed reply, reverse=' + reverse + ', tied=' + tied, async () => {
      const { a, b, chat, task, work, inChat, reconnect } = await pair();
      const left = a.h.chats.send({ conversationId: work(a).id, authorId: 'ag_mara', body: 'A' });
      if (!tied) b.h.clock.advance(500);
      const right = b.h.chats.send({ conversationId: inChat(b).id, authorId: 'ag_max', body: 'B' });
      assert.equal(left.createdAt === right.createdAt, tied);
      const newest = tied && left.id > right.id ? left : right;
      for (let i = 0; i < 2; i++) await reconnect(undefined, reverse);
      for (const pc of [a, b]) {
        const summary = preview(pc, chat.id, task.messageId!);
        assert.deepEqual(summary, { count: 2, authorId: newest.authorId }, pc.id);
        const shown = threadDisplay(pc.h.chats.messages(left.conversationId));
        assert.equal(shown.at(-1)?.id, newest.id, pc.id);
        assert.equal(shown.at(-1)?.authorId, summary?.authorId);
      }
    });
  }

  test('a late offline page preserves visible tail, pagination and unread counts, reverse=' + reverse, async () => {
    const { a, b, chat, task, work, inChat, reconnect } = await pair();
    const id = work(a).id;
    assert.equal(inChat(b).id, id);
    const since = a.h.clock.now() - 1;
    const ids = new Set<string>();
    for (let i = 0; i < 62; i++) {
      a.h.clock.advance(1);
      ids.add(a.h.chats.send({ conversationId: id, authorId: 'ag_mara', body: 'Old ' + i }).id);
    }
    b.h.clock.advance(500);
    const latest = b.h.chats.send({ conversationId: id, authorId: 'ag_max', body: 'Newest' });
    ids.add(latest.id);
    await reconnect(since, reverse);
    for (const pc of [a, b]) {
      const { chats } = pc.h;
      assert.deepEqual(preview(pc, chat.id, task.messageId!), { count: 63, authorId: 'ag_max' });
      assert.equal(chats.summary(id).unread, 63, pc.id);
      const page = chats.messages(id, { limit: 60 });
      const seqs = page.map(m => m.seq);
      const query = missingReply(chats.summary(id).latestReplySeq, page);
      assert.equal(!!query, pc === b);
      const extra = query && chats.messages(id, query)[0];
      const first = threadDisplay(page, extra);
      assert.equal(first.at(-1)?.id, latest.id);
      assert.deepEqual(page.map(m => m.seq), seqs, 'rendering does not move the cursor');
      const earlier = chats.messages(id, { beforeSeq: page[0].seq, limit: 60 });
      const full = threadDisplay([...earlier, ...page], extra);
      assert.deepEqual(new Set(full.filter(m => m.kind !== 'status').map(m => m.id)), ids);
      assert.equal(new Set(full.map(m => m.id)).size, full.length, 'no duplicate when paging reaches the pinned reply');
      assert.equal(full.length, chats.messages(id, { limit: 100 }).length, 'all rows including status lines');
      assert.equal(full.at(-1)?.authorId, 'ag_max');
      assert.equal(chats.summary(id).unread, 63, 'paging is not a read receipt');
      chats.markRead(id, 'human', page.at(-1)!.seq);
      assert.equal(chats.summary(id).unread, 0);
    }
    await settle();
    for (const pc of [a, b]) assert.equal(pc.h.chats.summary(id).unread, 0);
  });
}

test('the card follows roster changes without counting the other offline audience', async () => {
  const { a, b, chat, task, work, inChat, reconnect } = await pair();
  const team = work(a);
  a.h.chats.send({ conversationId: team.id, authorId: 'ag_mara', body: 'Draft' });
  a.h.clock.advance(1);
  a.h.chats.send({ conversationId: team.id, authorId: 'ag_max', body: 'Team' });
  b.h.clock.advance(500);
  b.h.chats.setMembers(chat.id, { remove: ['ag_max'] }, 'human');
  const solo = inChat(b);
  b.h.chats.send({ conversationId: solo.id, authorId: 'ag_mara', body: 'Restricted' });
  await reconnect();
  for (const pc of [a, b]) {
    assert.deepEqual(preview(pc, chat.id, task.messageId!), { count: 1, authorId: 'ag_mara' }, pc.id);
  }
  b.h.clock.advance(500);
  b.h.chats.setMembers(chat.id, { add: ['ag_max'] }, 'human');
  await settle();
  for (const pc of [a, b]) {
    assert.deepEqual(preview(pc, chat.id, task.messageId!), { count: 2, authorId: 'ag_max' }, pc.id);
  }
});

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

for (const mode of ['first', 'rooms first', 'deletion first']) {
  test('offline deletion keeps both audiences visible after two link-ups: ' + mode, async () => {
    const { a, b, chat, task, work, inChat, reconnect } = await pair();
    const since = mode === 'first' ? undefined : a.h.clock.now() - 1;
    const team = work(a);
    a.h.chats.send({ conversationId: team.id, authorId: 'ag_mara', body: 'Team' });
    b.h.chats.setMembers(chat.id, { remove: ['ag_max'] }, 'human');
    const restricted = inChat(b);
    b.h.chats.send({ conversationId: restricted.id, authorId: 'ag_mara', body: 'Restricted' });
    a.h.tasks.remove(task.id, 'human');
    for (let i = 0; i < 2; i++) await reconnect(since, mode !== 'deletion first');
    for (const pc of [a, b]) {
      const { chats } = pc.h;
      assert.deepEqual(chats.messages(team.id).map(m => m.body), ['Team']);
      assert.deepEqual(chats.messages(restricted.id).map(m => m.body), ['Restricted']);
      assert.ok(chats.members(team.id).some(m => m.memberId === 'ag_max' && m.leftAt === undefined));
      assert.ok(!chats.members(restricted.id).some(m => m.memberId === 'ag_max'));
      assert.ok(!pc.h.tasks.get(task.id));
      assert.equal(chats.message(task.messageId!), undefined);
      const children = nestChats(chats.list()).find(node => node.chat.id === chat.id)?.children;
      assert.deepEqual(children?.map(c => c.id).sort(), [team.id, restricted.id].sort(), pc.id);
    }
  });
}

for (const mode of ['first', 'delta']) test('a remote deletion detaches a discussion known only on the receiving PC: ' + mode, async () => {
  const { a, b, chat, task, work, reconnect } = await pair();
  const since = mode === 'first' ? undefined : a.h.clock.now() - 1;
  const room = work(b);
  b.h.chats.send({ conversationId: room.id, authorId: 'ag_mara', body: 'Beta' });
  a.h.tasks.remove(task.id, 'human');
  await reconnect(since);
  await reconnect(since);
  for (const pc of [b, a]) {
    assert.ok(!pc.h.tasks.get(task.id));
    assert.equal(pc.h.chats.message(task.messageId!), undefined);
    const children = nestChats(pc.h.chats.list()).find(node => node.chat.id === chat.id)?.children;
    assert.deepEqual(children?.map(c => c.id), [room.id], pc.id);
    assert.deepEqual(pc.h.chats.messages(room.id).map(m => m.body), ['Beta']);
  }
});

test('first sync keeps a thread when the card arrives later in the snapshot', async () => {
  const { net, a, task, work } = await pair();
  const room = work(a);
  await settle();
  const c = makePc(net, 'dev_c');
  link(a, c);
  net.up = true;
  assert.ok(await a.sync.catchUp(c.id, undefined));
  await settle();
  assert.ok(c.h.chats.message(task.messageId!));
  assert.equal(c.h.chats.get(room.id)?.settings.anchorId, task.messageId);
});

test('an interrupted snapshot retains replies when a third PC deletes the missing card before reverse sync', async () => {
  const { net, a, b, task, chat, work } = await pair();
  const room = work(a);
  await settle();
  const c = makePc(net, 'dev_c');
  link(a, c);
  const receive = c.handlers.get('sync.rows')!;
  c.handlers.set('sync.rows', async (params, from) => {
    const result = await receive(params, from);
    if (c.h.chats.get(room.id)) net.up = false;
    return result;
  });
  net.up = true;
  assert.equal(await a.sync.catchUp(c.id, undefined), false);
  c.handlers.set('sync.rows', receive);
  assert.equal(c.h.chats.get(room.id)?.settings.anchorId, task.messageId);
  assert.equal(c.h.chats.message(task.messageId!), undefined);
  net.up = true;
  a.h.chats.send({ conversationId: room.id, authorId: 'ag_mara', body: 'Keep this decision' });
  await settle();
  assert.equal(c.h.chats.messages(room.id).length, 1);
  net.pcs.delete(a.id); // Neither a reverse sync nor a repair from the originating PC is possible.
  link(b, c);
  b.h.tasks.remove(task.id, 'human');
  await settle();
  assert.ok(c.stamps.get('messages/' + task.messageId)?.gone);
  const children = nestChats(c.h.chats.list()).find(node => node.chat.id === chat.id)?.children;
  assert.deepEqual(children?.map(child => child.id), [room.id]);
  assert.deepEqual(c.h.chats.messages(room.id).map(message => message.body), ['Keep this decision']);
});
