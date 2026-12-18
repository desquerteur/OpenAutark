// #53: a task card has one discussion in its current audience, never a copy in a new chat.
// Owns: owner and phone RPC behavior, moves and deletion. Never: real profiles or engines.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agent } from '../chat/harness.ts';
import { OWNER, PHONE, TestClient, rpcFixture } from './s1-helpers.ts';
import { openThread } from '../../../src/runtime/chat/children.ts';
import type { Conversation } from '../../../src/shared/model/chat.ts';

function setup() {
  const f = rpcFixture();
  f.org.add(agent('ag_manager', 'Manager', { mode: 'manager' }));
  f.org.add(agent('ag_ava', 'Ava'));
  const chat = f.chats.create({ agentIds: ['ag_manager', 'ag_ava'], createdBy: 'human' });
  const task = f.tasks.create({ conversationId: chat.id, title: 'The orchard', assigneeId: 'ag_ava', createdBy: 'human' });
  const request = { id: task.id, conversationId: chat.id, messageId: task.messageId!, agentIds: ['ag_manager', 'ag_ava'] };
  const owner = new TestClient(f.server, OWNER);
  const phone = new TestClient(f.server, PHONE);
  const open = () => phone.call<Conversation>('tasks.thread', request);
  return { ...f, chat, task, request, owner, phone, open };
}

test('one quiet task thread from phone and desktop, owner leads; deleting the card retains the discussion', async t => {
  const f = setup();
  t.after(f.cleanup);
  const before = f.chats.messages(f.chat.id).length;
  const room = await f.open();
  assert.equal(room.settings.anchorId, f.task.messageId);
  assert.equal(room.settings.parentId, f.chat.id);
  assert.equal(f.chats.lead(room.id), 'ag_ava');
  assert.deepEqual(f.chats.members(room.id).map(m => m.memberId).sort(), ['ag_ava', 'ag_manager', 'human']);
  assert.equal((await f.owner.call<Conversation>('tasks.thread', f.request)).id, room.id);
  assert.equal(f.chats.messages(f.chat.id).length, before);
  assert.equal(f.chats.messages(room.id).length, 0);
  f.chats.send({ conversationId: room.id, authorId: 'human', body: 'Keep this decision' });
  f.tasks.remove(f.task.id, 'human');
  assert.equal(f.chats.get(room.id)?.settings.anchorId, undefined);
  assert.equal(f.chats.messages(room.id)[0].body, 'Keep this decision');
  assert.ok((await f.owner.request('tasks.thread', f.request)).error);
  f.chats.remove(f.chat.id);
  assert.equal(f.chats.get(room.id)?.settings.parentId, undefined);
});

test('reject stale card, hidden, private, missing chat permission and agent identity', async t => {
  const f = setup();
  t.after(f.cleanup);
  const limited = new TestClient(f.server, { kind: 'device', deviceId: 'dev_tasks', capabilities: ['tasks'] });
  const agentClient = new TestClient(f.server, { kind: 'owner', agentId: 'ag_ava' });
  const cli = new TestClient(f.server, { kind: 'owner' });
  for (const client of [limited, agentClient, cli]) assert.ok((await client.request('tasks.thread', f.request)).error);
  assert.ok((await f.owner.request('tasks.thread', { ...f.request, agentIds: ['ag_ava'] })).error);
  assert.ok((await f.owner.request('tasks.thread', { ...f.request, messageId: 'msg_old' })).error);
  f.db.run('UPDATE tasks SET private = 1 WHERE id = ?', [f.task.id]);
  assert.ok((await f.owner.request('tasks.thread', f.request)).error);
  f.db.run('UPDATE tasks SET private = 0 WHERE id = ?', [f.task.id]);
  f.chats.update(f.chat.id, { settings: { hiddenFromList: true } }, 'human');
  assert.ok((await f.owner.request('tasks.thread', f.request)).error);
  assert.equal(f.db.all("SELECT id FROM conversations WHERE json_extract(settings, '$.anchorId') IS NOT NULL").length, 0);
});

test('an existing thread keeps its lead; a changed audience or moved task cannot carry the discussion along', async t => {
  const f = setup();
  t.after(f.cleanup);
  const room = openThread(f.services, f.task.messageId!, 'ag_manager');
  assert.equal((await f.open()).id, room.id);
  assert.equal(f.chats.lead(room.id), 'ag_manager');
  f.chats.setMembers(f.chat.id, { remove: ['ag_manager'] }, 'human');
  assert.ok((await f.phone.request('tasks.thread', { ...f.request, agentIds: ['ag_ava'] })).error);
  assert.throws(() => openThread(f.services, f.task.messageId!, 'human'), /different members/);
  const next = f.chats.create({ agentIds: ['ag_ava'], createdBy: 'human' });
  f.db.run('UPDATE tasks SET conversation_id = ? WHERE id = ?', [next.id, f.task.id]);
  for (const conversationId of [f.chat.id, next.id]) assert.ok((await f.phone.request('tasks.thread', { ...f.request, conversationId })).error);
  assert.equal(f.chats.get(room.id)?.settings.parentId, f.chat.id);
  f.chats.remove(f.chat.id);
  assert.equal(f.chats.get(room.id), undefined);
});
