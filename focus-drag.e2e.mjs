import assert from 'node:assert/strict';
import test from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const liveUrl = process.env.IDEANOTE_TEST_URL;
const captures = process.env.IDEANOTE_TEST_CAPTURES;
const storageKey = 'ideanote-pro:data';
const mainId = 'demo_prj_main';
const freeId = 'demo_prj_free';
const sentenceId = (project, index) => `${project}_sen_${index}`;
const tile = (page, id) => page.locator(`[data-sentence-id="${id}"]`);
const sentences = (page) => page.locator('.editor-surface .tile');
const visibleOrder = (page) => sentences(page).evaluateAll((nodes) => nodes.map((node) => node.dataset.sentenceId));
const persisted = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);

async function waitFor(check) {
  const until = Date.now() + 3000;
  while (Date.now() < until) {
    if (await check()) return;
    await delay(50);
  }
  assert.ok(await check(), 'Expected the UI change to finish');
}

async function capture(page, name) {
  if (!captures) return;
  await mkdir(captures, { recursive: true });
  await page.screenshot({ path: join(captures, `${name}.png`), animations: 'disabled' });
}

async function beginDrag(page, source) {
  const grip = source.locator('.tile-handle');
  assert.equal(await grip.isVisible(), true, 'Sentence drag handle must be usable');
  const box = await grip.boundingBox();
  assert.ok(box);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 11, y, { steps: 4 });
  await source.locator('xpath=self::*[contains(@class," dragging")]').waitFor();
}

async function dropOn(page, target, fractions = { x: 0.5, y: 0.5 }) {
  const box = await target.boundingBox();
  assert.ok(box);
  await page.mouse.move(box.x + box.width * fractions.x, box.y + box.height * fractions.y, { steps: 28 });
  await page.mouse.up();
}

async function verifyFocusDrag(page) {
  const first = sentenceId(mainId, 1);
  const next = sentenceId(mainId, 2);
  const start = await visibleOrder(page);
  assert.ok(start.indexOf(first) < start.indexOf(next));
  await page.keyboard.press('Control+Shift+F');
  await page.locator('.focus-mode').waitFor();
  const zone = page.locator('.new-block-zone');
  assert.equal(await zone.isVisible(), false, 'The new-block strip should stay out of the way until drag starts');
  await capture(page, 'focus-before');
  await beginDrag(page, tile(page, first));
  await dropOn(page, tile(page, next), { x: 0.5, y: 0.09 });
  await waitFor(async () => {
    const order = await visibleOrder(page);
    return order.length === start.length && order.indexOf(first) === order.indexOf(next) + 1;
  });
  await capture(page, 'focus-reordered');

  const oldGroupId = (await persisted(page)).sentences.find((row) => row.id === first).groupId;
  await beginDrag(page, tile(page, first));
  await zone.waitFor();
  await capture(page, 'focus-drop-target');
  await dropOn(page, zone);
  await waitFor(async () => {
    const data = await persisted(page);
    const newGroupId = data.sentences.find((row) => row.id === first)?.groupId;
    return !!newGroupId && newGroupId !== oldGroupId &&
      data.groups.some((group) => group.id === newGroupId) &&
      data.sentences.filter((row) => row.groupId === newGroupId && !row.deletedAt).length === 1;
  });
  assert.equal(await sentences(page).count(), start.length);
  await capture(page, 'focus-new-block');
  const changed = await visibleOrder(page);
  const groupId = (await persisted(page)).sentences.find((row) => row.id === first).groupId;
  await page.reload();
  await tile(page, first).waitFor();
  assert.deepEqual(await visibleOrder(page), changed);
  assert.equal((await persisted(page)).sentences.find((row) => row.id === first).groupId, groupId);
  await page.keyboard.press('Control+Shift+F');
  await page.locator('.focus-mode').waitFor();
  await capture(page, 'focus-after-reload');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.focus-mode').count(), 0);
}

async function verifyOtherGestures(page) {
  const first = sentenceId(mainId, 3);
  const next = sentenceId(mainId, 4);
  await beginDrag(page, tile(page, first));
  await dropOn(page, tile(page, next), { x: 0.5, y: 0.09 });
  await waitFor(async () => {
    const order = await visibleOrder(page);
    return order.indexOf(first) === order.indexOf(next) + 1;
  });
  const reordered = await visibleOrder(page);
  await tile(page, first).locator('.tile-text').click();
  await page.keyboard.press('Alt+ArrowUp');
  await waitFor(async () => (await visibleOrder(page)).indexOf(first) === reordered.indexOf(first) - 1);
  await page.keyboard.press('Alt+ArrowDown');
  assert.deepEqual(await visibleOrder(page), reordered);

  await page.locator('.sidebar .project-row').filter({ hasText: 'لوحة حرة' }).click();
  const surface = page.locator('.editor-surface');
  const canvas = surface.locator('.free-layout');
  await canvas.waitFor();
  const bounds = await surface.boundingBox();
  assert.ok(bounds);
  const x = bounds.x + bounds.width * 0.77;
  const y = bounds.y + bounds.height * 0.54;
  const count = await sentences(page).count();
  await page.mouse.click(x, y);
  assert.equal(await sentences(page).count(), count);
  await page.mouse.dblclick(x, y);
  await surface.locator('[contenteditable=true]').waitFor();
  assert.equal(await sentences(page).count(), count + 1);
  await page.keyboard.press('Escape');

  const scroll = () => surface.evaluate((node) => [node.scrollLeft, node.scrollTop]);
  const pan = async (dx, dy) => {
    const area = await surface.boundingBox();
    assert.ok(area);
    const startX = area.x + area.width * 0.65;
    const startY = area.y + area.height * 0.65;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + dx, startY + dy, { steps: 20 });
    await page.mouse.up();
  };
  const handButton = page.locator('button[title^="اليد"]');
  // Force overflow in both axes on this intentionally large canvas.
  await page.setViewportSize({ width: 1150, height: 760 });
  const beforeHand = await scroll();
  await handButton.click();
  await page.locator('.editor-surface.pan-mode').waitFor();
  await pan(-125, -100);
  const afterHand = await scroll();
  assert.notDeepEqual(afterHand, beforeHand, 'Hand tool pans the free canvas');
  await page.keyboard.press('h');
  assert.equal(await page.locator('.editor-surface.pan-mode').count(), 0);
  await page.keyboard.down('Space');
  await pan(75, 55);
  await page.keyboard.up('Space');
  assert.notDeepEqual(await scroll(), afterHand, 'Space-drag pans the free canvas');
  assert.equal(await sentences(page).count(), count + 1);
}

test('Focus mode reorders a sentence, creates a block, and saves both; normal editor gestures still work', async (t) => {
  const server = liveUrl ? null : await createServer({ server: { port: 0, host: '127.0.0.1' } });
  if (server) t.after(() => server.close());
  await server?.listen();
  const url = liveUrl ?? server.resolvedUrls.local[0];
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1600, height: 1350 } });
  await page.goto(url);
  await tile(page, sentenceId(mainId, 1)).waitFor();
  await verifyFocusDrag(page);
  await verifyOtherGestures(page);
});
