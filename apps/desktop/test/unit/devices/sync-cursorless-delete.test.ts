// A dropped first link can already have delivered live rows without a cursor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agent } from '../chat/harness.ts';
import { link, makePc, Net, settle } from './sync-net.ts';

for (const reverse of [false, true]) {
  test('cursorless owner catch-up includes offline task and card removals, stale peer first: ' + reverse, async () => {
    const net = new Net();
    const a = makePc(net, 'dev_a');
    const b = makePc(net, 'dev_b');
    link(a, b);
    for (const pc of [a, b]) pc.h.org.add(agent('ag_mara', 'Mara', { deviceId: a.id }));
    const chat = a.h.chats.create({ agentIds: ['ag_mara'], createdBy: 'human' });
    const create = (title: string) => a.h.tasks.create({ conversationId: chat.id, title, assigneeId: 'ag_mara', createdBy: 'human' });
    const task = create('Remove');
    const keep = create('Keep');
    await settle();
    assert.ok(b.h.tasks.get(task.id) && b.h.chats.message(task.messageId!));
    net.up = false;
    a.h.tasks.remove(task.id, 'human');
    await settle();
    net.up = true;
    const [first, second] = reverse ? [b, a] : [a, b];
    for (let round = 0; round < 2; round++) {
      assert.ok(await first.sync.catchUp(second.id, undefined));
      assert.ok(await second.sync.catchUp(first.id, undefined));
      await settle();
      for (const pc of [a, b]) {
        assert.ok(!pc.h.tasks.get(task.id), pc.id + ': task');
        assert.ok(!pc.h.chats.message(task.messageId!), pc.id + ': card');
        assert.ok(pc.h.tasks.get(keep.id) && pc.h.chats.message(keep.messageId!));
      }
    }
  });
}

test('cursorless removal pages preserve timestamps and stay on owner links', async () => {
  const net = new Net();
  const a = makePc(net, 'dev_a');
  const b = makePc(net, 'dev_b');
  const employee = makePc(net, 'dev_employee');
  link(a, b);
  link(a, employee, 'per_lena000001');
  const removed = { at: 101, h: '', gone: true } as const;
  for (let i = 0; i < 205; i++) a.stamps.set('messages/m_' + i, removed);
  a.stamps.set('tasks/task_old', removed);
  b.stamps.set('tasks/task_old', { at: 102, h: 'newer' });
  assert.ok(await a.sync.catchUp(b.id, undefined));
  assert.equal(b.stamps.since('messages/', -1).filter(row => row.stamp.gone).length, 205);
  assert.deepEqual(b.stamps.get('messages/m_99'), { ...removed, ownerOnly: true });
  assert.equal(b.stamps.get('tasks/task_old')?.h, 'newer');
  net.calls.length = 0;
  assert.ok(await a.sync.catchUp(employee.id, undefined));
  assert.ok(!net.calls.some(call => /m_\d+|task_old/.test(JSON.stringify(call.params))));
});

test('cursorless deletions stay on owner links when relayed immediately or after a reconnect', async () => {
  const net = new Net();
  const a = makePc(net, 'dev_a');
  const relay = makePc(net, 'dev_relay');
  const employee = makePc(net, 'dev_employee');
  link(a, relay);
  link(relay, employee, 'per_lena000001');
  const deleted = { at: 101, h: '', gone: true } as const;
  a.stamps.set('messages/m_removed', deleted);
  a.stamps.set('tasks/task_removed', deleted);
  assert.ok(await a.sync.catchUp(relay.id, undefined));
  await settle();
  const leaked = () => net.calls.filter(call => call.to === employee.id && /m_removed|task_removed/.test(JSON.stringify(call.params))).length;
  assert.ok(relay.stamps.get('messages/m_removed')?.gone);
  assert.ok(relay.stamps.get('tasks/task_removed')?.gone);
  assert.equal(leaked(), 0, 'live relay');
  assert.ok(await relay.sync.catchUp(employee.id, 0));
  assert.equal(leaked(), 0, 'employee reconnect');
});
