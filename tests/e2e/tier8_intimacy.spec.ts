import type { Page } from '@playwright/test';
import { assertNoHorizontalOverflow, expect, test } from './helpers';

const KEY = 'mapa-mysli:v1:intimita';

async function answer(page: Page, from: number, to: number) {
  for (let i = from; i <= to; i += 1) {
    await expect(page.getByTestId('intimacy-counter')).toHaveText(`${i} z 62`);
    const options = page.locator('[data-testid^="intimacy-option-"]');
    await options.nth((i * 7) % (await options.count())).click();
  }
}

test.describe('Blízkost a intimita', () => {
  test.describe.configure({ timeout: 120_000 });

  test('potvrzení věku, přerušení, výsledek, soukromí a smazání', async ({ page, runtimeMonitor }) => {
    await page.goto('/');
    await page.getByTestId('open-intimacy-btn').click();
    await expect(page.getByTestId('intimacy-intro')).toContainText('jen pro dospělé');
    await expect(page.getByTestId('intimacy-quiz')).toHaveCount(0);
    await page.getByTestId('intimacy-start').click();
    await answer(page, 1, 10);
    await page.getByTestId('intimacy-skip').click();
    await assertNoHorizontalOverflow(page, 'tier8:otazka');
    await page.reload();
    await page.getByTestId('open-intimacy-btn').click();
    await expect(page.getByTestId('intimacy-start')).toContainText('11 z 62');
    await page.getByTestId('intimacy-start').click();
    await expect(page.getByTestId('intimacy-counter')).toHaveText('12 z 62');
    await page.getByTestId('intimacy-back').click();
    await expect(page.getByTestId('intimacy-counter')).toHaveText('11 z 62');
    await page.getByTestId('intimacy-skip').click();
    await answer(page, 12, 54);
    await page.getByTestId('intimacy-skip-stage').click();

    await expect(page.getByTestId('intimacy-persona')).toBeVisible();
    await expect(page.getByTestId('intimacy-topic-touha')).toBeVisible();
    await expect(page.getByTestId('intimacy-topic-pritazlivost')).toHaveCount(0);
    await expect(page.getByTestId('intimacy-talk').getByRole('listitem')).toHaveCount(4);
    await assertNoHorizontalOverflow(page, 'tier8:vysledek');

    // Mimo vlastní klíč nesmí z odpovědí nic zůstat.
    const others = await page.evaluate(
      (key) => Object.keys(window.localStorage).filter((name) => name !== key && name !== 'mapa-mysli:v1:theme'),
      KEY,
    );
    expect(others).toEqual([]);

    await page.getByTestId('intimacy-close').click();
    await expect(page.getByTestId('history-item')).toHaveCount(0);
    await expect(page.getByTestId('landing-intimacy')).not.toContainText(/výsledek/i);
    await page.getByTestId('open-intimacy-btn').click();
    await page.getByTestId('intimacy-start').click();
    await page.getByTestId('intimacy-delete').click();
    await page.getByTestId('intimacy-delete-confirm').click();
    await expect(page.getByTestId('intimacy-start')).toHaveText('Je mi 18 a víc, začít');
    expect(await page.evaluate((key) => window.localStorage.getItem(key), KEY)).toBeNull();
    runtimeMonitor.assertClean('tier8:full');
  });

  test('jde ovládat klávesnicí a skoro prázdný test personu nehádá', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-intimacy-btn').click();
    await page.getByTestId('intimacy-start').click();
    await page.keyboard.press('4');
    await expect(page.getByTestId('intimacy-counter')).toHaveText('2 z 62');
    await page.keyboard.press('Backspace');
    await expect(page.getByTestId('intimacy-option-4')).toHaveAttribute('aria-pressed', 'true');
    for (let i = 1; i <= 62; i += 1) {
      await expect(page.getByTestId('intimacy-counter')).toHaveText(`${i} z 62`);
      await page.getByTestId('intimacy-skip').click();
    }
    await expect(page.getByTestId('intimacy-result')).toContainText('odpovědí málo');
    await expect(page.getByTestId('intimacy-persona')).toHaveCount(0);
  });

  test('zodpovězené téma se ukáže, i když je všechno ostatní přeskočené', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('open-intimacy-btn').click();
    await page.getByTestId('intimacy-start').click();
    for (let i = 1; i <= 62; i += 1) {
      await expect(page.getByTestId('intimacy-counter')).toHaveText(`${i} z 62`);
      const question = (await page.locator('#intimacy-question').textContent()) ?? '';
      const isVoice = /co se mi líbí|něco nesedí|něco nepříjemné|O svých přáních/.test(question);
      await page.getByTestId(isVoice ? 'intimacy-option-4' : 'intimacy-skip').click();
    }
    await expect(page.getByTestId('intimacy-level-voice')).toBeVisible();
    await expect(page.getByTestId('intimacy-persona')).toHaveCount(0);
  });
});
