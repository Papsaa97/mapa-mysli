import {
  AXIS_CONTRACTS,
  DEMO_CTA_LABEL,
  LIKERT_LABELS,
  STORAGE_KEYS,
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

test.describe('Tier 1 — Core User-Facing Features (Isolated Happy Paths)', () => {
  test('F1/F2/F11: Landing page renders Czech 8-axis overview, Quick/Deep modes, exact Demo CTA, and zero dark patterns', async ({
    page,
  }) => {
    await page.goto('/');

    await assertCzechAndNoDarkPatterns(page, 'tier1:landing');
    await assertNoHorizontalOverflow(page, 'tier1:landing');

    // Mode selectors & exact visible Demo CTA
    const quickBtn = page.getByTestId('start-quick-btn');
    const deepBtn = page.getByTestId('start-deep-btn');
    const demoBtn = page.getByTestId('show-demo-btn');

    await expect(quickBtn).toBeVisible();
    await expect(deepBtn).toBeVisible();
    await expect(demoBtn).toBeVisible();
    await expect(demoBtn).toContainText(DEMO_CTA_LABEL);

    // Quick (32q / ~4 min) and Deep (64q / ~10 min) copy visible on Landing
    const landingText = (await page.evaluate(() => document.body.innerText)).replace(/\u00A0/g, ' ');
    expect(landingText).toMatch(/Rychlý profil/i);
    expect(landingText).toMatch(/32/);
    expect(landingText).toMatch(/4\s*min/i);
    expect(landingText).toMatch(/Hloubkový profil/i);
    expect(landingText).toMatch(/64/);
    expect(landingText).toMatch(/10\s*min/i);

    // All 8 bipolar Czech axes and neutral poles represented on Landing overview
    for (const axis of AXIS_CONTRACTS) {
      expect(landingText, `Landing must mention axis "${axis.name}"`).toContain(axis.name);
      expect(landingText, `Landing must mention left pole "${axis.leftPole}"`).toContain(axis.leftPole);
      expect(landingText, `Landing must mention right pole "${axis.rightPole}"`).toContain(axis.rightPole);
    }
  });

  test('F9/F10: Light/Dark theme toggle updates html.dark, aria-pressed, and persists across reload', async ({
    page,
  }) => {
    await page.goto('/');

    const themeToggle = page.getByTestId('theme-toggle');
    await expect(themeToggle).toBeVisible();

    const initiallyDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    const targetDark = !initiallyDark;

    await themeToggle.click();

    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(targetDark);
    await expect(themeToggle).toHaveAttribute('aria-pressed', targetDark ? 'true' : 'false');

    const storedTheme = await page.evaluate((key) => window.localStorage.getItem(key), STORAGE_KEYS.theme);
    expect(storedTheme).toBe(targetDark ? 'dark' : 'light');

    // Persistence across full reload
    await page.reload();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(targetDark);
    await expect(page.getByTestId('theme-toggle')).toHaveAttribute(
      'aria-pressed',
      targetDark ? 'true' : 'false',
    );

    // Toggle back and verify persistence again
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(initiallyDark);
    await page.reload();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(initiallyDark);
  });

  test('F3/F4/F5/F6/F13/F14/F15: Demo profile runs real engine with interactive SVG radar, 8 bipolar bars, 8x3=24 open bands, contrasts, strengths & challenges', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();

    const measured = await assertReportStructuralInvariants(page, {
      expectDemo: true,
      checkAllThreeBandsRepresented: true,
    });

    // Requirement-level Demo invariants (without hardcoding specific per-axis Demo values):
    // 1. Non-uniform varied scores across the 8 axes
    const distinctScores = new Set(Object.values(measured).map((axis) => axis.score));
    expect(
      distinctScores.size,
      'Demo profile should produce varied non-uniform scores across the 8 axes',
    ).toBeGreaterThanOrEqual(3);

    // 2. Axis 1 (honesty) has highScorePole='left' -> score === leftPercent and aligns with active band
    expect(measured.honesty.score).toBe(measured.honesty.leftPercent);
    if (measured.honesty.band === 'high') {
      expect(
        measured.honesty.leftPercent,
        'Axis 1 (honesty) highScorePole is left, so high honesty must have leftPercent > rightPercent',
      ).toBeGreaterThan(measured.honesty.rightPercent);
    } else if (measured.honesty.band === 'low') {
      expect(
        measured.honesty.leftPercent,
        'Axis 1 (honesty) highScorePole is left, so low honesty must have leftPercent < rightPercent',
      ).toBeLessThan(measured.honesty.rightPercent);
    }

    // Archetype Hero has substantial Czech subtitle + real-life summary
    const heroText = (await page.getByTestId('archetype-hero').innerText()).trim();
    expect(heroText.length).toBeGreaterThan(80);

    // Interactive 8-axis SVG radar: clicking/focusing vertices updates radar-readout
    const readout = page.getByTestId('radar-readout');
    for (const axisId of ['honesty', 'openness', 'cognitiveStyle'] as const) {
      const axisContract = AXIS_CONTRACTS.find((a) => a.id === axisId)!;
      const vertex = page.getByTestId(`radar-vertex-${axisId}`);
      await vertex.click();
      await expect(readout).toBeVisible();
      const readoutText = await readout.innerText();
      expect(readoutText).toMatch(new RegExp(`${axisContract.name}|${axisContract.shortName}`, 'i'));
      expect(readoutText).toMatch(/\d+[\s\u00A0]?%/);
    }

    // Confirm exact total band counts (8 axes x 3 bands = 24 visible, exact 8 active, 16 inactive)
    await expect(page.locator('[data-testid^="axis-band-"][data-active="true"]')).toHaveCount(8);
    await expect(page.locator('[data-testid^="axis-band-"][data-active="false"]')).toHaveCount(16);

    await assertCzechAndNoDarkPatterns(page, 'tier1:demo-report');
    await assertNoHorizontalOverflow(page, 'tier1:demo-report');

    // Contracted new-test-btn is visible on Report and navigates away to Landing or Quiz
    const newTestBtn = page.getByTestId('new-test-btn');
    await expect(newTestBtn).toBeVisible();
    await newTestBtn.click();
    await expect(page.getByTestId('report-view')).toHaveCount(0);
    await expect(
      page.getByTestId('start-quick-btn').or(page.getByTestId('quiz-view')),
    ).toBeVisible();
  });

  test('F2/F4/F9/F12: Quick mode (32q) end-to-end with keyboard 1–5, Backspace & ArrowLeft navigation, ETA, personal report & History save', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();

    await expect(page.getByTestId('quiz-view')).toBeVisible();
    await expect(page.getByTestId('quiz-progress-bar')).toBeVisible();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+32/);

    const etaText = (await page.getByTestId('quiz-eta').innerText()).trim();
    expect(etaText.length).toBeGreaterThan(2);

    // Verify all 5 exact Czech Likert labels
    for (const val of [1, 2, 3, 4, 5] as const) {
      await expect(page.getByTestId(`likert-option-${val}`)).toContainText(LIKERT_LABELS[val]);
    }

    const q1Text = (await page.getByTestId('quiz-question-text').innerText()).trim();
    expect(q1Text.length).toBeGreaterThan(10);

    // Answer Q1 with keyboard '4' -> advance to Q2
    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });
    const q2Text = (await page.getByTestId('quiz-question-text').innerText()).trim();
    expect(q2Text).not.toBe(q1Text);

    // Backspace returns to Q1 and preserves Q1 answer (allowing forward return via ArrowRight/Next)
    await page.keyboard.press('Backspace');
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q1Text);

    // Confirm prior answer is preserved (either ArrowRight advances or quiz-next-btn is enabled)
    const counter = page.getByTestId('quiz-counter');
    await page.keyboard.press('ArrowRight');
    const backOnQ2 = await expect(counter)
      .toHaveText(/\b2\s+z\s+32\b/, { timeout: 1000 })
      .then(() => true)
      .catch(() => false);
    if (!backOnQ2) {
      const nextBtn = page.getByTestId('quiz-next-btn');
      await expect(nextBtn).toBeEnabled();
      await nextBtn.click();
    }
    await expect(counter).toHaveText(/Otázka\s+2\s+z\s+32/);

    // Answer Q2 with keyboard '2' -> advance to Q3
    await answerCurrentQuestion(page, 2, 32, 2, { method: 'keyboard' });

    // ArrowLeft returns to Q2, then update Q2 answer to '5' -> advance to Q3
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+2\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q2Text);

    await answerCurrentQuestion(page, 2, 32, 5, { method: 'keyboard' });

    // Complete Q3..Q32 with non-aliased varied answers across all 3 bands
    await completeQuiz(page, {
      mode: 'quick',
      answers: variedQuizAnswer,
      method: 'keyboard',
      reducedMotion: true,
      startAtStep: 3,
    });

    // Personal report rendered (NO demo-badge)
    await assertReportStructuralInvariants(page, { expectDemo: false });
    await assertCzechAndNoDarkPatterns(page, 'tier1:personal-report');

    // Saved to History on Landing
    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await expect(page.getByTestId('history-item')).toHaveCount(1);
  });

  test('F2/F12: Deep mode (64q) starts cleanly at Otázka 1 z 64 with ~10 min Czech estimate and 5 Likert options', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-deep-btn').click();

    await expect(page.getByTestId('quiz-view')).toBeVisible();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+64/);
    await expect(page.getByTestId('quiz-eta')).toBeVisible();
    await expect(page.getByTestId('quiz-eta')).toContainText(/min/i);

    for (const val of [1, 2, 3, 4, 5] as const) {
      await expect(page.getByTestId(`likert-option-${val}`)).toContainText(LIKERT_LABELS[val]);
    }

    await answerCurrentQuestion(page, 1, 64, 4, { method: 'click' });
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+2\s+z\s+64/);
  });

  test('F9/F12: Exit mid-quiz persists draft across reload and resumes exact question with preserved answers', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();

    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });
    await answerCurrentQuestion(page, 2, 32, 2, { method: 'keyboard' });
    await answerCurrentQuestion(page, 3, 32, 5, { method: 'keyboard' });

    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+4\s+z\s+32/);
    const q4Text = (await page.getByTestId('quiz-question-text').innerText()).trim();

    await page.getByTestId('quiz-exit-btn').click();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();

    // Reload browser and confirm draft banner survives
    await page.reload();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();

    await page.getByTestId('resume-draft-btn').click();
    await expect(page.getByTestId('quiz-view')).toBeVisible();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+4\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q4Text);

    // Navigate back to Q3 to confirm previous progress is intact
    await page.getByTestId('quiz-back-btn').click();
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+3\s+z\s+32/);
  });

  test('F7/F16: Audio Report (TTS) selects cs-CZ voice over en-US distractor, supports Play/Pause/Resume/Speed/Highlight/Stop, and copies clean TTS text', async ({
    page,
  }) => {
    await installSpeechSynthesisMock(page);
    await installClipboardMock(page);

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();

    await expect(page.getByTestId('audio-report-player')).toBeVisible();
    await expect(page.getByTestId('tts-fallback-notice')).toHaveCount(0);

    // Play -> highlights paragraph 0 and picks cs-CZ voice over en-US default distractor
    await page.getByTestId('tts-play-btn').click();
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute('data-speaking', 'true');

    const initialHistory = await getTtsMockHistory(page);
    expect(initialHistory.length).toBeGreaterThanOrEqual(1);
    const firstUtterance = initialHistory[0]!;
    expect(
      firstUtterance.voiceLang?.toLowerCase().startsWith('cs') ||
        firstUtterance.lang.toLowerCase().startsWith('cs'),
      `Expected Czech cs-CZ voice selection, got voiceLang=${firstUtterance.voiceLang}, lang=${firstUtterance.lang}`,
    ).toBe(true);
    expect(firstUtterance.voiceLang).not.toBe('en-US');

    // Pause -> paused === true; Android neumí pauzu, tam se řeč zruší a pak
    // začne znovu od rozečteného odstavce
    const isAndroid = await page.evaluate(() => /android/i.test(navigator.userAgent));
    await page.getByTestId('tts-pause-btn').click();
    await expect
      .poll(() => getTtsMockState(page))
      .toMatchObject(isAndroid ? { speaking: false } : { paused: true });
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute('data-speaking', 'true');

    // Resume -> paused === false
    const playBtn = page.getByTestId('tts-play-btn');
    if (
      (await playBtn.isVisible().catch(() => false)) &&
      (await playBtn.isEnabled().catch(() => false))
    ) {
      await playBtn.click();
    } else {
      await page.getByTestId('tts-pause-btn').click();
    }
    await expect.poll(() => getTtsMockState(page)).toMatchObject({ paused: false, speaking: true });

    // Advancing paragraph 0 shifts data-speaking highlight to paragraph 1
    await finishCurrentTtsUtterance(page);
    await expect(page.getByTestId('tts-paragraph-1')).toHaveAttribute('data-speaking', 'true');
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute('data-speaking', 'false');

    // Verify all 4 speed buttons exist and apply speed 1.25 (either immediately or on next paragraph)
    for (const speedId of ['tts-speed-0.9', 'tts-speed-1', 'tts-speed-1.5', 'tts-speed-1.25'] as const) {
      const btn = page.getByTestId(speedId);
      await expect(btn).toBeVisible();
      await btn.click();
    }

    let latestHistory = await getTtsMockHistory(page);
    if (latestHistory[latestHistory.length - 1]?.rate !== 1.25) {
      await finishCurrentTtsUtterance(page);
      await expect
        .poll(async () => {
          const hist = await getTtsMockHistory(page);
          return hist[hist.length - 1]?.rate ?? null;
        })
        .toBe(1.25);
      latestHistory = await getTtsMockHistory(page);
    }
    expect(latestHistory[latestHistory.length - 1]?.rate).toBe(1.25);

    // Stop cancels cleanly and removes active highlight
    await page.getByTestId('tts-stop-btn').click();
    await expect.poll(() => getTtsMockState(page)).toMatchObject({
      speaking: false,
      paused: false,
    });
    const stateAfterStop = await getTtsMockState(page);
    expect(stateAfterStop.canceledCount).toBeGreaterThanOrEqual(1);
    await expect(page.locator('[data-testid^="tts-paragraph-"][data-speaking="true"]')).toHaveCount(0);

    // Copy clean spoken text for TTS (verify exact contracted Czech label)
    const copyBtn = page.getByTestId('tts-copy-btn');
    await expect(copyBtn).toContainText('Zkopírovat text');
    await copyBtn.click();
    await expect(page.getByTestId('tts-copy-feedback')).toBeVisible();
    await expect.poll(() => getCopiedClipboardText(page)).not.toBeNull();

    const copiedText = await getCopiedClipboardText(page);
    expect(copiedText).not.toBeNull();
    assertCleanTtsText(copiedText!);
  });

  test('F8/F17: Print/PDF spy, Markdown .md & JSON .json downloads, JSON import & Compare View', async ({
    page,
  }) => {
    await installPrintSpy(page);

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    const archetypeName = (await page.getByTestId('archetype-name').innerText()).trim();

    // 1. Print / PDF invokes window.print() once
    await page.getByTestId('export-print-btn').click();
    await expect.poll(() => getPrintCallCount(page)).toBe(1);

    // 2. Markdown (.md) export contains Czech archetype & all 8 axis names
    const mdDownload = await waitForDownloadText(page, async () => {
      await page.getByTestId('export-md-btn').click();
    });
    expect(mdDownload.suggestedFilename.toLowerCase()).toMatch(/\.md$/);
    expect(mdDownload.byteLength).toBeGreaterThan(500);
    expect(mdDownload.content).toContain(archetypeName);
    for (const axis of AXIS_CONTRACTS) {
      expect(mdDownload.content, `Markdown export should contain axis "${axis.name}"`).toContain(
        axis.name,
      );
    }

    // 3. JSON (.json) export satisfies SavedReportRecord contract
    const jsonDownload = await waitForDownloadText(page, async () => {
      await page.getByTestId('export-json-btn').click();
    });
    expect(jsonDownload.suggestedFilename.toLowerCase()).toMatch(/\.json$/);

    const parsedExport = JSON.parse(jsonDownload.content) as Record<string, unknown>;
    expect(parsedExport.schemaVersion).toBe(1);
    expect(parsedExport.app).toBe('mapa-mysli');
    expect(typeof parsedExport.archetypeName).toBe('string');
    expect(typeof parsedExport.answers).toBe('object');
    expect(typeof parsedExport.profileVector).toBe('object');

    // 4. Import two distinct backups derived from exported JSON & launch Compare View
    const backupA = mutateExportedJsonForCompare(jsonDownload.content, {
      id: 'e2e-tier1-run-a',
      completedAtIso: '2026-12-20T10:00:00.000Z',
      label: 'Profil A',
      invertAnswers: false,
      isDemo: false,
    });
    const backupB = mutateExportedJsonForCompare(jsonDownload.content, {
      id: 'e2e-tier1-run-b',
      completedAtIso: '2026-11-20T10:00:00.000Z',
      label: 'Profil B',
      invertAnswers: true,
      isDemo: false,
    });

    await importJsonToHistory(page, backupA, 'profil-a.json');
    await importJsonToHistory(page, backupB, 'profil-b.json');

    await selectTwoHistoryItemsAndCompare(page);

    await expect(page.getByTestId('compare-radar-chart')).toBeVisible();
    await expect(page.getByTestId('compare-radar-chart').locator('svg').first()).toBeVisible();

    for (const axis of AXIS_CONTRACTS) {
      const deltaRow = page.getByTestId(`compare-delta-row-${axis.id}`);
      await expect(deltaRow).toBeVisible();
      await expect(deltaRow).toContainText(axis.name);
      await expect(deltaRow).toContainText(/[\s\u00A0]?%/);
    }

    await assertNoHorizontalOverflow(page, 'tier1:compare-view');

    await page.getByTestId('compare-back-btn').click();
    await expect(page.getByTestId('compare-view')).toHaveCount(0);
  });
});
