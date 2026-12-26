import {
  AXIS_CONTRACTS,
  BAND_LEVELS,
  answerCurrentQuestion,
  assertNoHorizontalOverflow,
  completeQuiz,
  expect,
  importJsonToHistory,
  mutateExportedJsonForCompare,
  selectTwoHistoryItemsAndCompare,
  test,
  variedQuizAnswer,
  waitForDownloadText,
} from './helpers';

test.describe('Tier 3 — Cross-Feature Pairwise Combinations', () => {
  test('F10 + F14 + F17: Dark Mode + Demo Report + @media print forces clean light paper, hides .no-print chrome, and keeps all 8x3=24 bands & insights visible', async ({
    page,
  }) => {
    await page.goto('/');

    // Ensure Dark Mode is active
    const isDarkInitially = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    if (!isDarkInitially) {
      await page.getByTestId('theme-toggle').click();
    }
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);

    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    // Emulate print media while Dark Mode class is active
    await page.emulateMedia({ media: 'print' });

    const printBg = await page.evaluate(() => {
      const bodyBg = window.getComputedStyle(document.body).backgroundColor;
      const htmlBg = window.getComputedStyle(document.documentElement).backgroundColor;
      return { bodyBg, htmlBg };
    });
    expect(
      printBg.bodyBg === 'rgb(255, 255, 255)' || printBg.htmlBg === 'rgb(255, 255, 255)',
      `Expected forced white print background in dark mode, got body=${printBg.bodyBg}, html=${printBg.htmlBg}`,
    ).toBe(true);

    // Interactive .no-print controls must be hidden in print media
    for (const hiddenId of [
      'export-print-btn',
      'export-md-btn',
      'export-json-btn',
      'new-test-btn',
      'audio-report-player',
      'theme-toggle',
    ] as const) {
      await expect(
        page.getByTestId(hiddenId),
        `Control "${hiddenId}" must be hidden in @media print`,
      ).not.toBeVisible();
    }

    // All report content — Archetype Hero, all 8 deep-dives, all 24 bands, contrasts, strengths, challenges — stays visible
    await expect(page.getByTestId('archetype-hero')).toBeVisible();
    await expect(page.getByTestId('contrasts-section')).toBeVisible();
    await expect(page.getByTestId('strengths-section')).toBeVisible();
    await expect(page.getByTestId('challenges-section')).toBeVisible();

    for (const axis of AXIS_CONTRACTS) {
      await expect(page.getByTestId(`axis-deep-dive-${axis.id}`)).toBeVisible();
      for (const band of BAND_LEVELS) {
        await expect(page.getByTestId(`axis-band-${axis.id}-${band}`)).toBeVisible();
      }
    }

    // Reset back to screen media and verify screen UI returns cleanly
    await page.emulateMedia({ media: 'screen' });
    await expect(page.getByTestId('export-print-btn')).toBeVisible();
    await expect(page.getByTestId('new-test-btn')).toBeVisible();
    await expect(page.getByTestId('audio-report-player')).toBeVisible();
  });

  test('F9 + F11 + F12: In-progress quiz draft survives opening Demo report and returning to Landing', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();

    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });
    await answerCurrentQuestion(page, 2, 32, 2, { method: 'keyboard' });
    await answerCurrentQuestion(page, 3, 32, 5, { method: 'keyboard' });
    await answerCurrentQuestion(page, 4, 32, 1, { method: 'keyboard' });

    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+5\s+z\s+32/);
    const q5Text = (await page.getByTestId('quiz-question-text').innerText()).trim();

    // Exit quiz to Landing
    await page.getByTestId('quiz-exit-btn').click();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();

    // Open Demo report — MUST NOT overwrite or erase active quiz draft
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();
    await expect(page.getByTestId('demo-badge')).toBeVisible();

    // Return to Landing -> draft banner still intact
    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();

    // Resume draft -> exact Q5 with prior Q4 intact
    await page.getByTestId('resume-draft-btn').click();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+5\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q5Text);
  });

  test('F8 + F9 + F10 + F17: Complete Quick test + import mutated baseline JSON -> Compare View in Light & Dark modes + History reload persistence', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();

    await completeQuiz(page, {
      mode: 'quick',
      answers: variedQuizAnswer,
      method: 'keyboard',
      reducedMotion: true,
    });
    await expect(page.getByTestId('report-view')).toBeVisible();

    // Export current completed report JSON and build an inverted historical baseline
    const exportedJson = await waitForDownloadText(page, async () => {
      await page.getByTestId('export-json-btn').click();
    });
    const mutatedBaseline = mutateExportedJsonForCompare(exportedJson.content, {
      id: 'e2e-tier3-baseline',
      completedAtIso: '2026-10-01T09:00:00.000Z',
      label: 'Dřívější záloha',
      invertAnswers: true,
      isDemo: false,
    });

    await importJsonToHistory(page, mutatedBaseline, 'drivejsi-zaloha.json');
    await expect(page.getByTestId('history-item')).toHaveCount(2);

    // Reload and verify both History entries persist
    await page.reload();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await expect(page.getByTestId('history-item')).toHaveCount(2);

    // Launch Compare View in Light Mode
    const isDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    if (isDark) {
      await page.getByTestId('theme-toggle').click();
    }

    await selectTwoHistoryItemsAndCompare(page);
    await expect(page.getByTestId('compare-radar-chart')).toBeVisible();
    for (const axis of AXIS_CONTRACTS) {
      await expect(page.getByTestId(`compare-delta-row-${axis.id}`)).toBeVisible();
    }
    await assertNoHorizontalOverflow(page, 'tier3:compare-light');

    // Toggle Dark Mode inside Compare View and verify layout & visibility remain clean
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);
    await expect(page.getByTestId('compare-radar-chart')).toBeVisible();
    for (const axis of AXIS_CONTRACTS) {
      await expect(page.getByTestId(`compare-delta-row-${axis.id}`)).toBeVisible();
    }
    await assertNoHorizontalOverflow(page, 'tier3:compare-dark');

    await page.getByTestId('compare-back-btn').click();
    await expect(page.getByTestId('compare-view')).toHaveCount(0);
  });

  test('F9 + F10 + F12: Mid-quiz theme toggle + page.reload() preserves both Dark Mode and active quiz draft progress', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();

    await answerCurrentQuestion(page, 1, 32, 5, { method: 'keyboard' });
    await answerCurrentQuestion(page, 2, 32, 3, { method: 'keyboard' });
    await answerCurrentQuestion(page, 3, 32, 2, { method: 'keyboard' });

    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+4\s+z\s+32/);
    const q4Text = (await page.getByTestId('quiz-question-text').innerText()).trim();

    // Switch to Dark Mode mid-quiz
    const isDarkInitially = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    if (!isDarkInitially) {
      await page.getByTestId('theme-toggle').click();
    }
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);

    // Reload mid-quiz -> Dark Mode persists AND draft progress is preserved
    await page.reload();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);

    await expect(
      page.getByTestId('quiz-view').or(page.getByTestId('resume-draft-banner')),
    ).toBeVisible();

    const onQuiz = await page.getByTestId('quiz-view').isVisible().catch(() => false);
    if (!onQuiz) {
      await expect(page.getByTestId('resume-draft-banner')).toBeVisible();
      await page.getByTestId('resume-draft-btn').click();
    }

    await expect(page.getByTestId('quiz-view')).toBeVisible();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+4\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q4Text);
  });
});
