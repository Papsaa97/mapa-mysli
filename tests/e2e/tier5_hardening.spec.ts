import {
  AXIS_CONTRACTS,
  AXIS_IDS,
  STORAGE_KEYS,
  assertCleanTtsText,
  assertCzechAndNoDarkPatterns,
  assertNoHorizontalOverflow,
  assertReportStructuralInvariants,
  buildSyntheticSavedRecord,
  completeQuiz,
  expect,
  getCopiedClipboardText,
  getTtsMockHistory,
  getTtsMockState,
  importJsonAndOpenReport,
  importJsonToHistory,
  installBlockedStorage,
  installClipboardMock,
  installSpeechSynthesisMock,
  test,
  uploadJsonToImportInput,
  variedQuizAnswer,
  type AxisId,
} from './helpers';

interface HeadingAuditResult {
  h1Count: number;
  levels: number[];
  skipped: string[];
}

async function auditHeadingHierarchy(
  page: import('@playwright/test').Page,
): Promise<HeadingAuditResult> {
  return page.evaluate(() => {
    const headings = Array.from(
      document.querySelectorAll('h1, h2, h3, h4, h5, h6'),
    ).filter((el) => {
      const style = window.getComputedStyle(el);
      return style.display !== 'none' && style.visibility !== 'hidden';
    });

    const levels = headings.map((el) => Number(el.tagName.slice(1)));
    const h1Count = levels.filter((lvl) => lvl === 1).length;
    const skipped: string[] = [];
    for (let i = 1; i < levels.length; i += 1) {
      const prev = levels[i - 1] ?? 1;
      const curr = levels[i] ?? 1;
      if (curr > prev + 1) {
        skipped.push(`h${prev}->h${curr}`);
      }
    }
    return { h1Count, levels, skipped };
  });
}

async function assertStrictCzechTypographyAndAttrs(
  page: import('@playwright/test').Page,
  contextLabel: string,
): Promise<void> {
  await assertCzechAndNoDarkPatterns(page, contextLabel);

  const sweep = await page.evaluate(() => {
    const text = document.body?.innerText ?? '';
    const asciiPercentMatches = text.match(/\d %/g) ?? [];
    const straightQuoteMatches = text.match(/"[^"\n]+"/g) ?? [];

    const englishAttrPattern =
      /(?<![\p{L}])(?:Start\s+Quiz|Next\s+Question|Previous\s+Question|Show\s+Results?|Dark\s+Mode|Light\s+Mode|Copy\s+Text|Play\s+Audio|Pause\s+Audio|Stop\s+Audio|Submit|Cancel|Settings|Overview|Download|Upload|Compare|History|Results|Summary|Loading|Warning|Success|Continue|Discard|Resume|Finish)(?![\p{L}])/iu;

    const attrOffenders: string[] = [];
    const elements = Array.from(
      document.querySelectorAll('[aria-label], [title], [placeholder]'),
    );
    for (const el of elements) {
      for (const attr of ['aria-label', 'title', 'placeholder'] as const) {
        const val = el.getAttribute(attr);
        if (!val) continue;
        if (englishAttrPattern.test(val)) {
          attrOffenders.push(`${attr}="${val}"`);
        }
        if (/\d %/.test(val)) {
          attrOffenders.push(`ascii-percent-in-${attr}="${val}"`);
        }
      }
    }

    return {
      asciiPercentMatches,
      straightQuoteMatches,
      attrOffenders,
    };
  });

  expect(
    sweep.asciiPercentMatches,
    `Found breaking ASCII space before "%" in [${contextLabel}] — expected NBSP (\\u00A0%)`,
  ).toEqual([]);
  expect(
    sweep.straightQuoteMatches,
    `Found straight ASCII double quotes in visible text of [${contextLabel}] — expected Czech „…“`,
  ).toEqual([]);
  expect(
    sweep.attrOffenders,
    `Found English or ASCII-% UI label in ARIA/title/placeholder attributes of [${contextLabel}]`,
  ).toEqual([]);
}

test.describe('Tier 5 — White-Box Adversarial Hardening (1440x900 & 390x844)', () => {
  test('T5.1: Rapid keyboard spam during quiz auto-advance, modifier/input guards & mid-timer exit/cancel-finish', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/');

    await page.getByTestId('start-quick-btn').click();
    const counter = page.getByTestId('quiz-counter');
    await expect(counter).toHaveText(/Otázka\s+1\s+z\s+32/);

    // 1. Modifier shortcuts must be ignored
    await page.keyboard.press('Control+1');
    await page.keyboard.press('Alt+2');
    await page.keyboard.press('Meta+3');
    await expect(counter).toHaveText(/Otázka\s+1\s+z\s+32/);
    await expect(
      page.locator('[data-testid^="likert-option-"][aria-pressed="true"]'),
    ).toHaveCount(0);

    // 2. Focused <input> must suppress quiz keyboard shortcuts
    const inputDefaultPrevented = await page.evaluate(() => {
      const input = document.createElement('input');
      input.type = 'text';
      input.setAttribute('aria-label', 'Dočasné vstupní pole');
      document.body.appendChild(input);
      try {
        input.focus();
        const event = new KeyboardEvent('keydown', {
          key: '1',
          bubbles: true,
          cancelable: true,
        });
        input.dispatchEvent(event);
        return event.defaultPrevented;
      } finally {
        input.remove();
      }
    });
    expect(inputDefaultPrevented).toBe(false);
    await expect(counter).toHaveText(/Otázka\s+1\s+z\s+32/);
    await expect(
      page.locator('[data-testid^="likert-option-"][aria-pressed="true"]'),
    ).toHaveCount(0);

    // 3. Rapid keyboard burst (1->2->3->4->5) within 160ms auto-advance advances strictly once with last key (5)
    await page.evaluate(() => {
      for (const key of ['1', '2', '3', '4', '5']) {
        window.dispatchEvent(
          new KeyboardEvent('keydown', {
            key,
            bubbles: true,
            cancelable: true,
          }),
        );
      }
    });
    await expect(counter).toHaveText(/Otázka\s+2\s+z\s+32/);
    await page.keyboard.press('Backspace');
    await expect(counter).toHaveText(/Otázka\s+1\s+z\s+32/);
    await expect(page.getByTestId('likert-option-5')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // 4. Mid-timer exit: press '4' on Q1 and exit immediately before auto-advance fires
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '4',
          bubbles: true,
          cancelable: true,
        }),
      );
      const exitBtn = document.querySelector<HTMLButtonElement>(
        '[data-testid="quiz-exit-btn"]',
      );
      exitBtn?.click();
    });
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();
    await page.getByTestId('resume-draft-btn').click();
    await expect(counter).toHaveText(/Otázka\s+1\s+z\s+32/);
    await expect(page.getByTestId('likert-option-4')).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // 5. Advance to Q32, restore normal motion, press '4' and immediately Backspace to cancel auto-finish
    await completeQuiz(page, {
      mode: 'quick',
      answers: variedQuizAnswer,
      method: 'keyboard',
      reducedMotion: true,
      startAtStep: 1,
      stopBeforeFinish: true,
    });
    await expect(counter).toHaveText(/Otázka\s+32\s+z\s+32/);

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: '4',
          bubbles: true,
          cancelable: true,
        }),
      );
      window.dispatchEvent(
        new KeyboardEvent('keydown', {
          key: 'Backspace',
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await expect(counter).toHaveText(/Otázka\s+31\s+z\s+32/);
    await expect(page.getByTestId('report-view')).toHaveCount(0);

    // Navigate back to Q32 via ArrowRight to confirm quiz stayed active with answer 4 saved and did not auto-submit
    await page.keyboard.press('ArrowRight');
    await expect(counter).toHaveText(/Otázka\s+32\s+z\s+32/);
    await expect(page.getByTestId('likert-option-4')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByTestId('report-view')).toHaveCount(0);

    runtimeMonitor.assertClean('T5.1');
  });

  test('T5.2a: Mid-playback TTS rapid controls, navigation cancel & utterance.onerror (synthesis-failed & external interrupted — D1 guard)', async ({
    page,
    runtimeMonitor,
  }) => {
    await installSpeechSynthesisMock(page);
    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    const playBtn = page.getByTestId('tts-play-btn');
    const pauseBtn = page.getByTestId('tts-pause-btn');

    await playBtn.click();
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute(
      'data-speaking',
      'true',
    );

    // Rapid speed switches + pause/resume
    await page.getByTestId('tts-speed-0.9').click();
    await page.getByTestId('tts-speed-1.5').click();
    await page.getByTestId('tts-speed-1.25').click();
    await pauseBtn.click();
    await pauseBtn.click();

    await expect
      .poll(async () => {
        const state = await getTtsMockState(page);
        return {
          speaking: state.speaking,
          paused: state.paused,
          rate: state.currentRate,
        };
      })
      .toEqual({ speaking: true, paused: false, rate: 1.25 });

    const history = await getTtsMockHistory(page);
    expect(history.at(-1)?.rate).toBe(1.25);

    // Navigating via brand-home-button while speaking cancels speech
    const cancelsBeforeHome = (await getTtsMockState(page)).canceledCount;
    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('show-demo-btn')).toBeVisible();
    await expect
      .poll(async () => {
        const state = await getTtsMockState(page);
        return {
          speaking: state.speaking,
          canceledIncreased: state.canceledCount > cancelsBeforeHome,
        };
      })
      .toEqual({ speaking: false, canceledIncreased: true });

    // Navigating via new-test-btn while speaking also cancels speech
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();
    await playBtn.click();
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute(
      'data-speaking',
      'true',
    );
    const cancelsBeforeNewTest = (await getTtsMockState(page)).canceledCount;
    await page.getByTestId('new-test-btn').click();
    await expect(page.getByTestId('show-demo-btn')).toBeVisible();
    await expect
      .poll(async () => {
        const state = await getTtsMockState(page);
        return {
          speaking: state.speaking,
          canceledIncreased: state.canceledCount > cancelsBeforeNewTest,
        };
      })
      .toEqual({ speaking: false, canceledIncreased: true });

    // Trigger synthesis-failed error -> resets to idle
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();
    await playBtn.click();
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute(
      'data-speaking',
      'true',
    );
    const synthErrFired = await page.evaluate(
      () => window.__ttsMock?.triggerError('synthesis-failed') ?? false,
    );
    expect(synthErrFired).toBe(true);
    await expect(page.locator('[data-speaking="true"]')).toHaveCount(0);
    await expect(playBtn).toBeEnabled();

    // D1 regression guard: external 'interrupted' on active utterance must also reset cleanly
    await playBtn.click();
    await expect(page.getByTestId('tts-paragraph-0')).toHaveAttribute(
      'data-speaking',
      'true',
    );
    const interruptedFired = await page.evaluate(
      () => window.__ttsMock?.triggerError('interrupted') ?? false,
    );
    expect(interruptedFired).toBe(true);
    await expect(page.locator('[data-speaking="true"]')).toHaveCount(0);
    await expect(playBtn).toBeEnabled();

    runtimeMonitor.assertClean('T5.2a');
  });

  test('T5.2b: Missing SpeechSynthesisUtterance constructor while speechSynthesis exists falls back gracefully', async ({
    page,
    runtimeMonitor,
  }) => {
    await installClipboardMock(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: undefined,
        configurable: true,
        writable: true,
      });
    });

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    await expect(page.getByTestId('tts-fallback-notice')).toBeVisible();
    await expect(page.getByTestId('tts-play-btn')).toBeDisabled();

    await page.getByTestId('tts-copy-btn').click();
    await expect(page.getByTestId('tts-copy-feedback')).toHaveAttribute(
      'role',
      'status',
    );
    const copied = await getCopiedClipboardText(page);
    expect(copied).not.toBeNull();
    assertCleanTtsText(copied ?? '');

    runtimeMonitor.assertClean('T5.2b');
  });

  test('T5.3a: Clipboard rejection + execCommand("copy") synchronous throw leaks zero <textarea> nodes (D2 guard)', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async () => {
            throw new Error('Clipboard permission denied');
          },
        },
      });
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        writable: true,
        value: () => {
          throw new Error('execCommand blocked');
        },
      });
    });

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    await expect(page.locator('textarea')).toHaveCount(0);

    const copyBtn = page.getByTestId('tts-copy-btn');
    await copyBtn.click();
    await expect(page.getByTestId('tts-copy-feedback')).toBeVisible();
    await expect(page.getByTestId('tts-copy-feedback')).toHaveAttribute(
      'role',
      'alert',
    );
    await expect(page.locator('textarea')).toHaveCount(0);

    // Click a second time to prove repeated throws still leak 0 textareas
    await copyBtn.click();
    await expect(page.getByTestId('tts-copy-feedback')).toHaveAttribute(
      'role',
      'alert',
    );
    await expect(page.locator('textarea')).toHaveCount(0);

    runtimeMonitor.assertClean('T5.3a');
  });

  test('T5.3b: Deterministic overlapping clipboard click race ignores stale rejection and skips execCommand fallback (D3 + D11 guard, zero waitForTimeout)', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.addInitScript(() => {
      interface DeferredEntry {
        resolve: () => void;
        reject: (err: Error) => void;
      }
      const entries: DeferredEntry[] = [];
      let execCommandCopyCalls = 0;

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: () =>
            new Promise<void>((resolve, reject) => {
              entries.push({ resolve, reject });
            }),
        },
      });
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        writable: true,
        value: (commandId: string) => {
          if (commandId === 'copy') {
            execCommandCopyCalls += 1;
          }
          return false;
        },
      });

      const win = window as unknown as {
        __clipboardDeferred?: {
          count: () => number;
          execCommandCopyCalls: () => number;
          resolve: (idx: number) => void;
          reject: (idx: number) => void;
        };
      };
      win.__clipboardDeferred = {
        count: () => entries.length,
        execCommandCopyCalls: () => execCommandCopyCalls,
        resolve: (idx: number) => {
          entries[idx]?.resolve();
        },
        reject: (idx: number) => {
          entries[idx]?.reject(new Error('stale clipboard failure'));
        },
      };
    });

    await page.goto('/');
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    const copyBtn = page.getByTestId('tts-copy-btn');
    await copyBtn.click();
    await copyBtn.click();

    await expect
      .poll(async () =>
        page.evaluate(() => {
          const win = window as unknown as {
            __clipboardDeferred?: { count: () => number };
          };
          return win.__clipboardDeferred?.count() ?? 0;
        }),
      )
      .toBe(2);

    // Newer click #2 succeeds first
    await page.evaluate(() => {
      const win = window as unknown as {
        __clipboardDeferred?: { resolve: (idx: number) => void };
      };
      win.__clipboardDeferred?.resolve(1);
    });
    const feedback = page.getByTestId('tts-copy-feedback');
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveAttribute('role', 'status');

    // Older click #1 rejects late -> must NOT clobber success status AND must invoke execCommand('copy') 0 times (D11)
    await page.evaluate(async () => {
      const win = window as unknown as {
        __clipboardDeferred?: { reject: (idx: number) => void };
      };
      win.__clipboardDeferred?.reject(0);
      await Promise.resolve();
      await Promise.resolve();
    });
    await expect(feedback).toHaveAttribute('role', 'status');

    const execCopyCalls = await page.evaluate(() => {
      const win = window as unknown as {
        __clipboardDeferred?: { execCommandCopyCalls: () => number };
      };
      return win.__clipboardDeferred?.execCommandCopyCalls() ?? -1;
    });
    expect(execCopyCalls).toBe(0);
    await expect(page.locator('textarea')).toHaveCount(0);

    runtimeMonitor.assertClean('T5.3b');
  });

  test('T5.4a: QuotaExceededError on localStorage.setItem keeps theme, quiz, import & delete functional in memory', async ({
    page,
    runtimeMonitor,
  }) => {
    await installBlockedStorage(page, 'quota-exceeded');
    await page.goto('/');

    // Theme toggle works in memory
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () =>
        page.locator('html').evaluate((el) => el.classList.contains('dark')),
      )
      .toBe(true);

    // Complete full Quick 32q quiz in memory
    await page.getByTestId('start-quick-btn').click();
    await completeQuiz(page, {
      mode: 'quick',
      answers: variedQuizAnswer,
      method: 'keyboard',
      reducedMotion: true,
    });
    await expect(page.getByTestId('report-view')).toBeVisible();

    // Return Home -> 1 item in memory
    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('history-item')).toHaveCount(1);

    // Import synthetic record -> 2 items in memory
    const importedJson = buildSyntheticSavedRecord({
      id: 'quota-import-1',
      mode: 'quick',
      completedAtIso: '2026-11-10T10:00:00.000Z',
      label: 'Import při plném úložišti',
      axisTargets: {
        honesty: 100,
        emotionality: 0,
        extraversion: 50,
        agreeableness: 100,
        conscientiousness: 100,
        openness: 50,
        cognitiveStyle: 0,
        riskAppetite: 0,
      },
    });
    await importJsonToHistory(page, importedJson, 'quota-import.json');
    await expect(page.getByTestId('history-item')).toHaveCount(2);

    // Delete 1 item -> 1 remains cleanly
    await page
      .getByTestId('history-item')
      .first()
      .getByRole('button', { name: /Smazat/i })
      .click();
    await expect(page.getByTestId('history-item')).toHaveCount(1);

    runtimeMonitor.assertClean('T5.4a');
  });

  test('T5.4b: Out-of-bounds, unknown-mode & __proto__-polluted localStorage payloads are sanitized safely', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.goto('/', { waitUntil: 'networkidle' });

    // 1. currentIndex: 999 clamps to Q32
    await page.evaluate((draftKey: string) => {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({
          schemaVersion: 1,
          mode: 'quick',
          currentIndex: 999,
          answers: { q01: 4 },
          updatedAtIso: '2026-12-20T10:00:00.000Z',
        }),
      );
    }, STORAGE_KEYS.draft);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();
    await page.getByTestId('resume-draft-btn').click();
    await expect(page.getByTestId('quiz-counter')).toHaveText(
      /Otázka\s+32\s+z\s+32/,
    );
    await page.getByTestId('brand-home-button').click();

    // 2. currentIndex: -5 clamps to Q1
    await page.evaluate((draftKey: string) => {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({
          schemaVersion: 1,
          mode: 'quick',
          currentIndex: -5,
          answers: { q01: 4 },
          updatedAtIso: '2026-12-20T10:00:00.000Z',
        }),
      );
    }, STORAGE_KEYS.draft);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('resume-draft-banner')).toBeVisible();
    await page.getByTestId('resume-draft-btn').click();
    await expect(page.getByTestId('quiz-counter')).toHaveText(
      /Otázka\s+1\s+z\s+32/,
    );
    await page.getByTestId('brand-home-button').click();

    // 3. Unknown mode 'turbo' rejected
    await page.evaluate((draftKey: string) => {
      window.localStorage.setItem(
        draftKey,
        JSON.stringify({
          schemaVersion: 1,
          mode: 'turbo',
          currentIndex: 0,
          answers: { q01: 4 },
          updatedAtIso: '2026-12-20T10:00:00.000Z',
        }),
      );
    }, STORAGE_KEYS.draft);
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('resume-draft-banner')).toHaveCount(0);

    // 4. __proto__-polluted draft & history strings rejected with zero prototype pollution
    await page.evaluate(
      ({ draftKey, historyKey }: { draftKey: string; historyKey: string }) => {
        window.localStorage.setItem(
          draftKey,
          '{"schemaVersion":1,"mode":"quick","currentIndex":0,"answers":{"__proto__":{"polluted":true}},"updatedAtIso":"2026-12-20T10:00:00.000Z"}',
        );
        window.localStorage.setItem(
          historyKey,
          '[{"__proto__":{"polluted":true},"id":"evil","schemaVersion":1,"app":"mapa-mysli","mode":"quick","isDemo":false,"completedAtIso":"2026-12-20T10:00:00.000Z","answers":{"__proto__":{"polluted":true}}}]',
        );
      },
      { draftKey: STORAGE_KEYS.draft, historyKey: STORAGE_KEYS.history },
    );
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('resume-draft-banner')).toHaveCount(0);
    await expect(page.getByTestId('history-item')).toHaveCount(0);

    const polluted = await page.evaluate(
      () =>
        (({}) as Record<string, unknown>).polluted !== undefined ||
        (Object.prototype as Record<string, unknown>).polluted !== undefined,
    );
    expect(polluted).toBe(false);

    runtimeMonitor.assertClean('T5.4b');
  });

  test('T5.5: Extreme psychometric profiles in real DOM (all-0%, all-100%, alternating 0%/100%)', async ({
    page,
    runtimeMonitor,
  }) => {
    await installClipboardMock(page);
    await page.goto('/');

    const makeTargets = (
      fn: (idx: number) => 0 | 50 | 100,
    ): Record<AxisId, 0 | 50 | 100> => {
      const out = {} as Record<AxisId, 0 | 50 | 100>;
      AXIS_IDS.forEach((id, idx) => {
        out[id] = fn(idx);
      });
      return out;
    };

    const scenarios: Array<{
      id: string;
      label: string;
      targets: Record<AxisId, 0 | 50 | 100>;
    }> = [
      {
        id: 'extreme-all-0',
        label: 'Extrém 0',
        targets: makeTargets(() => 0),
      },
      {
        id: 'extreme-all-100',
        label: 'Extrém 100',
        targets: makeTargets(() => 100),
      },
      {
        id: 'extreme-alt-0-100',
        label: 'Střídavý extrém',
        targets: makeTargets((idx) => (idx % 2 === 0 ? 0 : 100)),
      },
    ];

    for (const scenario of scenarios) {
      const json = buildSyntheticSavedRecord({
        id: scenario.id,
        mode: 'quick',
        completedAtIso: '2026-12-20T12:00:00.000Z',
        label: scenario.label,
        axisTargets: scenario.targets,
      });

      await importJsonAndOpenReport(
        page,
        json,
        `${scenario.id}.json`,
        scenario.label,
      );

      await assertReportStructuralInvariants(page, {
        expectDemo: false,
        expectedScores: scenario.targets,
      });

      // SVG integrity: zero NaN and zero clipped <text>/<tspan> labels
      const svgAudit = await page.evaluate(() => {
        const svg = document.querySelector<SVGSVGElement>(
          '[data-testid="radar-chart"] svg',
        );
        if (!svg) {
          return { missing: true, hasNaN: true, clippedLabels: [] as string[] };
        }
        const hasNaN = /\bNaN\b/.test(svg.outerHTML);
        const svgRect = svg.getBoundingClientRect();
        const tolerance = 1.5;
        const clippedLabels: string[] = [];
        for (const el of Array.from(svg.querySelectorAll('text, tspan'))) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          if (
            rect.left < svgRect.left - tolerance ||
            rect.right > svgRect.right + tolerance ||
            rect.top < svgRect.top - tolerance ||
            rect.bottom > svgRect.bottom + tolerance
          ) {
            clippedLabels.push((el.textContent ?? '').trim());
          }
        }
        return { missing: false, hasNaN, clippedLabels };
      });
      expect(svgAudit.missing).toBe(false);
      expect(svgAudit.hasNaN).toBe(false);
      expect(svgAudit.clippedLabels).toEqual([]);

      await assertNoHorizontalOverflow(page, `T5.5:${scenario.id}`);

      // Clean TTS copy on extreme 0%/100% outputs
      await page.getByTestId('tts-copy-btn').click();
      await expect(page.getByTestId('tts-copy-feedback')).toHaveAttribute(
        'role',
        'status',
      );
      const copied = await getCopiedClipboardText(page);
      expect(copied).not.toBeNull();
      assertCleanTtsText(copied ?? '');

      await page.getByTestId('brand-home-button').click();
      await expect(page.getByTestId('history-panel')).toBeVisible();
    }

    runtimeMonitor.assertClean('T5.5');
  });

  test('T5.6: History & Compare edge cases (duplicate import, sliding checkboxes, delete selected, Deep vs Quick, clear all) + Print-from-Dark on CompareView', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.goto('/');

    const deepJson = buildSyntheticSavedRecord({
      id: 'cmp-deep-1',
      mode: 'deep',
      completedAtIso: '2026-12-22T12:00:00.000Z',
      label: 'Hloubkové měření',
      axisTargets: {
        honesty: 100,
        emotionality: 0,
        extraversion: 100,
        agreeableness: 50,
        conscientiousness: 100,
        openness: 100,
        cognitiveStyle: 0,
        riskAppetite: 100,
      },
    });
    const quickJson = buildSyntheticSavedRecord({
      id: 'cmp-quick-2',
      mode: 'quick',
      completedAtIso: '2026-12-15T12:00:00.000Z',
      label: 'Rychlé měření',
      axisTargets: {
        honesty: 0,
        emotionality: 100,
        extraversion: 0,
        agreeableness: 100,
        conscientiousness: 0,
        openness: 0,
        cognitiveStyle: 100,
        riskAppetite: 0,
      },
    });
    const thirdQuickJson = buildSyntheticSavedRecord({
      id: 'cmp-quick-3',
      mode: 'quick',
      completedAtIso: '2026-12-01T12:00:00.000Z',
      label: 'Starší rychlé',
      axisTargets: {
        honesty: 50,
        emotionality: 50,
        extraversion: 50,
        agreeableness: 50,
        conscientiousness: 50,
        openness: 50,
        cognitiveStyle: 50,
        riskAppetite: 50,
      },
    });

    await importJsonToHistory(page, deepJson, 'deep.json');
    await importJsonToHistory(page, quickJson, 'quick.json');
    await importJsonToHistory(page, thirdQuickJson, 'third.json');

    // Duplicate re-import deduplicates cleanly (count stays 3)
    await uploadJsonToImportInput(page, deepJson, 'deep-dup.json');
    await expect(page.getByTestId('history-item')).toHaveCount(3);

    // Sliding 2-item checkbox window: check 0 -> 1 -> 2 => [false, true, true]
    const items = page.getByTestId('history-item');
    const cb0 = items.nth(0).locator('input[type="checkbox"]');
    const cb1 = items.nth(1).locator('input[type="checkbox"]');
    const cb2 = items.nth(2).locator('input[type="checkbox"]');

    await cb0.check();
    await cb1.check();
    await cb2.check();
    await expect(cb0).not.toBeChecked();
    await expect(cb1).toBeChecked();
    await expect(cb2).toBeChecked();

    // Delete currently selected item #2 -> 2 items remain, compare button disabled
    await items
      .nth(2)
      .getByRole('button', { name: /Smazat/i })
      .click();
    await expect(items).toHaveCount(2);
    const compareBtn = page.getByTestId('compare-results-btn');
    await expect(compareBtn).toBeDisabled();

    // Select remaining item 0 (deep) alongside item 1 (quick) -> launch CompareView
    await items.nth(0).locator('input[type="checkbox"]').check();
    await expect(compareBtn).toBeEnabled();
    await compareBtn.click();

    const compareView = page.getByTestId('compare-view');
    await expect(compareView).toBeVisible();
    await expect(compareView).toContainText('Hloubkový profil');
    await expect(compareView).toContainText('Rychlý profil');
    await expect(page.getByTestId('compare-radar-chart')).toBeVisible();
    for (const axis of AXIS_CONTRACTS) {
      await expect(
        page.getByTestId(`compare-delta-row-${axis.id}`),
      ).toBeVisible();
    }
    await assertNoHorizontalOverflow(page, 'T5.6:compare-screen');

    // Activate Dark Mode and verify Print-from-Dark on CompareView
    await page.getByTestId('theme-toggle').click();
    await expect
      .poll(async () =>
        page.locator('html').evaluate((el) => el.classList.contains('dark')),
      )
      .toBe(true);

    await page.emulateMedia({ media: 'print' });
    const printAudit = await page.evaluate(() => {
      const bodyStyle = window.getComputedStyle(document.body);
      const visibleButtons = Array.from(document.querySelectorAll('button'))
        .filter((btn) => btn.getBoundingClientRect().width > 0)
        .map((btn) => (btn.textContent ?? '').trim());
      return {
        bg: bodyStyle.backgroundColor,
        color: bodyStyle.color,
        visibleButtons,
      };
    });
    expect(printAudit.bg).toBe('rgb(255, 255, 255)');
    expect(printAudit.color).toBe('rgb(17, 24, 39)');
    expect(printAudit.visibleButtons).toEqual([]);
    await expect(page.getByTestId('compare-radar-chart')).toBeVisible();
    for (const axis of AXIS_CONTRACTS) {
      await expect(
        page.getByTestId(`compare-delta-row-${axis.id}`),
      ).toBeVisible();
    }
    await page.emulateMedia({ media: 'screen' });

    // Open full report from CompareView, return Home, and clear all history
    await compareView
      .getByRole('button', { name: /Otevřít celý report/i })
      .first()
      .click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    await page.getByTestId('brand-home-button').click();
    await expect(page.getByTestId('history-item')).toHaveCount(2);
    await page.getByRole('button', { name: /Smazat celou historii/i }).click();
    await expect(page.getByTestId('history-item')).toHaveCount(0);

    runtimeMonitor.assertClean('T5.6');
  });

  test('T5.7: Accessibility (single <h1> across all 4 views [D7], visible SVG radar focus ring [D6], ARIA, instant scroll reset [D9]) & strict Czech NBSP/anti-English sweep [D8]', async ({
    page,
    runtimeMonitor,
  }) => {
    await page.goto('/');

    // 1. Landing: single <h1>, heading hierarchy, strict Czech NBSP & attrs
    const landingHeadings = await auditHeadingHierarchy(page);
    expect(landingHeadings.h1Count).toBe(1);
    expect(landingHeadings.skipped).toEqual([]);
    await assertStrictCzechTypographyAndAttrs(page, 'T5.7:landing');

    // Invalid JSON error state also passes strict Czech sweep
    await uploadJsonToImportInput(page, '{broken-json', 'rozbity.json');
    await expect(page.getByTestId('import-json-error')).toBeVisible();
    await assertStrictCzechTypographyAndAttrs(page, 'T5.7:invalid-json-error');

    // 2. D9 regression guard: scroll Landing down, start quiz -> immediate scrollY === 0
    const scrolledY = await page.evaluate(() => {
      const target = Math.min(
        900,
        Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
      );
      window.scrollTo({ top: target, behavior: 'instant' });
      return window.scrollY;
    });
    expect(scrolledY).toBeGreaterThan(200);

    await page.getByTestId('start-quick-btn').click();
    await expect(page.getByTestId('quiz-view')).toBeVisible();
    const scrollAfterQuizNav = await page.evaluate(() => window.scrollY);
    expect(scrollAfterQuizNav).toBe(0);

    // 3. QuizView: single <h1> (D7 guard), ARIA progressbar, strict Czech sweep
    const quizHeadings = await auditHeadingHierarchy(page);
    expect(quizHeadings.h1Count).toBe(1);
    expect(quizHeadings.skipped).toEqual([]);

    const progressbar = page.getByTestId('quiz-progress-bar');
    await expect(progressbar).toHaveAttribute('role', 'progressbar');
    await expect(progressbar).toHaveAttribute('aria-valuemin', '0');
    await expect(progressbar).toHaveAttribute('aria-valuemax', '100');
    await expect(progressbar).toHaveAttribute('aria-valuenow', /^\d+$/);
    await expect(progressbar).toHaveAttribute('aria-valuetext', /.+/);
    await assertStrictCzechTypographyAndAttrs(page, 'T5.7:quiz');

    // 4. ReportView: single <h1>, D6 visible SVG focus ring, keyboard traversal, anchor nav, D8 NBSP sweep
    await page.getByTestId('brand-home-button').click();
    await page.getByTestId('show-demo-btn').click();
    await expect(page.getByTestId('report-view')).toBeVisible();

    const reportHeadings = await auditHeadingHierarchy(page);
    expect(reportHeadings.h1Count).toBe(1);
    expect(reportHeadings.skipped).toEqual([]);

    // G2 regression guard: mouse click on radar vertex updates readout with 0 keyboard focus rings
    const readout = page.getByTestId('radar-readout');
    await expect(readout).toHaveAttribute('aria-live', 'polite');

    const radarChart = page.getByTestId('radar-chart');
    const focusRing = radarChart.locator('[data-focus-ring="true"]');
    const opennessVertex = page.getByTestId('radar-vertex-openness');
    await opennessVertex.click();
    await expect(readout).toContainText('Otevřenost a zvídavost');
    await expect(focusRing).toHaveCount(0);

    // D14 regression guard: second sequential mouse click keeps 0 keyboard focus rings
    const extraversionVertex = page.getByTestId('radar-vertex-extraversion');
    await extraversionVertex.click();
    await expect(readout).toContainText('Extraverze a energie');
    await expect(focusRing).toHaveCount(0);

    // Pressing ArrowRight after pointer click renders [data-focus-ring="true"] cleanly
    await page.keyboard.press('ArrowRight');
    await expect
      .poll(async () =>
        page.evaluate(
          () => document.activeElement?.getAttribute('data-testid') ?? null,
        ),
      )
      .toBe('radar-vertex-agreeableness');
    await expect(readout).toContainText('Přívětivost v konfliktu');
    await expect(focusRing).toHaveCount(1);
    await expect(focusRing).toBeVisible();

    // D14 regression guard: mouse click on another vertex while agreeableness holds focus ring clears focus ring cleanly
    const riskVertex = page.getByTestId('radar-vertex-riskAppetite');
    await riskVertex.click();
    await expect(readout).toContainText('Tempo a vztah k riziku');
    await expect(focusRing).toHaveCount(0);

    // D6 + G2 regression guard: programmatic / keyboard focus on default active honesty vertex renders visible SVG focus ring inside SVG bounds
    const honestyVertex = page.getByTestId('radar-vertex-honesty');
    await honestyVertex.focus();
    await expect(focusRing).toBeVisible();

    const focusMetrics = await page.evaluate(() => {
      const active = document.activeElement;
      const ring = document.querySelector<SVGCircleElement>(
        '[data-testid="radar-chart"] [data-focus-ring="true"]',
      );
      const svg = document.querySelector<SVGSVGElement>(
        '[data-testid="radar-chart"] svg',
      );
      const ringRect = ring?.getBoundingClientRect();
      const svgRect = svg?.getBoundingClientRect();
      return {
        activeTestId: active?.getAttribute('data-testid') ?? null,
        ringVisible:
          Boolean(ringRect && ringRect.width > 0 && ringRect.height > 0),
        ringInsideSvg:
          Boolean(
            ringRect &&
              svgRect &&
              ringRect.left >= svgRect.left - 1 &&
              ringRect.right <= svgRect.right + 1 &&
              ringRect.top >= svgRect.top - 1 &&
              ringRect.bottom <= svgRect.bottom + 1,
          ),
      };
    });
    expect(focusMetrics.activeTestId).toBe('radar-vertex-honesty');
    expect(focusMetrics.ringVisible).toBe(true);
    expect(focusMetrics.ringInsideSvg).toBe(true);

    // Keyboard vertex traversal: ArrowRight, ArrowLeft, Enter, Space + aria-live readout
    await page.keyboard.press('ArrowRight');
    await expect
      .poll(async () =>
        page.evaluate(
          () => document.activeElement?.getAttribute('data-testid') ?? null,
        ),
      )
      .toBe('radar-vertex-emotionality');
    await expect(readout).toContainText('Emoční reaktivita');
    await expect(focusRing).toBeVisible();

    await page.keyboard.press('ArrowLeft');
    await expect
      .poll(async () =>
        page.evaluate(
          () => document.activeElement?.getAttribute('data-testid') ?? null,
        ),
      )
      .toBe('radar-vertex-honesty');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await expect(readout).toContainText('Poctivost a pokora');

    // Sticky report anchor nav links all target existing DOM IDs
    const anchorAudit = await page.evaluate(() => {
      const links = Array.from(
        document.querySelectorAll<HTMLAnchorElement>(
          'nav[aria-label="Navigace v reportu"] a[href^="#"]',
        ),
      );
      const missing: string[] = [];
      for (const link of links) {
        const href = link.getAttribute('href') ?? '';
        const targetId = href.slice(1);
        if (!targetId || !document.getElementById(targetId)) {
          missing.push(href);
        }
      }
      return { count: links.length, missing };
    });
    expect(anchorAudit.count).toBeGreaterThanOrEqual(7);
    expect(anchorAudit.missing).toEqual([]);

    // D8 regression guard: 0 breaking ASCII " %" anywhere in ReportView (including all 24 bands)
    await assertStrictCzechTypographyAndAttrs(page, 'T5.7:report');

    // 5. CompareView: single <h1>, heading hierarchy & strict Czech sweep
    await page.getByTestId('brand-home-button').click();
    const recA = buildSyntheticSavedRecord({
      id: 'a11y-cmp-1',
      mode: 'quick',
      completedAtIso: '2026-12-20T12:00:00.000Z',
      label: 'První',
      axisTargets: {
        honesty: 100,
        emotionality: 0,
        extraversion: 100,
        agreeableness: 50,
        conscientiousness: 100,
        openness: 100,
        cognitiveStyle: 0,
        riskAppetite: 100,
      },
    });
    const recB = buildSyntheticSavedRecord({
      id: 'a11y-cmp-2',
      mode: 'quick',
      completedAtIso: '2026-12-10T12:00:00.000Z',
      label: 'Druhý',
      axisTargets: {
        honesty: 0,
        emotionality: 100,
        extraversion: 0,
        agreeableness: 100,
        conscientiousness: 0,
        openness: 0,
        cognitiveStyle: 100,
        riskAppetite: 0,
      },
    });
    await importJsonToHistory(page, recA, 'a11y-a.json');
    await importJsonToHistory(page, recB, 'a11y-b.json');

    // G1 regression guard: ALL visible interactive targets on Landing (incl. populated history-item checkboxes) meet WCAG 2.2 SC 2.5.8 (>= 24x24px)
    const undersizedLandingTargets = await page.evaluate(() => {
      const candidates = Array.from(
        document.querySelectorAll(
          'button, a, input:not([type="file"]), [role="button"]',
        ),
      );
      const offenders: Array<{
        tag: string;
        type: string | null;
        ariaLabel: string | null;
        w: number;
        h: number;
      }> = [];
      for (const el of candidates) {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') {
          continue;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          continue;
        }
        if (rect.width < 24 || rect.height < 24) {
          offenders.push({
            tag: el.tagName,
            type: el.getAttribute('type'),
            ariaLabel: el.getAttribute('aria-label'),
            w: Number(rect.width.toFixed(1)),
            h: Number(rect.height.toFixed(1)),
          });
        }
      }
      return offenders;
    });
    expect(
      undersizedLandingTargets,
      'Expected all visible interactive targets on Landing (including history checkboxes) to be >= 24x24 CSS px',
    ).toEqual([]);
    await assertNoHorizontalOverflow(page, 'T5.7:landing-with-history');

    const historyItems = page.getByTestId('history-item');
    await historyItems.nth(0).locator('input[type="checkbox"]').check();
    await historyItems.nth(1).locator('input[type="checkbox"]').check();
    await page.getByTestId('compare-results-btn').click();
    await expect(page.getByTestId('compare-view')).toBeVisible();

    const compareHeadings = await auditHeadingHierarchy(page);
    expect(compareHeadings.h1Count).toBe(1);
    expect(compareHeadings.skipped).toEqual([]);
    await assertStrictCzechTypographyAndAttrs(page, 'T5.7:compare');

    runtimeMonitor.assertClean('T5.7');
  });
});
