import { expect, test, type Page } from '@playwright/test';

/** A fake browser agent: collects the tools the page registers on document.modelContext. */
async function installAgent(page: Page) {
  await page.addInitScript(() => {
    const tools = new Map<string, { execute(input: unknown, client?: unknown): Promise<unknown> }>();
    Object.defineProperty(document, 'modelContext', {
      value: {
        registerTool: async (tool: { name: string; execute(input: unknown): Promise<unknown> }) => void tools.set(tool.name, tool),
        unregisterTool: (name: string) => void tools.delete(name)
      }
    });
    (window as unknown as { __agent: unknown }).__agent = {
      names: () => [...tools.keys()],
      call: (name: string, input: unknown) => {
        const tool = tools.get(name);
        if (!tool) return Promise.reject(new Error(`no tool ${name}`));
        return tool.execute(input, {}).then((value) => ({ ok: true, value }), (error: Error) => ({ ok: false, error: error.message }));
      }
    };
  });
}
const agent = (page: Page) => ({
  names: () => page.evaluate(() => (window as unknown as { __agent: { names(): string[] } }).__agent.names()),
  call: (name: string, input: unknown) =>
    page.evaluate(([n, i]) => (window as unknown as { __agent: { call(n: string, i: unknown): Promise<unknown> } }).__agent.call(n, i), [name, input] as const)
});

test.beforeEach(async ({ page }) => {
  await installAgent(page);
  await page.goto('/');
  await expect(page.getByText('4 WebMCP tools registered')).toBeVisible();
});

test('registers four tools and answers read-only questions without a dialog', async ({ page }) => {
  expect((await agent(page).names()).sort()).toEqual(['get_tracker_status', 'list_dossiers', 'post_fan_reaction', 'sign_petition']);
  expect(await agent(page).call('get_tracker_status', {})).toMatchObject({ ok: true, value: { team: 'Man Dan FC', losingStreak: 4, secondFromBottom: 'Man Dan FC' } });
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('mutating tools refuse signed-out users and invalid input before any dialog', async ({ page }) => {
  expect(await agent(page).call('post_fan_reaction', { body: 'hi' })).toMatchObject({ ok: false, error: expect.stringMatching(/not signed in/) });
  expect(await agent(page).call('sign_petition', { petitionId: '../../admin' })).toMatchObject({ ok: false, error: expect.stringMatching(/Invalid input/) });
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('requestUserInteraction consent: Deny changes nothing, Approve posts the exact text', async ({ page }) => {
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const denied = agent(page).call('post_fan_reaction', { body: 'Agent draft one' });
  const dialog = page.getByRole('dialog', { name: 'An AI agent wants to act for you' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('“Agent draft one”')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Deny' })).toBeFocused();
  await dialog.getByRole('button', { name: 'Deny' }).click();
  expect(await denied).toMatchObject({ ok: false, error: expect.stringMatching(/declined/) });

  const approved = agent(page).call('post_fan_reaction', { body: 'Agent draft two' });
  await expect(dialog.getByText('“Agent draft two”')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Deny' })).toBeFocused();
  await page.keyboard.press('Tab'); // focus moves Deny → Approve inside the modal
  await expect(dialog.getByRole('button', { name: 'Approve' })).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await approved).toMatchObject({ ok: true, value: { posted: true } });
  await expect(page.getByRole('list', { name: 'Fan reactions, newest first' })).toContainText('Agent draft two');
  await expect(page.getByRole('list', { name: 'Fan reactions, newest first' })).not.toContainText('Agent draft one');
});

test('Esc on the consent dialog denies', async ({ page }) => {
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  const call = agent(page).call('sign_petition', { petitionId: 'night-bus-14-report' });
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  expect(await call).toMatchObject({ ok: false, error: expect.stringMatching(/declined/) });
});
