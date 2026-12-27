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
const sentenceId = (project, index) => `${project}_sen_${index}`;
const tile = (page, id) => page.locator(`[data-sentence-id="${id}"]`);
const sentences = (page) => page.locator('.editor-surface .tile');
const bar = (page) => page.locator('.editor-toolbar.focus-toolbar');
const inlineBar = (page) => page.locator('.editor-toolbar:not(.focus-toolbar)');

async function waitFor(check, message, budget = 3000) {
  const until = Date.now() + budget;
  while (Date.now() < until) {
    if (await check()) return;
    await delay(50);
  }
  assert.ok(await check(), message);
}

async function capture(page, name) {
  if (!captures) return;
  await mkdir(captures, { recursive: true });
  await page.screenshot({ path: join(captures, `${name}.png`) });
}

const barHidden = (page) => bar(page).evaluate((node) => node.classList.contains('is-hidden'));

// The bar is deliberately unclickable while it is away: moving the mouse is what brings it back,
// so every interaction starts the way a person would.
async function revealBar(page) {
  await page.mouse.move(760, 520);
  await page.mouse.move(766, 512);
  await waitFor(async () => (await barHidden(page)) === false, 'Mouse movement brings the toolbar back');
  await delay(220);
}

async function clickBar(page, selector) {
  await revealBar(page);
  await bar(page).locator(selector).click();
}

test('Focus mode floats the full toolbar, hides it when idle, and leaves normal mode alone', async (t) => {
  const server = liveUrl ? null : await createServer({ server: { port: 0, host: '127.0.0.1' } });
  if (server) t.after(() => server.close());
  await server?.listen();
  const url = liveUrl ?? server.resolvedUrls.local[0];
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });
  await page.goto(url);
  await tile(page, sentenceId(mainId, 1)).waitFor();

  // Normal mode: the strip sits in the card and no floating bar exists.
  assert.equal(await inlineBar(page).isVisible(), true, 'The normal toolbar stays where it is');
  assert.equal(await bar(page).count(), 0, 'No floating toolbar outside focus mode');

  // Enter focus mode with the keyboard shortcut.
  await page.keyboard.press('Control+Shift+F');
  await page.locator('.focus-mode').waitFor();
  await bar(page).waitFor();
  assert.equal(await inlineBar(page).count(), 0, 'Focus mode swaps in the floating toolbar');
  assert.equal(await barHidden(page), false, 'The toolbar shows up as focus mode starts');

  // Every control the normal strip has is there, including the ones he named.
  for (const title of ['اليد', 'أداة الربط', 'لقطة PNG', 'لون الجملة', 'عرض Flow', 'بحث (F)']) {
    const control = bar(page).locator(`[title^="${title}"]`);
    assert.equal(await control.count(), 1, `Focus toolbar keeps "${title}"`);
  }
  const insert = bar(page).locator('button', { hasText: 'إدراج جملة' });
  assert.equal(await insert.count(), 1, 'Focus toolbar keeps the add-sentence button');
  await capture(page, 'focus-toolbar-visible');

  // Idle: it slides away and stops taking clicks.
  await waitFor(() => barHidden(page), 'The toolbar hides itself after a moment of no use', 6000);
  const hit = await bar(page).evaluate((node) => {
    const box = node.getBoundingClientRect();
    const target = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    return target ? !!target.closest('.editor-toolbar') : false;
  });
  assert.equal(hit, false, 'A hidden toolbar never intercepts a click');
  await delay(350); // let the slide finish before the picture
  await capture(page, 'focus-toolbar-hidden');

  // Any mouse movement brings it back.
  await page.mouse.move(700, 500);
  await waitFor(async () => (await barHidden(page)) === false, 'Mouse movement brings the toolbar back');

  // And its buttons really work: the hand tool turns panning on.
  await clickBar(page, '[title^="اليد"]');
  await page.locator('.editor-surface.pan-mode').waitFor();
  await clickBar(page, '[title^="اليد"]');
  assert.equal(await page.locator('.editor-surface.pan-mode').count(), 0, 'The hand tool toggles off again');

  // Add a sentence straight from the floating bar.
  const before = await sentences(page).count();
  await revealBar(page);
  await insert.click();
  await waitFor(async () => (await sentences(page).count()) === before + 1, 'إدراج جملة adds a sentence in focus mode');
  assert.equal(await page.locator('.focus-mode').count(), 1, 'Adding a sentence keeps focus mode on');
  // Clicking a sentence commits the new one and selects it for the colour menu.
  await tile(page, sentenceId(mainId, 1)).locator('.tile-text').click();

  // The colour menu inside the floating bar opens over the canvas.
  await clickBar(page, '[title^="لون الجملة"]');
  await page.locator('.focus-toolbar .dropdown-menu').waitFor();
  await page.locator('.focus-toolbar .dropdown-menu .swatch').first().click();
  assert.equal(await page.locator('.focus-toolbar .dropdown-menu').count(), 0, 'Picking a colour closes the menu');
  assert.equal(await page.locator('.focus-mode').count(), 1, 'The colour menu works inside focus mode');

  // Layout switch from the floating bar reaches the project.
  await clickBar(page, '[title^="عرض Vertical"]');
  await page.locator('.vertical-layout').waitFor();
  assert.equal(await page.locator('.focus-mode').count(), 1, 'Layout still switches inside focus mode');
  await clickBar(page, '[title^="عرض Flow"]');
  await page.locator('.flow-layout').waitFor();

  // Leaving focus mode restores the normal strip and keeps the canvas working.
  await page.keyboard.press('Control+Shift+F');
  await page.locator('.focus-mode').waitFor({ state: 'detached' });
  assert.equal(await bar(page).count(), 0, 'The floating toolbar goes away with focus mode');
  assert.equal(await inlineBar(page).isVisible(), true, 'The normal toolbar is back');
  const count = await sentences(page).count();
  await inlineBar(page).locator('button', { hasText: 'إدراج جملة' }).click();
  await waitFor(async () => (await sentences(page).count()) === count + 1, 'The normal toolbar still adds sentences');
  await page.keyboard.press('Escape');

  // Esc from focus mode also still works.
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+Shift+F');
  await page.locator('.focus-mode').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.focus-mode').waitFor({ state: 'detached' });
  assert.equal(await inlineBar(page).isVisible(), true, 'Escape leaves focus mode and restores the toolbar');

  // The change survives a reload.
  await page.reload();
  await tile(page, sentenceId(mainId, 1)).waitFor();
  assert.equal(await inlineBar(page).isVisible(), true);
  assert.equal(await bar(page).count(), 0);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
  assert.ok(saved.sentences.length >= before + 1);
});
