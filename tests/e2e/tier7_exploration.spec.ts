import type { Page } from '@playwright/test';
import {
  assertNoHorizontalOverflow,
  buildSyntheticSavedRecord,
  expect,
  importJsonToHistory,
  test,
} from './helpers';

const QUIZ_PATTERN = [4, 2, 4, 3, 5, 2, 2, 4];

async function answerQuiz(page: Page, total: number) {
  for (let i = 0; i < total; i += 1) {
    await expect(page.getByTestId('quiz-counter')).toContainText(`Otázka ${i + 1} z ${total}`);
    await page.getByTestId(`likert-option-${QUIZ_PATTERN[i % 8]}`).click();
  }
}

async function answerExploration(page: Page, from: number, to: number) {
  for (let i = from; i <= to; i += 1) {
    await expect(page.getByTestId('exploration-counter')).toHaveText(new RegExp(`^${i} z `));
    const options = page.locator('[data-testid^="exploration-option-"]');
    await options.nth((i * 7) % (await options.count())).click();
  }
}

test.describe('Velký průzkum', () => {
  test.describe.configure({ timeout: 180_000 });

  test('první část, přerušení, návrat po obnovení stránky a změřený portrét', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-full-btn').click();
    await answerQuiz(page, 64);
    await expect(page.getByTestId('exploration-gate')).toBeVisible();
    await page.getByTestId('exploration-continue').click();

    await answerExploration(page, 1, 25);
    await assertNoHorizontalOverflow(page, 'tier7:obrazky');
    await page.getByTestId('exploration-exit').click();
    await page.reload();
    await expect(page.getByTestId('exploration-resume')).toContainText('25 z 94');
    await page.getByTestId('exploration-resume-btn').click();

    await expect(page.getByTestId('exploration-counter')).toHaveText('26 z 94');
    await page.getByTestId('exploration-back').click();
    await expect(page.getByTestId('exploration-counter')).toHaveText('25 z 94');
    await page.getByTestId('exploration-next').click();
    await answerExploration(page, 26, 94);
    await page.getByTestId('exploration-next').click();

    const portrait = page.getByTestId('portrait-section');
    await expect(portrait).toBeVisible();
    await expect(page.getByTestId('portrait-stress')).toBeVisible();
    await expect(page.getByTestId('portrait-bonds')).toBeVisible();
    await expect(page.getByTestId('portrait-pictures')).toContainText('krát z');
    await expect(portrait.getByTestId('portrait-basis').first()).toContainText('Změřeno');
    await expect(page.getByTestId('exploration-offer')).toHaveCount(0);
    await assertNoHorizontalOverflow(page, 'tier7:report');

    // Uloží se jako jeden výsledek, ne dva, a po znovuotevření zůstane změřený.
    await page.reload();
    await expect(page.getByTestId('history-item')).toHaveCount(1);
    await expect(page.getByTestId('history-item')).toContainText('Velký průzkum');
    await page.getByRole('button', { name: /^Otevřít výsledek/ }).click();
    await expect(page.getByTestId('portrait-stress')).toBeVisible();
    runtimeMonitor.assertClean('tier7:full');
  });

  test('pojmenovaný výsledek si po druhé části nechá jméno a vzor má popis', async ({ page }) => {
    await page.goto('/');
    const record = buildSyntheticSavedRecord({
      id: 'pojmenovany',
      mode: 'quick',
      completedAtIso: '2026-12-20T12:00:00.000Z',
      label: 'Před dovolenou',
      axisTargets: {
        honesty: 100, emotionality: 0, extraversion: 100, agreeableness: 50,
        conscientiousness: 100, openness: 100, cognitiveStyle: 0, riskAppetite: 100,
      },
    });
    await importJsonToHistory(page, record, 'pojmenovany.json');
    await page.getByRole('button', { name: /^Otevřít výsledek/ }).click();
    await page.getByTestId('exploration-start').click();
    await answerExploration(page, 1, 20);
    await expect(page.getByTestId('exploration-sample')).toHaveAttribute(
      'aria-label',
      'Vzor: Velký čtverec z malých čtverců',
    );
    await answerExploration(page, 21, 94);
    await page.getByTestId('exploration-next').click();
    await expect(page.getByTestId('portrait-stress')).toBeVisible();
    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('history-item')).toHaveCount(1);
    await expect(page.getByTestId('history-item')).toContainText('Před dovolenou');
  });

  test('hotový kratší test nabídne druhou část a jde ovládat klávesnicí', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();
    await answerQuiz(page, 32);
    await expect(page.getByTestId('report-view')).toBeVisible();
    await expect(page.getByTestId('portrait-basis').first()).toContainText('Odhad');
    await page.getByTestId('exploration-start').click();
    await expect(page.getByTestId('exploration-counter')).toHaveText('1 z 94');
    await page.keyboard.press('4');
    await expect(page.getByTestId('exploration-counter')).toHaveText('2 z 94');
    await page.keyboard.press('Backspace');
    await expect(page.getByTestId('exploration-counter')).toHaveText('1 z 94');
    await expect(page.getByTestId('exploration-option-4')).toHaveAttribute('aria-pressed', 'true');
  });
});
