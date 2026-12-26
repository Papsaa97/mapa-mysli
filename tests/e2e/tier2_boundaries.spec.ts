import {
  AXIS_CONTRACTS,
  AXIS_IDS,
  answerCurrentQuestion,
  assertCleanTtsText,
  assertNoHorizontalOverflow,
  assertReportStructuralInvariants,
  buildSyntheticSavedRecord,
  completeQuiz,
  expect,
  getCopiedClipboardText,
  importJsonAndOpenReport,
  installBlockedStorage,
  installClipboardMock,
  installEmptyTtsMock,
  installMissingTtsMock,
  seedCorruptStorageOnce,
  test,
  uploadJsonToImportInput,
  type AxisId,
  type BandLevel,
  type LikertValue,
} from './helpers';

const ALL_FIFTY_SCORES: Record<AxisId, number> = {
  honesty: 50,
  emotionality: 50,
  extraversion: 50,
  agreeableness: 50,
  conscientiousness: 50,
  openness: 50,
  cognitiveStyle: 50,
  riskAppetite: 50,
};

const ALL_BALANCED_BANDS: Record<AxisId, BandLevel> = {
  honesty: 'balanced',
  emotionality: 'balanced',
  extraversion: 'balanced',
  agreeableness: 'balanced',
  conscientiousness: 'balanced',
  openness: 'balanced',
  cognitiveStyle: 'balanced',
  riskAppetite: 'balanced',
};

test.describe('Tier 2 — Boundaries, Corner Cases & Resilient Fallbacks', () => {
  for (const uniformAnswer of [1, 3, 5] as const satisfies readonly LikertValue[]) {
    test(`F3/F5/F6: All-${uniformAnswer} Quick run satisfies acquiescence neutrality (50/50 Vyvážené on all 8 axes, 2–3 fallback contrasts, 3+3 insights)`, async ({
      page,
    }) => {
      await page.goto('/');
      await page.getByTestId('start-quick-btn').click();

      await completeQuiz(page, {
        mode: 'quick',
        answers: uniformAnswer,
        method: 'keyboard',
        reducedMotion: true,
      });

      const measured = await assertReportStructuralInvariants(page, {
        expectDemo: false,
        expectedScores: ALL_FIFTY_SCORES,
        expectedBands: ALL_BALANCED_BANDS,
      });

      for (const axisId of AXIS_IDS) {
        expect(measured[axisId].leftPercent).toBe(50);
        expect(measured[axisId].rightPercent).toBe(50);
      }

      await assertNoHorizontalOverflow(page, `tier2:all-${uniformAnswer}`);
    });
  }

  test('F3/F7/F8/F13: Synthetic extreme 0%/100% JSON import recomputes tampered profileVector via real engine, respects Axis 1 left polarity, and keeps <18% bars unclipped', async ({
    page,
  }) => {
    await installClipboardMock(page);

    await page.goto('/');

    const extremeTargets: Record<AxisId, 0 | 50 | 100> = {
      honesty: 100, // highScorePole='left' -> L=100, R=0 (high)
      emotionality: 0, // highScorePole='right' -> L=100, R=0 (low)
      extraversion: 100, // L=0, R=100 (high)
      agreeableness: 0, // L=100, R=0 (low)
      conscientiousness: 100, // L=0, R=100 (high)
      openness: 100, // L=0, R=100 (high)
      cognitiveStyle: 0, // L=100, R=0 (low)
      riskAppetite: 100, // L=0, R=100 (high)
    };

    // Tamper profileVector with plausible 0..100 values opposite to real answers;
    // real scoring engine MUST recompute from `answers` on import.
    const tamperedVector: Record<AxisId, number> = {
      honesty: 50,
      emotionality: 50,
      extraversion: 50,
      agreeableness: 50,
      conscientiousness: 50,
      openness: 50,
      cognitiveStyle: 50,
      riskAppetite: 50,
    };

    const syntheticJson = buildSyntheticSavedRecord({
      id: 'e2e-extreme-0-100',
      mode: 'quick',
      isDemo: false,
      label: 'Extrémní profil 0–100',
      axisTargets: extremeTargets,
      tamperedProfileVector: tamperedVector,
    });

    await importJsonAndOpenReport(page, syntheticJson, 'extreme-0-100.json', 'Extrémní profil 0–100');

    const measured = await assertReportStructuralInvariants(page, {
      expectDemo: false,
      expectedScores: extremeTargets,
    });

    // Explicitly verify Axis 1 polarity (honesty high = leftPercent 100, rightPercent 0)
    expect(measured.honesty.leftPercent).toBe(100);
    expect(measured.honesty.rightPercent).toBe(0);
    expect(measured.honesty.band).toBe('high');

    // Verify axes 2–8 highScorePole='right' polarity
    for (const axis of AXIS_CONTRACTS) {
      if (axis.id === 'honesty') continue;
      const target = extremeTargets[axis.id];
      expect(measured[axis.id].rightPercent).toBe(target);
      expect(measured[axis.id].leftPercent).toBe(100 - target);
    }

    await assertNoHorizontalOverflow(page, 'tier2:extreme-0-100');

    // Verify TTS text formatting stays clean on 0% / 100% boundary values
    await page.getByTestId('tts-copy-btn').click();
    await expect.poll(() => getCopiedClipboardText(page)).not.toBeNull();
    assertCleanTtsText((await getCopiedClipboardText(page))!);
  });

  test('F9/F12: Q1 Backspace/ArrowLeft/Back safe no-ops, discard-draft persistence across reload, and rapid double-click on Q32 creates exact 1 History entry', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByTestId('start-quick-btn').click();

    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+32/);
    const q1Text = (await page.getByTestId('quiz-question-text').innerText()).trim();

    // Q1 Back button is disabled or safe no-op
    const backBtn = page.getByTestId('quiz-back-btn');
    if (await backBtn.isEnabled()) {
      await backBtn.click();
    } else {
      await expect(backBtn).toBeDisabled();
    }

    // Backspace & ArrowLeft on Q1 remain safely on Q1
    await page.keyboard.press('Backspace');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+1\s+z\s+32/);
    await expect(page.getByTestId('quiz-question-text')).toHaveText(q1Text);

    // Answer Q1–Q2, exit, discard draft, reload -> banner stays cleared
    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });
    await answerCurrentQuestion(page, 2, 32, 2, { method: 'keyboard' });
    await page.getByTestId('quiz-exit-btn').click();
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();

    await page.getByTestId('discard-draft-btn').click();
    await expect(page.getByTestId('resume-draft-banner')).toHaveCount(0);

    await page.reload();
    await expect(page.getByTestId('resume-draft-banner')).toHaveCount(0);

    // Rapid double-click on final question Q32 must produce exact 1 History entry
    await page.getByTestId('start-quick-btn').click();
    await completeQuiz(page, {
      mode: 'quick',
      answers: 3,
      method: 'keyboard',
      reducedMotion: true,
      stopBeforeFinish: true,
    });

    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+32\s+z\s+32/);
    const opt3 = page.getByTestId('likert-option-3');
    await Promise.all([opt3.click(), opt3.click({ timeout: 500 }).catch(() => {})]);

    const reportView = page.getByTestId('report-view');
    const finishedAutomatically = await reportView
      .waitFor({ state: 'visible', timeout: 1500 })
      .then(() => true)
      .catch(() => false);

    if (!finishedAutomatically) {
      const nextBtn = page.getByTestId('quiz-next-btn');
      await expect(nextBtn).toBeEnabled();
      await Promise.all([nextBtn.click(), nextBtn.click({ timeout: 500 }).catch(() => {})]);
      await expect(reportView).toBeVisible();
    }

    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('history-panel')).toBeVisible();
    await expect(page.getByTestId('history-item')).toHaveCount(1);
  });

  test('F8: Invalid, malformed, and wrong-schema JSON imports display Czech error without console errors or corrupt history', async ({
    page,
  }) => {
    await page.goto('/');

    const invalidPayloads: Array<{ name: string; content: string }> = [
      { name: 'broken.json', content: '{not-valid-json' },
      { name: 'wrong-app.json', content: JSON.stringify({ app: 'other-app', schemaVersion: 1 }) },
      { name: 'empty-object.json', content: '{}' },
    ];

    for (const payload of invalidPayloads) {
      await uploadJsonToImportInput(page, payload.content, payload.name);
      const errorBox = page.getByTestId('import-json-error');
      await expect(errorBox).toBeVisible();
      const errorText = (await errorBox.innerText()).trim();
      expect(errorText.length).toBeGreaterThan(5);
      expect(errorText).toMatch(/[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/);
      await expect(page.getByTestId('history-item')).toHaveCount(0);
    }
  });

  test('F16: Empty speechSynthesis.getVoices() renders Czech fallback notice, keeps tts-copy-btn working, and emits 0 console errors', async ({
    page,
  }) => {
    await installEmptyTtsMock(page);
    await installClipboardMock(page);

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();

    await expect(page.getByTestId('audio-report-player')).toBeVisible();
    const fallbackNotice = page.getByTestId('tts-fallback-notice');
    await expect(fallbackNotice).toBeVisible();
    expect((await fallbackNotice.innerText()).trim()).toMatch(/[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/);

    // Clean TTS copy remains fully functional
    await page.getByTestId('tts-copy-btn').click();
    await expect(page.getByTestId('tts-copy-feedback')).toBeVisible();
    await expect.poll(() => getCopiedClipboardText(page)).not.toBeNull();
    assertCleanTtsText((await getCopiedClipboardText(page))!);
  });

  test('F16: Missing/undefined window.speechSynthesis renders Czech fallback notice, keeps tts-copy-btn working, and emits 0 console errors', async ({
    page,
  }) => {
    await installMissingTtsMock(page);
    await installClipboardMock(page);

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();

    await expect(page.getByTestId('audio-report-player')).toBeVisible();
    const fallbackNotice = page.getByTestId('tts-fallback-notice');
    await expect(fallbackNotice).toBeVisible();
    expect((await fallbackNotice.innerText()).trim()).toMatch(/[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/);

    await page.getByTestId('tts-copy-btn').click();
    await expect(page.getByTestId('tts-copy-feedback')).toBeVisible();
    await expect.poll(() => getCopiedClipboardText(page)).not.toBeNull();
    assertCleanTtsText((await getCopiedClipboardText(page))!);
  });

  test('F9: Corrupt localStorage JSON recovers gracefully without console errors and persists clean state on reload', async ({
    page,
  }) => {
    await seedCorruptStorageOnce(page);

    await page.goto('/');

    // App boots cleanly despite corrupt draft, history, and theme entries
    await expect(page.getByTestId('start-quick-btn')).toBeVisible();
    await expect(page.getByTestId('show-demo-btn')).toBeVisible();
    await expect(page.getByTestId('resume-draft-banner')).toHaveCount(0);

    // Interactive actions still work cleanly and persist recovered clean state across reload
    const initiallyDark = await page.locator('html').evaluate((el) => el.classList.contains('dark'));
    const targetDark = !initiallyDark;
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(targetDark);

    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    await page.reload();
    await expect(page.getByTestId('start-quick-btn')).toBeVisible();
    await expect
      .poll(async () => page.locator('html').evaluate((el) => el.classList.contains('dark')))
      .toBe(targetDark);
  });

  test('F9: Blocked localStorage (SecurityError on getter) boots and operates with 0 console errors', async ({
    page,
  }) => {
    await installBlockedStorage(page, 'getter-throws');

    await page.goto('/');
    await expect(page.getByTestId('start-quick-btn')).toBeVisible();
    await expect(page.getByTestId('show-demo-btn')).toBeVisible();

    // Theme toggle, Demo report, and starting Quiz all function gracefully in-memory
    await page.getByTestId('theme-toggle').click();
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    await page.getByTestId('brand-home-button').click();
    await page.getByTestId('start-quick-btn').click();
    await expect(page.getByTestId('quiz-view')).toBeVisible();
    await answerCurrentQuestion(page, 1, 32, 4, { method: 'keyboard' });
    await expect(page.getByTestId('quiz-counter')).toHaveText(/Otázka\s+2\s+z\s+32/);
  });
});
