import { expect, test, type Page } from '@playwright/test';

/**
 * INP proxy: the Event Timing API reports, per interaction, the time from input to next paint.
 * We click a button repeatedly WHILE ~150 tokens stream in, on a 4× throttled CPU, and take the
 * worst interaction — that is what INP reports on a real device. Target: < 200 ms ("good").
 */
async function worstInteractionDuring(page: Page, naive: boolean) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.goto('/');
  await page.evaluate(() => {
    const w = window as unknown as { __inp: number[]; __frames: number; __counting: boolean };
    w.__inp = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceEventTiming[]) if (e.interactionId) w.__inp.push(e.duration);
    }).observe({ type: 'event', durationThreshold: 16, buffered: true } as PerformanceObserverInit);
    // Count the animation frames that actually happen while streaming: the batcher's contract is
    // "at most one render per frame", whatever the display rate (60 Hz, 120 Hz ProMotion…).
    w.__frames = 0;
    w.__counting = true;
    const tick = () => {
      if (!w.__counting) return;
      w.__frames += 1;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  if (naive) await page.getByRole('checkbox', { name: /từng token/ }).check();
  await page.getByRole('button', { name: 'Tạo tóm tắt' }).click();
  const flag = page.getByTestId('flag-button');
  for (let i = 0; i < 8; i += 1) {
    await flag.click();
    await page.waitForTimeout(60);
  }
  await expect(page.getByTestId('ai-status')).toHaveText('Đã tạo xong tóm tắt.', { timeout: 25_000 });
  await expect(flag).toContainText('(8)');
  const frames = await page.evaluate(() => {
    const w = window as unknown as { __frames: number; __counting: boolean };
    w.__counting = false;
    return w.__frames;
  });
  await page.waitForTimeout(200);
  const stats = page.getByTestId('ai-stats');
  const tokens = Number(await stats.getAttribute('data-tokens'));
  const updates = Number(await stats.getAttribute('data-updates'));
  const worst = await page.evaluate(() => Math.max(0, ...(window as unknown as { __inp: number[] }).__inp));
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  return { tokens, updates, worst, frames };
}

test('batched streaming keeps interactions under the 200 ms INP budget on a 4× slower CPU', async ({ page }) => {
  const r = await worstInteractionDuring(page, false);
  test.info().annotations.push({ type: 'INP (batched)', description: `${r.worst.toFixed(0)} ms, ${r.tokens} tokens → ${r.updates} renders in ${r.frames} frames` });
  expect(r.tokens).toBeGreaterThan(100);
  // The guarantee is "≤ 1 render per animation frame", not a fixed token ratio: how many tokens
  // share a frame depends on the machine's speed and refresh rate (F-07 in AI_FAILURE_AUDIT.md).
  expect(r.updates).toBeLessThanOrEqual(r.frames + 1);
  expect(r.updates).toBeLessThan(r.tokens);
  expect(r.worst).toBeLessThan(200);
});

test('naive mode renders once per token (comparison baseline)', async ({ page }) => {
  const r = await worstInteractionDuring(page, true);
  test.info().annotations.push({ type: 'INP (naive)', description: `${r.worst.toFixed(0)} ms, ${r.tokens} tokens → ${r.updates} renders` });
  expect(r.updates).toBe(r.tokens);
});