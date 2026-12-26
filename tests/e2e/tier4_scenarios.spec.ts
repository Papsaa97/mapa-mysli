import {
  AXIS_CONTRACTS,
  answerCurrentQuestion,
  assertCleanTtsText,
  assertCzechAndNoDarkPatterns,
  assertNoHorizontalOverflow,
  assertReportStructuralInvariants,
  completeQuiz,
  expect,
  finishCurrentTtsUtterance,
  getCopiedClipboardText,
  getPrintCallCount,
  getTtsMockHistory,
  getTtsMockState,
  importJsonToHistory,
  installClipboardMock,
  installPrintSpy,
  installSpeechSynthesisMock,
  mutateExportedJsonForCompare,
  selectTwoHistoryItemsAndCompare,
  test,
  variedQuizAnswer,
  waitForDownloadText,
} from './helpers';

test.describe('Tier 4 — Real-World User Journeys & Browser DoD (1440x900 & 390x844)', () => {
  test('Scenario 1 (ORIGINAL_REQUEST §7.3): Complete end-to-end journey — Landing -> Quiz (keyboard, Backspace/ArrowLeft, exit & resume across reload, finish) -> Demo -> Dark Mode -> TTS & Copy -> MD/JSON Export -> Import & Compare', async ({
    page,
    runtimeMonitor,
  }) => {
    await installSpeechSynthesisMock(page);
    await installClipboardMock(page);
    await installPrintSpy(page);

    // 1. Landing
    await page.goto('/');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s1:landing');
    await assertNoHorizontalOverflow(page, 'tier4-s1:landing');

    // 2. Start Quick quiz, test keyboard 1–5, Backspace & ArrowLeft back-navigation
    await page.getByTestId('start-quick-btn').click();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+32/);

    await answerCurrentQuestion(page, 1, 32, 5, { method: 'keyboard' });
    await page.keyboard.press('Backspace');
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+32/);
    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });

    await answerCurrentQuestion(page, 2, 32, 2, { method: 'keyboard' });
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+2\s+z\s+32/);
    await answerCurrentQuestion(page, 2, 32, 3, { method: 'keyboard' });

    await answerCurrentQuestion(page, 3, 32, 5, { method: 'keyboard' });
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+4\s+z\s+32/);
    const q4Text = (await page.getByTestId('quiz-question-text').innerText()).trim();

    // 3. Exit mid-quiz, reload browser, resume draft, complete remaining items
    await page.getByTestId('quiz-exit-btn').click();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();
    await page.getByTestId('resume-draft-btn').click();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+4\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q4Text);

    await completeQuiz(page, {
      mode: 'quick',
      answers: variedQuizAnswer,
      method: 'keyboard',
      reducedMotion: true,
      startAtStep: 4,
    });

    await assertReportStructuralInvariants(page, { expectDemo: false });
    await assertNoHorizontalOverflow(page, 'tier4-s1:personal-report');

    // 4. Return to Landing & open Demo result
    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('history-item')).toHaveCount(1);

    await page.getByTestId('show-demo-btn').click();
    await assertReportStructuralInvariants(page, {
      expectDemo: true,
      checkAllThreeBandsRepresented: true,
    });

    // 5. Toggle Dark Mode & verify
    const wasDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    if (!wasDark) {
      await page.getByTestId('theme-toggle').click();
    }
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);
    await assertNoHorizontalOverflow(page, 'tier4-s1:demo-dark');

    // 6. Audio Report (TTS): Play (cs-CZ), speed 1.25, paragraph highlight progression, Stop, Copy clean TTS text
    await page.getByTestId('tts-play-btn').click();
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute('data-speaking', 'true');

    const ttsHistory = await getTtsMockHistory(page);
    expect(ttsHistory.length).toBeGreaterThanOrEqual(1);
    expect(ttsHistory[0]?.voiceLang).not.toBe('en-US');

    await finishCurrentTtsUtterance(page);
    await expect(page.getByTestId('tts-paragraph-1')).toHaveAttribute('data-speaking', 'true');

    await page.getByTestId('tts-speed-1.25').click();
    const afterSpeedHistory = await getTtsMockHistory(page);
    if (afterSpeedHistory[afterSpeedHistory.length - 1]?.rate !== 1.25) {
      await finishCurrentTtsUtterance(page);
      await expect
        .poll(async () => {
          const hist = await getTtsMockHistory(page);
          return hist[hist.length - 1]?.rate ?? null;
        })
        .toBe(1.25);
    }

    await page.getByTestId('tts-stop-btn').click();
    await expect.poll(() => getTtsMockState(page)).toMatchObject({ speaking: false, paused: false });

    await page.getByTestId('tts-copy-btn').click();
    await expect(page.getByTestId('tts-copy-feedback')).toBeVisible();
    await expect.poll(() => getCopiedClipboardText(page)).not.toBeNull();
    assertCleanTtsText((await getCopiedClipboardText(page))!);

    // 7. Print, Markdown .md & JSON .json export
    await page.getByTestId('export-print-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    const mdExport = await waitForDownloadText(page, async () => {
      await page.getByTestId('export-md-btn').click();
    });
    expect(mdExport.suggestedFilename.toLowerCase()).toMatch(/\.md$/);
    expect(mdExport.content.length).toBeGreaterThan(500);

    const jsonExport = await waitForDownloadText(page, async () => {
      await page.getByTestId('export-json-btn').click();
    });
    expect(jsonExport.suggestedFilename.toLowerCase()).toMatch(/\.json$/);

    // 8. Import mutated backup into History & Compare two results
    const mutatedBackup = mutateExportedJsonForCompare(jsonExport.content, {
      id: 'e2e-tier4-backup',
      completedAtIso: '2026-09-15T08:00:00.000Z',
      label: 'Archivní profil',
      invertAnswers: true,
      isDemo: false,
    });
    await importJsonToHistory(page, mutatedBackup, 'archivni-profil.json');
    await expect(page.getByTestId('history-item')).toHaveCount(2);

    await selectTwoHistoryItemsAndCompare(page);
    await expect(page.getByTestId('compare-radar-chart')).toBeVisible();
    for (const axis of AXIS_CONTRACTS) {
      await expect(page.getByTestId(`compare-delta-row-${axis.id}`)).toBeVisible();
    }
    await assertNoHorizontalOverflow(page, 'tier4-s1:compare');

    await page.getByTestId('compare-back-btn').click();
    await expect(page.getByTestId('compare-view')).toHaveCount(0);

    runtimeMonitor.assertClean('tier4-s1:end-to-end');
  });

  test('Scenario 2: Exhaustive zero overflow-x & Czech/no-dark-patterns audit across EVERY view state (Light & Dark)', async ({
    page,
    runtimeMonitor,
  }) => {
    await installSpeechSynthesisMock(page);

    // 1. Clean Landing (Light)
    await page.goto('/');
    const startedDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    if (startedDark) {
      await page.getByTestId('theme-toggle').click();
    }
    await assertNoHorizontalOverflow(page, 'tier4-s2:landing-clean-light');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:landing-clean-light');

    // 2. Demo Report (Light) + capture valid JSON for History/Compare setup
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();
    await assertNoHorizontalOverflow(page, 'tier4-s2:report-light');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:report-light');

    const demoJson = await waitForDownloadText(page, async () => {
      await page.getByTestId('export-json-btn').click();
    });

    // 3. Demo Report (Dark)
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);
    await assertNoHorizontalOverflow(page, 'tier4-s2:report-dark');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:report-dark');

    // Return to Light mode & import 2 profiles into History
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(false);

    const record1 = mutateExportedJsonForCompare(demoJson.content, {
      id: 'e2e-audit-1',
      completedAtIso: '2026-12-18T10:00:00.000Z',
      label: 'Profil prosinec',
      invertAnswers: false,
      isDemo: false,
    });
    const record2 = mutateExportedJsonForCompare(demoJson.content, {
      id: 'e2e-audit-2',
      completedAtIso: '2026-10-18T10:00:00.000Z',
      label: 'Profil říjen',
      invertAnswers: true,
      isDemo: false,
    });

    await importJsonToHistory(page, record1, 'profil-prosinec.json');
    await importJsonToHistory(page, record2, 'profil-rijen.json');

    // 4. Quiz View (mid-progress)
    await page.getByTestId('start-quick-btn').click();
    await expect(page.getByTestId('quiz-view')).toBeVisible();
    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });
    await answerCurrentQuestion(page, 2, 32, 2, { method: 'keyboard' });
    await assertNoHorizontalOverflow(page, 'tier4-s2:quiz');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:quiz');

    // 5. Landing with BOTH Resume Draft Banner AND Populated History Panel
    await page.getByTestId('quiz-exit-btn').click();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await expect(page.getByTestId('history-item')).toHaveCount(2);
    await assertNoHorizontalOverflow(page, 'tier4-s2:landing-resume-and-history');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:landing-resume-and-history');

    // 6. Compare View (Light)
    await selectTwoHistoryItemsAndCompare(page);
    await assertNoHorizontalOverflow(page, 'tier4-s2:compare-light');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:compare-light');

    // 7. Compare View (Dark)
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(true);
    await assertNoHorizontalOverflow(page, 'tier4-s2:compare-dark');
    await assertCzechAndNoDarkPatterns(page, 'tier4-s2:compare-dark');

    runtimeMonitor.assertClean('tier4-s2:full-audit');
  });
});
