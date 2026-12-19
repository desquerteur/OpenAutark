// #53 wave B on the real Work view, desktop (light/dark) and a 360px phone: two tasks of an agent that wait on the person
// with the same question are ONE "Waiting on you" card; one Reply opens both; a plan point handed over shows its owner
// pill in the task detail, opens its task, and is ticked when that task is done. The agent's waits come from a real turn
// of the fake engine ([[tool:…]]), so the path is the one an agent takes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron as electron } from 'playwright-core';
import { connect } from '../e2e/lib/runtime-client.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const executablePath = path.join(root, 'node_modules/electron/dist', process.platform === 'win32' ? 'electron.exe' : 'electron');

test('Work: one bundled card for one question, one answer for all; linked plan point in the detail', { timeout: 240_000 }, async t => {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'autark-waveb-'));
  const shots = process.env.SCREENSHOTS && path.resolve(process.env.SCREENSHOTS);
  if (shots) await mkdir(shots, { recursive: true });
  const app = await electron.launch({ executablePath, args: [root], cwd: root,
    env: { ...process.env, WORKFORCE_TEST_DATA: profile, WORKFORCE_FAKE_ENGINE: '1' } });
  let rpc;
  t.after(async () => {
    rpc?.close(); await app.close().catch(() => {});
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }).catch(() => {});
  });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForSelector('.shell', { timeout: 60_000 });
  const info = JSON.parse(await readFile(path.join(profile, 'runtime.json'), 'utf8'));
  rpc = await connect(info.port, info.token, 'cli');
  await rpc.call('settings.update', { onboarding: { step: 'done' } });
  const agent = (await rpc.call('agents.list')).find(a => a.id);
  assert.ok(agent);
  const chat = await rpc.call('chats.create', { title: 'Print run', agentIds: [agent.id] });
  const flyer = await rpc.call('tasks.create', { title: 'Print the flyer', to: agent.id, conversationId: chat.id });
  const header = await rpc.call('tasks.create', { title: 'Build the site header', to: agent.id, conversationId: chat.id });
  const wait = (taskId, why) => `[[tool:tasks.update ${JSON.stringify({ taskId, status: 'waiting', on: 'who', who: 'human', why })}]]`;
  await rpc.call('messages.send', { conversationId: chat.id, body: `Both need the logo ${wait(flyer.id, 'Is the logo final?')} ${wait(header.id, 'is the LOGO final')}` });
  const until = async (check, what) => {
    for (let i = 0; i < 150; i++) { if (await check()) return; await new Promise(r => setTimeout(r, 200)); }
    assert.fail(`timed out: ${what}`);
  };
  await until(async () => (await rpc.call('tasks.get', { id: header.id })).status === 'waiting', 'the agent turn set both waits');

  const openWork = () => page.evaluate(() => { location.hash = '#/tasks'; });
  await openWork();
  const card = page.locator('.waiting-card');
  await card.first().waitFor();
  assert.equal(await card.count(), 1, 'one card for one question');
  assert.match(await card.innerText(), /Is the logo final\?/);
  assert.match(await card.innerText(), /2 tasks wait on this/);
  assert.equal(await card.locator('.waiting-card-task').count(), 2);

  for (const [name, width, theme] of [['desktop', 1280, 'light'], ['desktop-dark', 1280, 'dark'], ['phone', 360, 'light']]) {
    await app.evaluate(({ BrowserWindow }, width) => {
      const win = BrowserWindow.getAllWindows().find(w => w.isVisible());
      win.setMinimumSize(320, 480); win.setSize(width, 820);
    }, width);
    await page.emulateMedia({ colorScheme: theme });
    await openWork();
    await card.waitFor();
    await page.waitForFunction(() => document.documentElement.scrollWidth <= innerWidth, null, { polling: 100 });
    assert.ok(await card.evaluate(el => el.scrollWidth <= el.clientWidth), `${name}: card fits`);
    if (shots) await page.screenshot({ path: path.join(shots, `waveb-card-${name}.png`) });
  }

  await card.locator('.waiting-card-reply').fill('Yes, use v3.');
  await card.getByRole('button', { name: 'Reply' }).click();
  await card.waitFor({ state: 'detached', timeout: 15_000 });
  for (const id of [flyer.id, header.id]) assert.equal((await rpc.call('tasks.get', { id })).status, 'open', 'one answer opened both');
  const lines = (await rpc.call('messages.list', { conversationId: chat.id })).filter(m => m.authorKind === 'human' && m.body === 'Yes, use v3.');
  assert.equal(lines.length, 2, "the person's words in the task's chat, once per task");

  // The same reply was posted on two tasks. Only the flyer's own copy is in its history.
  await page.evaluate(id => { location.hash = '#/tasks?task=' + id; }, flyer.id);
  const history = page.locator('.tasks-detail .task-history');
  const show = history.getByRole('button', { name: 'Show recent activity' });
  await show.focus();
  await show.press('Enter');
  const answer = history.getByRole('button', { name: 'Yes, use v3.', exact: true });
  await answer.waitFor();
  assert.equal(await answer.count(), 1);
  assert.ok(await history.evaluate(el => el.scrollWidth <= el.clientWidth), 'activity fits the phone');
  await history.getByRole('button', { name: 'Hide recent activity' }).click();
  await answer.waitFor({ state: 'detached' });

  // Open the card's thread with the keyboard on the phone and again on desktop.
  // Just looking at the task does not make one. Opening it posts nothing.
  const rooms = async () => (await rpc.call('chats.list', {})).filter(row => row.settings.anchorId === flyer.messageId);
  assert.equal((await rooms()).length, 0);
  let roomId;
  for (const width of [360, 1280]) {
    if (width === 1280) {
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.isVisible()).setSize(1280, 820));
      await page.evaluate(id => { location.hash = '#/tasks?task=' + id; }, flyer.id);
    }
    const discussion = page.locator('.tasks-detail .task-thread');
    await discussion.waitFor();
    assert.ok(await discussion.evaluate(el => el.scrollWidth <= el.clientWidth));
    assert.ok((await discussion.innerText()).includes(agent.name));
    await discussion.getByRole('button', { name: 'Open task thread' }).press('Enter');
    await page.locator('.thread-column .composer-area textarea').waitFor();
    const rows = await rooms();
    assert.equal(rows.length, 1);
    roomId ??= rows[0].id;
    assert.equal(rows[0].id, roomId);
    assert.equal((await rpc.call('messages.list', { conversationId: roomId })).length, width === 360 ? 0 : 2);
    if (shots) await page.screenshot({ path: path.join(shots, 'waveb-thread-' + width + '.png') });
    if (width === 360) {
      await page.locator('.chat-panel.sheet .chat-panel-close').click();
      await page.locator('.thread-column').waitFor({ state: 'detached' });
      const bubble = page.locator('.task-message[data-message-id="' + flyer.messageId + '"]');
      await bubble.locator('.task-bubble-toggle').click();
      const action = bubble.locator('.task-thread');
      await action.waitFor();
      assert.ok(await action.evaluate(el => el.scrollWidth <= el.clientWidth));
      const preview = action.locator('.muted');
      assert.equal(await preview.innerText(), 'You and ' + agent.name);
      await rpc.call('messages.send', { conversationId: roomId, body: 'Check the flyer proof' });
      await until(async () => {
        const messages = await rpc.call('messages.list', { conversationId: roomId });
        return messages.some(m => m.authorId === agent.id && m.body.includes('Check the flyer proof'));
      }, 'a real reply from the synthetic agent');
      const expected = 'You and ' + agent.name + ' · 2 replies · ' + agent.name;
      await until(async () => (await preview.innerText()) === expected, 'live count and last author');
      await action.scrollIntoViewIfNeeded();
      assert.ok(await action.evaluate(el => el.scrollWidth <= el.clientWidth));
      if (shots) await page.screenshot({ path: path.join(shots, 'reply-preview-360.png') });
      await action.getByRole('button', { name: 'Open task thread' }).press('Enter');
      await page.locator('.thread-column .composer-area textarea').waitFor();
      assert.deepEqual((await rooms()).map(row => row.id), [roomId]);
      assert.deepEqual((await rooms())[0].replies, { count: 2, authorId: agent.id });
      const replies = await rpc.call('messages.list', { conversationId: roomId });
      const last = replies.find(m => m.authorId === agent.id);
      const rendered = page.locator('.thread-column article.message');
      await until(async () => await rendered.count() === 2, 'both replies displayed after reopening');
      assert.equal(await rendered.last().getAttribute('data-message-id'), last.id);
    }
  }
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find(w => w.isVisible()).setSize(360, 820));

  // A plan point handed over: its pill in the detail names the owner and the task state, opens it, ticks with it.
  const holder = await rpc.call('tasks.create', { title: 'Ship the release', to: agent.id, plan: ['Write notes', 'Build installer'] });
  await rpc.call('tasks.handOverItem', { id: holder.id, itemId: 'p2', to: 'human' });
  const linkedId = (await rpc.call('tasks.get', { id: holder.id })).ledger.checklist.find(i => i.id === 'p2').taskId;
  assert.ok(linkedId);
  await openWork();
  await page.locator(`.quest-card[data-task-id="${holder.id}"] .quest-card-head`).click(); // with a linked piece it is a quest
  await page.locator('.tasks-detail').waitFor();
  const pill = page.locator('.task-plan li[data-item="p2"] .task-plan-link');
  await pill.waitFor();
  assert.match(await pill.innerText(), /open/);
  assert.ok(await page.locator('.task-plan li[data-item="p2"] input').isDisabled(), 'ticked by its task, not by hand');
  if (shots) await page.screenshot({ path: path.join(shots, 'waveb-plan-link-phone.png') });
  await pill.click();
  await page.waitForFunction(id => location.hash.includes(id), linkedId, { polling: 100 });
  await rpc.call('tasks.finish', { id: linkedId });
  await until(async () => (await rpc.call('tasks.get', { id: holder.id })).ledger.plan.includes('✓ Build installer'), 'the point is ticked');
  // The finished child stays finished. Cancel does nothing; a double click has one confirmation.
  const repeat = page.locator('.tasks-detail .task-repeat');
  await repeat.waitFor();
  const copies = async () => (await rpc.call('tasks.list', { status: ['open'], includeSteps: true }))
    .filter(task => task.title === 'Build installer' && task.id !== linkedId);
  await repeat.click();
  const dialog = page.locator('dialog[open]').filter({ hasText: 'Run again?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  assert.equal((await copies()).length, 0);
  await repeat.evaluate(button => { button.click(); button.click(); });
  assert.match(await dialog.innerText(), /payments/);
  await dialog.getByRole('button', { name: 'Start new task' }).click();
  await until(async () => (await copies()).length > 0, 'repeat created a fresh task');
  const [copy, ...extra] = await copies();
  assert.equal(extra.length, 0);
  assert.equal(copy.parentId, undefined);
  assert.equal((await rpc.call('tasks.get', { id: linkedId })).status, 'done');
  await page.waitForFunction(id => location.hash.includes(id), copy.id);
  assert.deepEqual(errors, []);
});
