import {
  test as base,
  expect,
  type Download,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';

// ============================================================================
// Opaque-Box Domain Contracts (from ORIGINAL_REQUEST.md & PROJECT.md §3)
// ZERO imports from src/ — strictly self-contained E2E specification contracts.
// ============================================================================

export const AXIS_IDS = [
  'honesty',
  'emotionality',
  'extraversion',
  'agreeableness',
  'conscientiousness',
  'openness',
  'cognitiveStyle',
  'riskAppetite',
] as const;

export type AxisId = (typeof AXIS_IDS)[number];
export type TestMode = 'quick' | 'deep';
export type LikertValue = 1 | 2 | 3 | 4 | 5;
export type BandLevel = 'low' | 'balanced' | 'high';
export type BandLabel = 'Nízké' | 'Vyvážené' | 'Vysoké';
export type PoleSide = 'left' | 'right';

export interface AxisContract {
  id: AxisId;
  name: string;
  shortName: string;
  leftPole: string;
  rightPole: string;
  highScorePole: PoleSide;
}

export const AXIS_CONTRACTS: readonly AxisContract[] = [
  {
    id: 'honesty',
    name: 'Poctivost a pokora',
    shortName: 'Poctivost',
    leftPole: 'Přímý a férový',
    rightPole: 'Strategický a ambiciózní',
    highScorePole: 'left',
  },
  {
    id: 'emotionality',
    name: 'Emoční reaktivita',
    shortName: 'Emoce',
    leftPole: 'Klidný a odolný',
    rightPole: 'Citlivý a vnímavý',
    highScorePole: 'right',
  },
  {
    id: 'extraversion',
    name: 'Extraverze a energie',
    shortName: 'Extraverze',
    leftPole: 'Tichý pozorovatel',
    rightPole: 'Společenský tahoun',
    highScorePole: 'right',
  },
  {
    id: 'agreeableness',
    name: 'Přívětivost v konfliktu',
    shortName: 'Přívětivost',
    leftPole: 'Konfrontační a přímý',
    rightPole: 'Smířlivý a tolerantní',
    highScorePole: 'right',
  },
  {
    id: 'conscientiousness',
    name: 'Svědomitost a řád',
    shortName: 'Svědomitost',
    leftPole: 'Spontánní a flexibilní',
    rightPole: 'Systematický a disciplinovaný',
    highScorePole: 'right',
  },
  {
    id: 'openness',
    name: 'Otevřenost a zvídavost',
    shortName: 'Otevřenost',
    leftPole: 'Pragmatický realista',
    rightPole: 'Hledač nových myšlenek',
    highScorePole: 'right',
  },
  {
    id: 'cognitiveStyle',
    name: 'Kognitivní styl',
    shortName: 'Kognitivní styl',
    leftPole: 'Analyticko-datový',
    rightPole: 'Intuitivně-celostní',
    highScorePole: 'right',
  },
  {
    id: 'riskAppetite',
    name: 'Tempo a vztah k riziku',
    shortName: 'Vztah k riziku',
    leftPole: 'Opatrný stratég',
    rightPole: 'Odvážný experimentátor',
    highScorePole: 'right',
  },
] as const;

export const BAND_LEVELS: readonly BandLevel[] = ['low', 'balanced', 'high'] as const;

export const BAND_LABELS: Readonly<Record<BandLevel, BandLabel>> = {
  low: 'Nízké',
  balanced: 'Vyvážené',
  high: 'Vysoké',
};

export const LIKERT_LABELS: Readonly<Record<LikertValue, string>> = {
  1: 'Rozhodně nesouhlasím',
  2: 'Spíše nesouhlasím',
  3: 'Neutrální',
  4: 'Spíše souhlasím',
  5: 'Rozhodně souhlasím',
};

export const STORAGE_KEYS = {
  draft: 'mapa-mysli:v1:draft',
  history: 'mapa-mysli:v1:history',
  theme: 'mapa-mysli:v1:theme',
} as const;

export const DEMO_CTA_LABEL = 'Zobrazit ukázkový výsledek';

// ============================================================================
// Global Window Type Augmentations (Zero `as any` casts under strict TS)
// ============================================================================

export interface TtsSpokenRecord {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voiceName: string | null;
  voiceLang: string | null;
}

export interface TtsMockState {
  speaking: boolean;
  paused: boolean;
  pending: boolean;
  canceledCount: number;
  queueLength: number;
  voicesCount: number;
  currentText: string | null;
  currentLang: string | null;
  currentRate: number | null;
  currentVoiceName: string | null;
  currentVoiceLang: string | null;
}

export interface TtsMockController {
  finishCurrent: () => boolean;
  finishAll: () => number;
  getState: () => TtsMockState;
  getHistory: () => TtsSpokenRecord[];
  triggerVoicesChanged: () => void;
  triggerError: (errorCode?: string) => boolean;
  readonly speaking: boolean;
  readonly paused: boolean;
  readonly canceledCount: number;
}

declare global {
  interface Window {
    __ttsMock?: TtsMockController;
    __clipboardMock?: { text: string | null; history: string[] };
    __printSpy?: { count: number };
  }
}

// ============================================================================
// Strict Runtime & Offline Privacy Monitor + Auto-Fixture
// ============================================================================

export interface RuntimeMonitorOptions {
  allowConsoleWarnings?: RegExp[];
  allowConsoleErrors?: RegExp[];
  allowFailedRequests?: RegExp[];
}

export interface RuntimeMonitorSnapshot {
  consoleErrors: string[];
  consoleWarnings: string[];
  pageErrors: string[];
  failedRequests: string[];
  httpErrors: string[];
  externalRequests: string[];
}

export interface RuntimeMonitor {
  assertClean: (contextLabel?: string) => void;
  reset: () => void;
  detach: () => void;
  getSnapshot: () => RuntimeMonitorSnapshot;
}

function isPermittedLocalUrl(rawUrl: string): boolean {
  if (
    rawUrl.startsWith('data:') ||
    rawUrl.startsWith('blob:') ||
    rawUrl.startsWith('about:')
  ) {
    return true;
  }
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return (
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === 'localhost' ||
      parsed.hostname === '[::1]' ||
      parsed.hostname === '::1'
    );
  } catch {
    return false;
  }
}

export function attachRuntimeMonitor(
  page: Page,
  options: RuntimeMonitorOptions = {},
): RuntimeMonitor {
  const allowWarnings = options.allowConsoleWarnings ?? [];
  const allowErrors = options.allowConsoleErrors ?? [];
  const allowFailed = options.allowFailedRequests ?? [];

  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const httpErrors: string[] = [];
  const externalRequests: string[] = [];

  const onConsole = (msg: { type: () => string; text: () => string; location: () => { url: string; lineNumber: number } }): void => {
    const type = msg.type();
    const loc = msg.location();
    const formatted = loc.url
      ? `${msg.text()} (${loc.url}:${loc.lineNumber})`
      : msg.text();

    if (type === 'error') {
      if (!allowErrors.some((pattern) => pattern.test(formatted))) {
        consoleErrors.push(formatted);
      }
    } else if (type === 'warning') {
      if (!allowWarnings.some((pattern) => pattern.test(formatted))) {
        consoleWarnings.push(formatted);
      }
    }
  };

  const onPageError = (error: Error): void => {
    pageErrors.push(error.stack ?? error.message);
  };

  const onRequest = (request: Request): void => {
    const url = request.url();
    if (!isPermittedLocalUrl(url)) {
      externalRequests.push(`${request.method()} ${url}`);
    }
  };

  const onRequestFailed = (request: Request): void => {
    const url = request.url();
    const failureText = request.failure()?.errorText ?? 'unknown-failure';
    // Chromium emits ERR_ABORTED on synthetic <a download href="blob:..."> handoffs.
    if (url.startsWith('blob:') && failureText === 'net::ERR_ABORTED') {
      return;
    }
    const formatted = `${request.method()} ${url} (${failureText})`;
    if (!allowFailed.some((pattern) => pattern.test(formatted))) {
      failedRequests.push(formatted);
    }
  };

  const onResponse = (response: Response): void => {
    const url = response.url();
    if (
      (url.startsWith('http://') || url.startsWith('https://')) &&
      response.status() >= 400
    ) {
      httpErrors.push(`${response.status()} ${response.request().method()} ${url}`);
    }
  };

  page.on('console', onConsole);
  page.on('pageerror', onPageError);
  page.on('request', onRequest);
  page.on('requestfailed', onRequestFailed);
  page.on('response', onResponse);

  const getSnapshot = (): RuntimeMonitorSnapshot => ({
    consoleErrors: [...consoleErrors],
    consoleWarnings: [...consoleWarnings],
    pageErrors: [...pageErrors],
    failedRequests: [...failedRequests],
    httpErrors: [...httpErrors],
    externalRequests: [...externalRequests],
  });

  const assertClean = (contextLabel = 'runtime'): void => {
    const snapshot = getSnapshot();
    const violations: string[] = [];

    if (snapshot.consoleErrors.length > 0) {
      violations.push(`console.error:\n  - ${snapshot.consoleErrors.join('\n  - ')}`);
    }
    if (snapshot.consoleWarnings.length > 0) {
      violations.push(`console.warning:\n  - ${snapshot.consoleWarnings.join('\n  - ')}`);
    }
    if (snapshot.pageErrors.length > 0) {
      violations.push(`pageerror:\n  - ${snapshot.pageErrors.join('\n  - ')}`);
    }
    if (snapshot.failedRequests.length > 0) {
      violations.push(`requestfailed:\n  - ${snapshot.failedRequests.join('\n  - ')}`);
    }
    if (snapshot.httpErrors.length > 0) {
      violations.push(`HTTP >= 400:\n  - ${snapshot.httpErrors.join('\n  - ')}`);
    }
    if (snapshot.externalRequests.length > 0) {
      violations.push(`external requests (offline privacy violation):\n  - ${snapshot.externalRequests.join('\n  - ')}`);
    }

    expect(
      violations,
      `Runtime/privacy violations during [${contextLabel}]:\n${violations.join('\n')}`,
    ).toEqual([]);
  };

  const reset = (): void => {
    consoleErrors.length = 0;
    consoleWarnings.length = 0;
    pageErrors.length = 0;
    failedRequests.length = 0;
    httpErrors.length = 0;
    externalRequests.length = 0;
  };

  const detach = (): void => {
    page.off('console', onConsole);
    page.off('pageerror', onPageError);
    page.off('request', onRequest);
    page.off('requestfailed', onRequestFailed);
    page.off('response', onResponse);
  };

  return {
    assertClean,
    reset,
    detach,
    getSnapshot,
  };
}

export const test = base.extend<{ runtimeMonitor: RuntimeMonitor }>({
  runtimeMonitor: [
    async ({ page }, use, testInfo) => {
      const monitor = attachRuntimeMonitor(page);
      await use(monitor);
      monitor.detach();

      if (testInfo.status === testInfo.expectedStatus) {
        monitor.assertClean(`teardown:${testInfo.title}`);
      } else {
        const snap = monitor.getSnapshot();
        const hasDiagnostics =
          snap.consoleErrors.length > 0 ||
          snap.consoleWarnings.length > 0 ||
          snap.pageErrors.length > 0 ||
          snap.failedRequests.length > 0 ||
          snap.httpErrors.length > 0 ||
          snap.externalRequests.length > 0;
        if (hasDiagnostics) {
          await testInfo.attach('runtime-monitor.json', {
            body: JSON.stringify(snap, null, 2),
            contentType: 'application/json',
          });
        }
      }
    },
    { auto: true },
  ],
});

export { expect };

// ============================================================================
// Horizontal Overflow Audit (Document + Element Bounding-Box Walk)
// ============================================================================

export interface OverflowOffender {
  tag: string;
  testId: string | null;
  className: string;
  textSnippet: string;
  left: number;
  right: number;
  width: number;
}

export async function assertNoHorizontalOverflow(
  page: Page,
  contextLabel = 'page',
): Promise<void> {
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  });

  const audit = await page.evaluate(() => {
    const viewportWidth = window.innerWidth;
    const clientWidth = document.documentElement.clientWidth;
    const scrollWidth = document.documentElement.scrollWidth;
    const offenders: OverflowOffender[] = [];

    const tolerance = 1;
    const elements = document.body ? Array.from(document.body.querySelectorAll('*')) : [];

    for (const el of elements) {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') {
        continue;
      }

      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }

      const isVisuallyHiddenSrOnly = (r: DOMRect, s: CSSStyleDeclaration): boolean =>
        r.width <= 1 &&
        r.height <= 1 &&
        (s.clip !== 'auto' || s.clipPath !== 'none' || s.overflow === 'hidden');

      // Skip Tailwind .sr-only visually hidden elements
      if (isVisuallyHiddenSrOnly(rect, style)) {
        continue;
      }

      // Inspect SVG elements carefully: always check <svg>, <text>, <tspan>;
      // skip internal non-text geometry primitives inside a clipped, fitting <svg>.
      if (el instanceof SVGElement) {
        const tagLower = el.tagName.toLowerCase();
        const isSvgRootOrText = tagLower === 'svg' || tagLower === 'text' || tagLower === 'tspan';
        if (!isSvgRootOrText) {
          const ownerSvg = el.ownerSVGElement;
          if (ownerSvg) {
            const svgStyle = window.getComputedStyle(ownerSvg);
            const svgRect = ownerSvg.getBoundingClientRect();
            if (
              svgStyle.overflow !== 'visible' &&
              svgRect.left >= -tolerance &&
              svgRect.right <= viewportWidth + tolerance
            ) {
              continue;
            }
          }
        }
      }

      // Check ancestor overflow rules
      let insideScrollContainer = false;
      let insideDecorativeClippedLayer = false;
      let insideSrOnly = false;
      const isDecorative =
        el.getAttribute('aria-hidden') === 'true' || el.closest('[aria-hidden="true"]') !== null;

      let parent = el.parentElement;
      while (parent && parent !== document.body && parent !== document.documentElement) {
        const parentStyle = window.getComputedStyle(parent);
        const parentRect = parent.getBoundingClientRect();
        if (isVisuallyHiddenSrOnly(parentRect, parentStyle)) {
          insideSrOnly = true;
          break;
        }
        const overflowX = parentStyle.overflowX;
        if (overflowX === 'auto' || overflowX === 'scroll') {
          insideScrollContainer = true;
          break;
        }
        if ((overflowX === 'hidden' || overflowX === 'clip') && isDecorative) {
          insideDecorativeClippedLayer = true;
          break;
        }
        parent = parent.parentElement;
      }

      if (insideScrollContainer || insideDecorativeClippedLayer || insideSrOnly) {
        continue;
      }

      // Also catch non-decorative SVG <text>/<tspan> clipped by a padded <svg> container's own border
      let clippedByOwnerSvg = false;
      if (el instanceof SVGElement) {
        const tagLower = el.tagName.toLowerCase();
        if (
          (tagLower === 'text' || tagLower === 'tspan') &&
          !isDecorative &&
          el.ownerSVGElement
        ) {
          const svgStyle = window.getComputedStyle(el.ownerSVGElement);
          const svgRect = el.ownerSVGElement.getBoundingClientRect();
          if (
            svgStyle.overflow !== 'visible' &&
            svgRect.width > 0 &&
            (rect.left < svgRect.left - tolerance || rect.right > svgRect.right + tolerance)
          ) {
            clippedByOwnerSvg = true;
          }
        }
      }

      if (rect.left < -tolerance || rect.right > viewportWidth + tolerance || clippedByOwnerSvg) {
        if (offenders.length < 10) {
          const className =
            typeof el.className === 'string'
              ? el.className
              : el.getAttribute('class') ?? '';
          offenders.push({
            tag: el.tagName.toLowerCase(),
            testId: el.getAttribute('data-testid'),
            className: className.slice(0, 80),
            textSnippet: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 60),
            left: Math.round(rect.left * 10) / 10,
            right: Math.round(rect.right * 10) / 10,
            width: Math.round(rect.width * 10) / 10,
          });
        }
      }
    }

    return {
      viewportWidth,
      clientWidth,
      scrollWidth,
      offenders,
    };
  });

  expect(
    audit.scrollWidth,
    `Horizontal document overflow in [${contextLabel}]: scrollWidth=${audit.scrollWidth} > viewportWidth=${audit.viewportWidth}`,
  ).toBeLessThanOrEqual(audit.viewportWidth);

  expect(
    audit.scrollWidth,
    `Horizontal document overflow in [${contextLabel}]: scrollWidth=${audit.scrollWidth} > clientWidth=${audit.clientWidth}`,
  ).toBeLessThanOrEqual(audit.clientWidth);

  expect(
    audit.offenders,
    `Element(s) overflow viewport (${audit.viewportWidth}px) in [${contextLabel}]:\n${JSON.stringify(audit.offenders, null, 2)}`,
  ).toEqual([]);
}

// ============================================================================
// Web Speech API (TTS) Mocks & Typed Wrappers
// ============================================================================

export async function installSpeechSynthesisMock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    interface MockVoice {
      readonly name: string;
      readonly lang: string;
      readonly voiceURI: string;
      readonly localService: boolean;
      readonly default: boolean;
    }

    type GenericListener = ((event: Event) => void) | { handleEvent: (event: Event) => void };

    const voices: MockVoice[] = [
      {
        name: 'English US Distractor',
        lang: 'en-US',
        voiceURI: 'en-US-distractor',
        localService: true,
        default: true,
      },
      {
        name: 'Czech Synthetic Voice',
        lang: 'cs-CZ',
        voiceURI: 'cs-CZ-synthetic',
        localService: true,
        default: false,
      },
    ];

    class MockSpeechSynthesisUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: MockVoice | null = null;
      onstart: ((event: Event) => void) | null = null;
      onend: ((event: Event) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      onpause: ((event: Event) => void) | null = null;
      onresume: ((event: Event) => void) | null = null;
      onmark: ((event: Event) => void) | null = null;
      onboundary: ((event: Event) => void) | null = null;

      private listeners = new Map<string, Set<GenericListener>>();

      constructor(text?: string) {
        this.text = text ?? '';
      }

      addEventListener(type: string, listener: GenericListener | null): void {
        if (!listener) return;
        let bucket = this.listeners.get(type);
        if (!bucket) {
          bucket = new Set();
          this.listeners.set(type, bucket);
        }
        bucket.add(listener);
      }

      removeEventListener(type: string, listener: GenericListener | null): void {
        if (!listener) return;
        this.listeners.get(type)?.delete(listener);
      }

      dispatchEvent(event: Event): boolean {
        const type = event.type;
        const propHandler =
          type === 'start'
            ? this.onstart
            : type === 'end'
              ? this.onend
              : type === 'error'
                ? this.onerror
                : type === 'pause'
                  ? this.onpause
                  : type === 'resume'
                    ? this.onresume
                    : type === 'mark'
                      ? this.onmark
                      : type === 'boundary'
                        ? this.onboundary
                        : null;

        if (typeof propHandler === 'function') {
          propHandler.call(this, event);
        }

        const bucket = this.listeners.get(type);
        if (bucket) {
          for (const listener of Array.from(bucket)) {
            if (typeof listener === 'function') {
              listener.call(this, event);
            } else if (typeof listener.handleEvent === 'function') {
              listener.handleEvent(event);
            }
          }
        }
        return true;
      }
    }

    let current: MockSpeechSynthesisUtterance | null = null;
    const queue: MockSpeechSynthesisUtterance[] = [];
    const history: Array<{
      text: string;
      lang: string;
      rate: number;
      pitch: number;
      volume: number;
      voiceName: string | null;
      voiceLang: string | null;
    }> = [];
    let speaking = false;
    let paused = false;
    let pending = false;
    let canceledCount = 0;

    const synthListeners = new Map<string, Set<GenericListener>>();
    let onVoicesChangedProp: ((event: Event) => void) | null = null;

    const createSpeechEvent = (type: string, utterance: MockSpeechSynthesisUtterance, errorCode?: string): Event => {
      const ev = new Event(type);
      Object.defineProperty(ev, 'utterance', { value: utterance, configurable: true });
      if (errorCode !== undefined) {
        Object.defineProperty(ev, 'error', { value: errorCode, configurable: true });
      }
      return ev;
    };

    const startedUtterances = new WeakSet<MockSpeechSynthesisUtterance>();

    const dispatchStartIfNeeded = (utterance: MockSpeechSynthesisUtterance): void => {
      if (startedUtterances.has(utterance)) return;
      startedUtterances.add(utterance);
      utterance.dispatchEvent(createSpeechEvent('start', utterance));
    };

    const startUtterance = (utterance: MockSpeechSynthesisUtterance): void => {
      current = utterance;
      speaking = true;
      paused = false;
      pending = queue.length > 0;

      history.push({
        text: utterance.text,
        lang: utterance.lang,
        rate: utterance.rate,
        pitch: utterance.pitch,
        volume: utterance.volume,
        voiceName: utterance.voice ? utterance.voice.name : null,
        voiceLang: utterance.voice ? utterance.voice.lang : null,
      });

      queueMicrotask(() => {
        if (current === utterance && speaking) {
          dispatchStartIfNeeded(utterance);
        }
      });
    };

    const finishCurrent = (): boolean => {
      if (!current) return false;
      const finished = current;
      if (speaking) {
        dispatchStartIfNeeded(finished);
      }
      if (current !== finished) {
        return true;
      }
      current = null;
      paused = false;
      speaking = false;
      pending = queue.length > 0;

      finished.dispatchEvent(createSpeechEvent('end', finished));

      // Pattern B (pre-queued): if onend did not already enqueue/start a new current,
      // shift the next utterance from FIFO queue.
      if (!current && queue.length > 0) {
        const next = queue.shift() ?? null;
        if (next) {
          startUtterance(next);
        }
      }
      return true;
    };

    const finishAll = (): number => {
      let finishedCount = 0;
      while (current && finishedCount < 500) {
        if (!finishCurrent()) break;
        finishedCount += 1;
      }
      return finishedCount;
    };

    const triggerVoicesChanged = (): void => {
      const ev = new Event('voiceschanged');
      if (typeof onVoicesChangedProp === 'function') {
        onVoicesChangedProp(ev);
      }
      const bucket = synthListeners.get('voiceschanged');
      if (bucket) {
        for (const listener of Array.from(bucket)) {
          if (typeof listener === 'function') {
            listener(ev);
          } else if (typeof listener.handleEvent === 'function') {
            listener.handleEvent(ev);
          }
        }
      }
    };

    const triggerError = (errorCode = 'synthesis-failed'): boolean => {
      if (!current) return false;
      const failed = current;
      current = null;
      queue.length = 0;
      speaking = false;
      paused = false;
      pending = false;
      failed.dispatchEvent(createSpeechEvent('error', failed, errorCode));
      return true;
    };

    const mockSynth = {
      get speaking(): boolean {
        return speaking;
      },
      get paused(): boolean {
        return paused;
      },
      get pending(): boolean {
        return pending;
      },
      get onvoiceschanged(): ((event: Event) => void) | null {
        return onVoicesChangedProp;
      },
      set onvoiceschanged(handler: ((event: Event) => void) | null) {
        onVoicesChangedProp = handler;
      },
      getVoices(): MockVoice[] {
        return voices.slice();
      },
      speak(utterance: MockSpeechSynthesisUtterance): void {
        if (!current) {
          startUtterance(utterance);
        } else {
          queue.push(utterance);
          pending = true;
        }
      },
      pause(): void {
        if (speaking && !paused && current) {
          paused = true;
          current.dispatchEvent(createSpeechEvent('pause', current));
        }
      },
      resume(): void {
        if (speaking && paused && current) {
          paused = false;
          current.dispatchEvent(createSpeechEvent('resume', current));
        }
      },
      cancel(): void {
        canceledCount += 1;
        current = null;
        queue.length = 0;
        speaking = false;
        paused = false;
        pending = false;
      },
      addEventListener(type: string, listener: GenericListener | null): void {
        if (!listener) return;
        let bucket = synthListeners.get(type);
        if (!bucket) {
          bucket = new Set();
          synthListeners.set(type, bucket);
        }
        bucket.add(listener);
      },
      removeEventListener(type: string, listener: GenericListener | null): void {
        if (!listener) return;
        synthListeners.get(type)?.delete(listener);
      },
      dispatchEvent(event: Event): boolean {
        if (event.type === 'voiceschanged') {
          triggerVoicesChanged();
        }
        return true;
      },
    };

    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: MockSpeechSynthesisUtterance,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: mockSynth,
      configurable: true,
      writable: true,
    });

    window.__ttsMock = {
      finishCurrent,
      finishAll,
      getState: () => ({
        speaking,
        paused,
        pending,
        canceledCount,
        queueLength: queue.length,
        voicesCount: voices.length,
        currentText: current ? current.text : null,
        currentLang: current ? current.lang : null,
        currentRate: current ? current.rate : null,
        currentVoiceName: current && current.voice ? current.voice.name : null,
        currentVoiceLang: current && current.voice ? current.voice.lang : null,
      }),
      getHistory: () => history.map((entry) => ({ ...entry })),
      triggerVoicesChanged,
      triggerError,
      get speaking(): boolean {
        return speaking;
      },
      get paused(): boolean {
        return paused;
      },
      get canceledCount(): number {
        return canceledCount;
      },
    };
  });
}

export async function installEmptyTtsMock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    class EmptyMockUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 1;
      voice: SpeechSynthesisVoice | null = null;
      onstart: ((event: Event) => void) | null = null;
      onend: ((event: Event) => void) | null = null;
      onerror: ((event: Event) => void) | null = null;
      onpause: ((event: Event) => void) | null = null;
      onresume: ((event: Event) => void) | null = null;

      constructor(text?: string) {
        this.text = text ?? '';
      }

      addEventListener(): void {}
      removeEventListener(): void {}
      dispatchEvent(): boolean {
        return true;
      }
    }

    const emptySynth = {
      speaking: false,
      paused: false,
      pending: false,
      onvoiceschanged: null as ((event: Event) => void) | null,
      getVoices: (): SpeechSynthesisVoice[] => [],
      speak: (): void => {},
      pause: (): void => {},
      resume: (): void => {},
      cancel: (): void => {},
      addEventListener: (): void => {},
      removeEventListener: (): void => {},
      dispatchEvent: (): boolean => true,
    };

    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      value: EmptyMockUtterance,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(window, 'speechSynthesis', {
      value: emptySynth,
      configurable: true,
      writable: true,
    });
  });
}

export async function installMissingTtsMock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const props = ['speechSynthesis', 'SpeechSynthesisUtterance'] as const;
    for (const prop of props) {
      try {
        Reflect.deleteProperty(window, prop);
      } catch {
        // Ignore non-deletable own property
      }
      try {
        if (typeof Window !== 'undefined' && Window.prototype) {
          Reflect.deleteProperty(Window.prototype, prop);
        }
      } catch {
        // Ignore non-deletable prototype property
      }
      if (prop in window) {
        Object.defineProperty(window, prop, {
          value: undefined,
          configurable: true,
          writable: true,
        });
      }
    }
  });
}

export async function getTtsMockState(page: Page): Promise<TtsMockState> {
  return page.evaluate(() => {
    if (!window.__ttsMock) {
      throw new Error('__ttsMock is not installed — call installSpeechSynthesisMock(page) before page.goto()');
    }
    return window.__ttsMock.getState();
  });
}

export async function getTtsMockHistory(page: Page): Promise<TtsSpokenRecord[]> {
  return page.evaluate(() => {
    if (!window.__ttsMock) {
      throw new Error('__ttsMock is not installed — call installSpeechSynthesisMock(page) before page.goto()');
    }
    return window.__ttsMock.getHistory();
  });
}

export async function finishCurrentTtsUtterance(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    if (!window.__ttsMock) {
      throw new Error('__ttsMock is not installed — call installSpeechSynthesisMock(page) before page.goto()');
    }
    return window.__ttsMock.finishCurrent();
  });
}

// ============================================================================
// Print Spy & Clipboard Mock
// ============================================================================

export async function installPrintSpy(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__printSpy = { count: 0 };
    Object.defineProperty(window, 'print', {
      value: () => {
        if (!window.__printSpy) {
          window.__printSpy = { count: 0 };
        }
        window.__printSpy.count += 1;
      },
      configurable: true,
      writable: true,
    });
  });
}

export async function getPrintCallCount(page: Page): Promise<number> {
  return page.evaluate(() => window.__printSpy?.count ?? 0);
}

export async function installClipboardMock(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.__clipboardMock = { text: null, history: [] };
    const mockClipboard = {
      writeText: async (text: string): Promise<void> => {
        if (!window.__clipboardMock) {
          window.__clipboardMock = { text: null, history: [] };
        }
        window.__clipboardMock.text = text;
        window.__clipboardMock.history.push(text);
      },
      readText: async (): Promise<string> => {
        return window.__clipboardMock?.text ?? '';
      },
    };

    Object.defineProperty(navigator, 'clipboard', {
      value: mockClipboard,
      configurable: true,
      writable: true,
    });
  });
}

export async function getCopiedClipboardText(page: Page): Promise<string | null> {
  return page.evaluate(() => window.__clipboardMock?.text ?? null);
}

// ============================================================================
// Downloads, JSON Uploads & Synthetic Opaque-Box Records
// ============================================================================

export interface CapturedDownload {
  suggestedFilename: string;
  content: string;
  byteLength: number;
}

async function readDownloadStreamToUtf8(download: Download): Promise<CapturedDownload> {
  const stream = await download.createReadStream();
  if (!stream) {
    const failure = await download.failure();
    throw new Error(`Download stream unavailable for "${download.suggestedFilename()}": ${failure ?? 'unknown error'}`);
  }
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const combined = Buffer.concat(chunks);
  return {
    suggestedFilename: download.suggestedFilename(),
    content: combined.toString('utf-8'),
    byteLength: combined.byteLength,
  };
}

export async function waitForDownloadText(
  page: Page,
  triggerAction: () => Promise<void>,
): Promise<CapturedDownload> {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    triggerAction(),
  ]);
  return readDownloadStreamToUtf8(download);
}

export async function uploadJsonToImportInput(
  page: Page,
  content: string | Record<string, unknown>,
  filename = 'mapa-mysli-zaloha.json',
): Promise<void> {
  const serialized = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
  await page.getByTestId('import-json-input').setInputFiles({
    name: filename,
    mimeType: 'application/json',
    buffer: Buffer.from(serialized, 'utf-8'),
  });
}

export interface MutateExportOptions {
  id?: string;
  completedAtIso?: string;
  label?: string;
  invertAnswers?: boolean;
  isDemo?: boolean;
}

export function mutateExportedJsonForCompare(
  rawJson: string,
  overrides: MutateExportOptions = {},
): string {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;
  const answers = parsed.answers as Record<string, unknown> | undefined;
  const shouldInvert = overrides.invertAnswers ?? true;

  if (answers && typeof answers === 'object') {
    const updatedAnswers: Record<string, number> = {};
    for (const [key, val] of Object.entries(answers)) {
      if (typeof val === 'number' && val >= 1 && val <= 5) {
        updatedAnswers[key] = shouldInvert ? 6 - val : val;
      }
    }
    parsed.answers = updatedAnswers;
  }

  parsed.id = overrides.id ?? `e2e-compare-${Date.now()}`;
  parsed.completedAtIso = overrides.completedAtIso ?? '2026-11-15T10:00:00.000Z';
  if (overrides.label !== undefined) {
    parsed.label = overrides.label;
  }
  if (overrides.isDemo !== undefined) {
    parsed.isDemo = overrides.isDemo;
  }

  return JSON.stringify(parsed, null, 2);
}

export interface SyntheticRecordOptions {
  id?: string;
  mode?: TestMode;
  isDemo?: boolean;
  completedAtIso?: string;
  label?: string;
  /** Target score per axis: 0 (low extreme), 50 (balanced), or 100 (high extreme). */
  axisTargets: Record<AxisId, 0 | 50 | 100>;
  /** Optional tampered profileVector (0..100 values) to verify real-engine recomputation on import. */
  tamperedProfileVector?: Record<AxisId, number>;
}

/**
 * Generates a valid SavedReportRecord JSON matching PROJECT.md §1 & §2 contracts
 * using the documented round-robin 8-axis polarity schedule (zero src/ imports).
 */
export function buildSyntheticSavedRecord(options: SyntheticRecordOptions): string {
  const mode: TestMode = options.mode ?? 'quick';
  const totalQuestions = mode === 'quick' ? 32 : 64;
  const answers: Record<string, LikertValue> = {};

  for (let i = 1; i <= totalQuestions; i += 1) {
    const axisIndex = (i - 1) % 8;
    const blockIndex = Math.floor((i - 1) / 8);
    const axisId = AXIS_IDS[axisIndex]!;
    const isReverse = (axisIndex + blockIndex) % 2 === 1;
    const target = options.axisTargets[axisId];

    let value: LikertValue;
    if (target === 100) {
      value = isReverse ? 1 : 5;
    } else if (target === 0) {
      value = isReverse ? 5 : 1;
    } else {
      value = 3;
    }

    const qId = `q${String(i).padStart(2, '0')}`;
    answers[qId] = value;
  }

  const profileVector: Record<AxisId, number> = options.tamperedProfileVector
    ? { ...options.tamperedProfileVector }
    : { ...options.axisTargets };

  const record = {
    id: options.id ?? 'e2e-synthetic-record',
    schemaVersion: 1 as const,
    app: 'mapa-mysli' as const,
    mode,
    isDemo: options.isDemo ?? false,
    completedAtIso: options.completedAtIso ?? '2026-12-20T12:00:00.000Z',
    label: options.label ?? 'Syntetický profil',
    answers,
    archetypeId: 'klidny-architekt',
    archetypeName: 'Klidný architekt',
    profileVector,
  };

  return JSON.stringify(record, null, 2);
}

// ============================================================================
// Storage Resilience Helpers (Blocked & Corrupt localStorage)
// ============================================================================

export type BlockedStorageMode = 'getter-throws' | 'methods-throw' | 'quota-exceeded';

export async function installBlockedStorage(
  page: Page,
  mode: BlockedStorageMode = 'getter-throws',
): Promise<void> {
  await page.addInitScript((selectedMode: BlockedStorageMode) => {
    if (selectedMode === 'getter-throws') {
      Object.defineProperty(window, 'localStorage', {
        configurable: true,
        get() {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
      });
      return;
    }

    if (selectedMode === 'methods-throw') {
      const throwingStorage: Storage = {
        get length(): number {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
        key(): string | null {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
        getItem(): string | null {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
        setItem(): void {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
        removeItem(): void {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
        clear(): void {
          throw new DOMException('localStorage access denied', 'SecurityError');
        },
      };
      Object.defineProperty(window, 'localStorage', {
        value: throwingStorage,
        configurable: true,
        writable: true,
      });
      return;
    }

    // quota-exceeded
    const store = new Map<string, string>();
    const quotaStorage: Storage = {
      get length(): number {
        return store.size;
      },
      key(index: number): string | null {
        return Array.from(store.keys())[index] ?? null;
      },
      getItem(key: string): string | null {
        return store.get(key) ?? null;
      },
      setItem(): void {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      },
      removeItem(key: string): void {
        store.delete(key);
      },
      clear(): void {
        store.clear();
      },
    };
    Object.defineProperty(window, 'localStorage', {
      value: quotaStorage,
      configurable: true,
      writable: true,
    });
  }, mode);
}

export type CorruptStorageEntries = Partial<Record<keyof typeof STORAGE_KEYS, string>>;

const DEFAULT_CORRUPT_ENTRIES: Record<keyof typeof STORAGE_KEYS, string> = {
  draft: '{broken-json',
  history: '[not-valid',
  theme: 'invalid-theme-value',
};

/**
 * Seeds corrupt values into localStorage ONCE before the initial boot, guarded by
 * sessionStorage so a subsequent page.reload() tests real recovery rather than re-corrupting.
 */
export async function seedCorruptStorageOnce(
  page: Page,
  entries: CorruptStorageEntries = {},
): Promise<void> {
  const payload: Record<string, string> = {
    [STORAGE_KEYS.draft]: entries.draft ?? DEFAULT_CORRUPT_ENTRIES.draft,
    [STORAGE_KEYS.history]: entries.history ?? DEFAULT_CORRUPT_ENTRIES.history,
    [STORAGE_KEYS.theme]: entries.theme ?? DEFAULT_CORRUPT_ENTRIES.theme,
  };

  await page.addInitScript((kv: Record<string, string>) => {
    const markerKey = '__e2e_corrupt_seeded';
    if (!window.sessionStorage.getItem(markerKey)) {
      window.sessionStorage.setItem(markerKey, '1');
      for (const [key, value] of Object.entries(kv)) {
        window.localStorage.setItem(key, value);
      }
    }
  }, payload);
}

export async function writeCorruptStorage(
  page: Page,
  entries: CorruptStorageEntries = {},
): Promise<void> {
  const payload: Record<string, string> = {
    [STORAGE_KEYS.draft]: entries.draft ?? DEFAULT_CORRUPT_ENTRIES.draft,
    [STORAGE_KEYS.history]: entries.history ?? DEFAULT_CORRUPT_ENTRIES.history,
    [STORAGE_KEYS.theme]: entries.theme ?? DEFAULT_CORRUPT_ENTRIES.theme,
  };

  await page.evaluate((kv: Record<string, string>) => {
    for (const [key, value] of Object.entries(kv)) {
      window.localStorage.setItem(key, value);
    }
  }, payload);
}

// ============================================================================
// Czech Quality, Anti-Dark-Pattern & TTS Text Hygiene Assertions
// ============================================================================

const PRIVACY_NEGATION_OPENER =
  '(?:bez|žádn\\p{L}*|nulov\\p{L}*|nevyžaduj\\p{L}*|nepotřebuj\\p{L}*)';
const PRIVACY_OPTIONAL_MODIFIERS =
  '(?:(?:skryt\\p{L}*|nutnosti|zadání|zadávání|zadávat|požadavku|jakýchkoliv|jakékoliv|sběru)\\s+){0,2}';
const PRIVACY_TERM =
  '(?:paywall\\p{L}*|registrac\\p{L}*|e-?mail\\p{L}*|předplatn\\p{L}*|poplatk\\p{L}*|účet|účt\\p{L}*|(?:platební|kreditní)\\s+kart\\p{L}*)';

const NEGATED_PRIVACY_ASSURANCES_REGEX = new RegExp(
  `(?<![\\p{L}])${PRIVACY_NEGATION_OPENER}\\s+${PRIVACY_OPTIONAL_MODIFIERS}${PRIVACY_TERM}(?:(?:\\s*,\\s*|\\s+(?:ani|a|či|nebo)\\s+)${PRIVACY_OPTIONAL_MODIFIERS}${PRIVACY_TERM})*`,
  'giu',
);

const FORBIDDEN_DARK_PATTERN_REGEX =
  /(?<![\p{L}])(?:paywall\p{L}*|zaplaťte|zaregistrujte\s+se|koupit\s+plnou|odemknout\s+plný|zaplatit\s+za|kreditní\s+kart\p{L}*|platební\s+kart\p{L}*|předplatn\p{L}*|zadejte\s+(?:svůj\s+)?e-?mail|omezená\s+nabídka|sleva\s+končí|unlock\s+full|buy\s+now|checkout|subscribe\s+now|sign\s+up|create\s+account|enter\s+your\s+email|limited\s+offer)(?![\p{L}])/iu;

const CZECH_DATE_TIMESTAMP_REGEX =
  /\b\d{1,2}\.\s*\d{1,2}\.\s*\d{4}[,\s]+\d{1,2}:\d{2}:\d{2}\b/g;

const FORBIDDEN_PLACEHOLDER_REGEX =
  /(?<![\p{L}])(?:lorem\s+ipsum|dolor\s+sit\s+amet|coming\s+soon)(?![\p{L}])/iu;

const FORBIDDEN_DEV_TOKEN_REGEX = /(?<![\p{L}])(?:TODO|FIXME|TBD|PLACEHOLDER)(?![\p{L}])/u;

const FORBIDDEN_ENGLISH_PHRASES_REGEX =
  /(?<![\p{L}])(?:Start\s+Quiz|Next\s+Question|Previous\s+Question|Show\s+Results?|View\s+Results?|Dark\s+Mode|Light\s+Mode|Copy\s+Text|Download\s+PDF|Play\s+Audio|Pause\s+Audio|Stop\s+Audio|Strongly\s+Agree|Strongly\s+Disagree|Personality\s+Test|Try\s+Again|Retake\s+Test|Save\s+and\s+Exit|Back\s+to\s+Home|Something\s+went\s+wrong)(?![\p{L}])/iu;

// Note: Intentionally excludes `dashboard` (used in ORIGINAL_REQUEST.md:51 „Vizuální dashboard“),
// plus technical/Czech-loan terms JSON, PDF, TTS, HEXACO, Markdown, audio, report, radar,
// export, import, profil, archetyp, demo.
const FORBIDDEN_ENGLISH_SINGLE_WORDS_REGEX =
  /(?<![\p{L}])(?:Submit|Cancel|Settings|Overview|Strengths|Challenges|Weaknesses|Questions|Remaining|Minutes|Seconds|Download|Upload|Compare|History|Results|Summary|Loading|Warning|Success|Copied|Continue|Discard|Resume|Finish)(?![\p{L}])/iu;

export async function assertCzechAndNoDarkPatterns(
  page: Page,
  contextLabel = 'page',
): Promise<void> {
  await expect(
    page.locator('html'),
    `Expected <html lang="cs"> in [${contextLabel}]`,
  ).toHaveAttribute('lang', 'cs');

  const title = await page.title();
  expect(
    title,
    `Expected Czech document.title containing "Mapa Mysli" in [${contextLabel}]`,
  ).toContain('Mapa Mysli');

  // Zero email/password capture inputs
  const forbiddenInputsCount = await page
    .locator(
      'input[type="email"], input[type="password"], input[autocomplete="email"], input[name*="email" i], input[placeholder*="email" i], input[placeholder*="e-mail" i]',
    )
    .count();
  expect(
    forbiddenInputsCount,
    `Found forbidden email/auth input in [${contextLabel}]`,
  ).toBe(0);

  const visibleText = await page.evaluate(() => document.body?.innerText ?? '');

  expect(
    visibleText.trim().length,
    `Expected non-empty visible Czech text in [${contextLabel}]`,
  ).toBeGreaterThan(20);

  // Authentic Czech diacritics present
  expect(
    visibleText,
    `Expected Czech diacritics in visible text of [${contextLabel}]`,
  ).toMatch(/[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/);

  // Zero mojibake or JS serialization bugs
  expect(
    visibleText,
    `Found mojibake/NaN/undefined/[object Object] in [${contextLabel}]`,
  ).not.toMatch(/\uFFFD|(?<![\p{L}])(?:NaN|undefined)(?![\p{L}])|\[object\s+Object\]/u);

  // Zero placeholders
  expect(
    visibleText,
    `Found placeholder text in [${contextLabel}]`,
  ).not.toMatch(FORBIDDEN_PLACEHOLDER_REGEX);
  expect(
    visibleText,
    `Found developer placeholder token in [${contextLabel}]`,
  ).not.toMatch(FORBIDDEN_DEV_TOKEN_REGEX);

  // Strip legitimate negated Czech privacy copy before dark-pattern check
  const textWithoutNegatedPrivacyCopy = visibleText.replace(
    NEGATED_PRIVACY_ASSURANCES_REGEX,
    ' ',
  );
  expect(
    textWithoutNegatedPrivacyCopy,
    `Found paywall/dark-pattern copy in [${contextLabel}]`,
  ).not.toMatch(FORBIDDEN_DARK_PATTERN_REGEX);

  // Zero fake countdowns or fake star reviews (strip legitimate Czech date-prefixed timestamps first)
  const textWithoutCzechDateTimestamps = visibleText.replace(CZECH_DATE_TIMESTAMP_REGEX, ' ');
  expect(
    textWithoutCzechDateTimestamps,
    `Found fake countdown timer in [${contextLabel}]`,
  ).not.toMatch(/\b\d{1,2}:\d{2}:\d{2}\b/);
  expect(
    visibleText,
    `Found fake star-rating review widget in [${contextLabel}]`,
  ).not.toMatch(/★{3,}|\b4[.,][89]\s*\/\s*5\b/);

  // Zero English UI leakage
  expect(
    visibleText,
    `Found forbidden English UI phrase in [${contextLabel}]`,
  ).not.toMatch(FORBIDDEN_ENGLISH_PHRASES_REGEX);
  expect(
    visibleText,
    `Found forbidden English UI word in [${contextLabel}]`,
  ).not.toMatch(FORBIDDEN_ENGLISH_SINGLE_WORDS_REGEX);
}

export function assertCleanTtsText(text: string): void {
  expect(text.trim().length, 'Copied TTS text must be substantial (>= 300 chars)').toBeGreaterThanOrEqual(300);
  expect(text, 'TTS text must contain Czech diacritics').toMatch(/[áčďéěíňóřšťúůýžÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]/);
  expect(text, 'TTS text must not contain NaN/undefined').not.toMatch(
    /\uFFFD|(?<![\p{L}])(?:NaN|undefined)(?![\p{L}])|\[object\s+Object\]/u,
  );
  expect(
    text,
    'TTS text must contain ZERO formatting symbols (#, *, %, (), [], {}, _, `, •, ↔, →, |)',
  ).not.toMatch(/[#*%()[\]{}_`•↔→|]/);
  expect(text, 'TTS text must not contain consecutive horizontal spaces').not.toMatch(/[ \t]{2,}/);
  expect(
    text,
    'TTS text must spell out percentages in Czech ("procent" / "procento" / "procenta")',
  ).toMatch(/(?<![\p{L}])procent(?:o|a)?(?![\p{L}])/iu);
}

// ============================================================================
// Report Structural Invariants Validator
// ============================================================================

export interface ReportInvariantOptions {
  expectDemo?: boolean;
  expectedScores?: Partial<Record<AxisId, number>>;
  expectedBands?: Partial<Record<AxisId, BandLevel>>;
  checkAllThreeBandsRepresented?: boolean;
}

export interface MeasuredAxisSummary {
  axisId: AxisId;
  leftPercent: number;
  rightPercent: number;
  score: number;
  band: BandLevel;
}

export async function assertReportStructuralInvariants(
  page: Page,
  options: ReportInvariantOptions = {},
): Promise<Record<AxisId, MeasuredAxisSummary>> {
  await expect(page.getByTestId('report-view')).toBeVisible();
  await expect(page.getByTestId('archetype-hero')).toBeVisible();

  const archetypeNameLocator = page.getByTestId('archetype-name');
  await expect(archetypeNameLocator).toBeVisible();
  const archetypeName = (await archetypeNameLocator.innerText()).trim();
  expect(archetypeName.length, 'Archetype name must be non-empty').toBeGreaterThan(2);

  const demoBadge = page.getByTestId('demo-badge');
  if (options.expectDemo === true) {
    await expect(demoBadge).toBeVisible();
  } else if (options.expectDemo === false) {
    await expect(demoBadge).toHaveCount(0);
  }

  // Interactive SVG Radar Chart
  const radarChart = page.getByTestId('radar-chart');
  await expect(radarChart).toBeVisible();
  await expect(radarChart.locator('svg').first()).toBeVisible();

  const measured = {} as Record<AxisId, MeasuredAxisSummary>;
  const observedBands = new Set<BandLevel>();

  for (const axis of AXIS_CONTRACTS) {
    await expect(page.getByTestId(`radar-vertex-${axis.id}`)).toBeVisible();

    const bar = page.getByTestId(`bipolar-bar-${axis.id}`);
    await expect(bar).toBeVisible();

    const leftAttr = await bar.getAttribute('data-left-percent');
    const rightAttr = await bar.getAttribute('data-right-percent');
    const leftPercent = Number(leftAttr);
    const rightPercent = Number(rightAttr);

    expect(
      Number.isInteger(leftPercent) && leftPercent >= 0 && leftPercent <= 100,
      `Axis ${axis.id} data-left-percent must be integer 0..100, got "${leftAttr}"`,
    ).toBe(true);
    expect(
      Number.isInteger(rightPercent) && rightPercent >= 0 && rightPercent <= 100,
      `Axis ${axis.id} data-right-percent must be integer 0..100, got "${rightAttr}"`,
    ).toBe(true);
    expect(
      leftPercent + rightPercent,
      `Axis ${axis.id} leftPercent (${leftPercent}) + rightPercent (${rightPercent}) must equal 100`,
    ).toBe(100);

    const score = axis.highScorePole === 'left' ? leftPercent : rightPercent;
    const expectedScore = options.expectedScores?.[axis.id];
    if (expectedScore !== undefined) {
      expect(score, `Axis ${axis.id} score mismatch`).toBe(expectedScore);
    }

    const computedBand: BandLevel = score <= 39 ? 'low' : score <= 60 ? 'balanced' : 'high';
    const expectedBand = options.expectedBands?.[axis.id];
    if (expectedBand !== undefined) {
      expect(computedBand, `Axis ${axis.id} band mismatch`).toBe(expectedBand);
    }

    observedBands.add(computedBand);
    measured[axis.id] = {
      axisId: axis.id,
      leftPercent,
      rightPercent,
      score,
      band: computedBand,
    };

    // Open Deep-Dive: ALL 3 bands visible simultaneously (ZERO carousels)
    const deepDive = page.getByTestId(`axis-deep-dive-${axis.id}`);
    await expect(deepDive).toBeVisible();
    await expect(deepDive).toContainText(axis.name);

    for (const bandLevel of BAND_LEVELS) {
      const bandEl = page.getByTestId(`axis-band-${axis.id}-${bandLevel}`);
      await expect(
        bandEl,
        `Band ${bandLevel} for axis ${axis.id} must be simultaneously visible (no hidden carousel)`,
      ).toBeVisible();
      await expect(
        bandEl,
        `Band ${bandLevel} for axis ${axis.id} must display Czech band label "${BAND_LABELS[bandLevel]}"`,
      ).toContainText(BAND_LABELS[bandLevel]);
      await expect(
        bandEl,
        `Band ${bandLevel} for axis ${axis.id} active flag mismatch (score=${score})`,
      ).toHaveAttribute('data-active', bandLevel === computedBand ? 'true' : 'false');
    }
  }

  if (options.checkAllThreeBandsRepresented) {
    expect(
      observedBands.has('low') && observedBands.has('balanced') && observedBands.has('high'),
      `Expected all 3 bands (low/balanced/high) represented across the 8 axes, observed: ${Array.from(observedBands).join(', ')}`,
    ).toBe(true);
  }

  // Contrasts section: guaranteed 2..3 cards
  await expect(page.getByTestId('contrasts-section')).toBeVisible();
  const contrastCards = page.getByTestId('contrast-card');
  const contrastCount = await contrastCards.count();
  expect(contrastCount, 'Expected 2–3 internal contrast cards').toBeGreaterThanOrEqual(2);
  expect(contrastCount, 'Expected 2–3 internal contrast cards').toBeLessThanOrEqual(3);
  for (let i = 0; i < contrastCount; i += 1) {
    await expect(contrastCards.nth(i)).toBeVisible();
    expect((await contrastCards.nth(i).innerText()).trim().length).toBeGreaterThan(20);
  }

  // Strengths section: exact 3 cards
  await expect(page.getByTestId('strengths-section')).toBeVisible();
  const strengthCards = page.getByTestId('strength-card');
  await expect(strengthCards).toHaveCount(3);
  for (let i = 0; i < 3; i += 1) {
    await expect(strengthCards.nth(i)).toBeVisible();
    expect((await strengthCards.nth(i).innerText()).trim().length).toBeGreaterThan(15);
  }

  // Challenges section: exact 3 cards, each paired with a visible challenge-solution
  await expect(page.getByTestId('challenges-section')).toBeVisible();
  const challengeCards = page.getByTestId('challenge-card');
  await expect(challengeCards).toHaveCount(3);
  await expect(page.getByTestId('challenge-solution')).toHaveCount(3);
  for (let i = 0; i < 3; i += 1) {
    const card = challengeCards.nth(i);
    await expect(card).toBeVisible();
    const solution = card.getByTestId('challenge-solution');
    await expect(solution).toBeVisible();
    expect((await solution.innerText()).trim().length).toBeGreaterThan(15);
  }

  return measured;
}

// ============================================================================
// Resilient Quiz Stepper & History/Compare Flow Helpers (Zero waitForTimeout)
// ============================================================================

export interface AnswerStepResult {
  usedNextButton: boolean;
}

export async function answerCurrentQuestion(
  page: Page,
  step: number,
  total: number,
  value: LikertValue,
  options: { method?: 'keyboard' | 'click'; forceNextClick?: boolean } = {},
): Promise<AnswerStepResult> {
  const method = options.method ?? 'keyboard';
  const counter = page.getByTestId('quiz-counter');
  const currentCounterPattern = new RegExp(`\\b${step}\\s+z\\s+${total}\\b`);
  await expect(counter).toHaveText(currentCounterPattern);

  if (method === 'keyboard') {
    await page.keyboard.press(String(value));
  } else {
    await page.getByTestId(`likert-option-${value}`).click();
  }

  const nextBtn = page.getByTestId('quiz-next-btn');

  if (step < total) {
    const nextCounterPattern = new RegExp(`\\b${step + 1}\\s+z\\s+${total}\\b`);
    if (options.forceNextClick) {
      if (await nextBtn.isVisible().catch(() => false)) {
        await expect(nextBtn).toBeEnabled();
        await nextBtn.click();
      }
      await expect(counter).toHaveText(nextCounterPattern);
      return { usedNextButton: true };
    }

    try {
      await expect(counter).toHaveText(nextCounterPattern, { timeout: 1200 });
      return { usedNextButton: false };
    } catch {
      if (await nextBtn.isVisible().catch(() => false)) {
        await expect(nextBtn).toBeEnabled();
        await nextBtn.click();
      }
      await expect(counter).toHaveText(nextCounterPattern);
      return { usedNextButton: true };
    }
  }

  // Final question (step === total): handle both auto-finish and explicit Finish button
  const reportView = page.getByTestId('report-view');
  if (options.forceNextClick) {
    if (await nextBtn.isVisible().catch(() => false)) {
      await expect(nextBtn).toBeEnabled();
      await nextBtn.click();
    }
    await expect(reportView).toBeVisible();
    return { usedNextButton: true };
  }

  try {
    await expect(reportView).toBeVisible({ timeout: 1500 });
    return { usedNextButton: false };
  } catch {
    if (await nextBtn.isVisible().catch(() => false)) {
      await expect(nextBtn).toBeEnabled();
      await nextBtn.click();
    }
    await expect(reportView).toBeVisible();
    return { usedNextButton: true };
  }
}

/**
 * Block-alternating quiz answer generator that avoids aliasing the 8-axis direct/reverse
 * round-robin stride. Produces varied scores spanning all 3 bands (low/balanced/high)
 * and guarantees large non-zero deltas across all 8 axes when inverted via
 * mutateExportedJsonForCompare(..., { invertAnswers: true }).
 */
export function variedQuizAnswer(zeroBased: number): LikertValue {
  const block = Math.floor(zeroBased / 8);
  const axis = zeroBased % 8;
  const base: readonly LikertValue[] = [5, 4, 4, 2, 5, 5, 2, 2];
  const value = base[axis]!;
  if (axis === 3 && block > 0) {
    return 3;
  }
  return block % 2 === 0 ? value : ((6 - value) as LikertValue);
}

export interface CompleteQuizOptions {
  mode: TestMode;
  answers: LikertValue | readonly LikertValue[] | ((zeroBasedIndex: number) => LikertValue);
  method?: 'keyboard' | 'click';
  reducedMotion?: boolean;
  startAtStep?: number;
  stopBeforeFinish?: boolean;
}

export async function completeQuiz(
  page: Page,
  options: CompleteQuizOptions,
): Promise<void> {
  const total = options.mode === 'quick' ? 32 : 64;
  const startStep = options.startAtStep ?? 1;
  const endStep = options.stopBeforeFinish ? total - 1 : total;

  if (options.reducedMotion) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  }

  let forceNextClick = false;
  for (let step = startStep; step <= endStep; step += 1) {
    const zeroBased = step - 1;
    let value: LikertValue;
    if (typeof options.answers === 'function') {
      value = options.answers(zeroBased);
    } else if (Array.isArray(options.answers)) {
      value = options.answers[zeroBased % options.answers.length] ?? 3;
    } else {
      value = options.answers as LikertValue;
    }

    const stepResult = await answerCurrentQuestion(page, step, total, value, {
      method: options.method ?? 'keyboard',
      forceNextClick,
    });
    if (stepResult.usedNextButton) {
      forceNextClick = true;
    }
  }
}

/**
 * Uploads a JSON backup on Landing and returns to Landing with History updated,
 * supporting both UX flows (stay on Landing OR auto-open imported report).
 */
export async function importJsonToHistory(
  page: Page,
  content: string | Record<string, unknown>,
  filename = 'mapa-mysli-zaloha.json',
): Promise<void> {
  const importInput = page.getByTestId('import-json-input');
  if ((await importInput.count()) === 0) {
    await page.getByTestId('brand-home-button').click();
    await expect(importInput).toBeAttached();
  }

  const historyItems = page.getByTestId('history-item');
  const beforeCount = await historyItems.count();

  await uploadJsonToImportInput(page, content, filename);

  await expect
    .poll(async () => {
      const onReport = await page.getByTestId('report-view').isVisible().catch(() => false);
      const afterCount = await historyItems.count().catch(() => 0);
      return onReport || afterCount > beforeCount;
    })
    .toBe(true);

  if (await page.getByTestId('report-view').isVisible().catch(() => false)) {
    await page.getByTestId('brand-home-button').click();
  }

  await expect(page.getByTestId('history-panel')).toBeVisible();
  await expect
    .poll(async () => historyItems.count())
    .toBeGreaterThan(beforeCount);
}

/**
 * Uploads a JSON backup and ensures its computed report is open in `report-view`,
 * supporting both auto-open and clicking the imported `history-item` on Landing.
 */
export async function importJsonAndOpenReport(
  page: Page,
  content: string | Record<string, unknown>,
  filename = 'mapa-mysli-zaloha.json',
  expectedLabel?: string,
): Promise<void> {
  const historyItems = page.getByTestId('history-item');
  const beforeCount = await historyItems.count();

  await uploadJsonToImportInput(page, content, filename);

  await expect
    .poll(async () => {
      const onReport = await page.getByTestId('report-view').isVisible().catch(() => false);
      const afterCount = await historyItems.count().catch(() => 0);
      return onReport || afterCount > beforeCount;
    })
    .toBe(true);

  if (await page.getByTestId('report-view').isVisible().catch(() => false)) {
    return;
  }

  const labeled = expectedLabel ? historyItems.filter({ hasText: expectedLabel }) : null;
  const targetItem =
    labeled && (await labeled.count()) > 0 ? labeled.first() : historyItems.first();
  await expect(targetItem).toBeVisible();

  const openButton = targetItem
    .locator('button')
    .filter({ hasText: /Zobrazit|Otevřít|Detail|Report/i })
    .first();
  if (await openButton.isVisible().catch(() => false)) {
    await openButton.click();
  } else {
    await targetItem.click();
  }

  await expect(page.getByTestId('report-view')).toBeVisible();
}

/**
 * Launches Compare View from Landing when >= 2 history items exist.
 * Handles both auto-enabled compare button and checkbox/toggle selection inside `history-item`.
 */
export async function selectTwoHistoryItemsAndCompare(page: Page): Promise<void> {
  await expect(page.getByTestId('history-panel')).toBeVisible();
  const items = page.getByTestId('history-item');
  const count = await items.count();
  expect(count, 'Need at least 2 history items to launch Compare View').toBeGreaterThanOrEqual(2);

  const compareBtn = page.getByTestId('compare-results-btn');
  await expect(compareBtn).toBeVisible();

  if (!(await compareBtn.isEnabled())) {
    for (let i = 0; i < 2; i += 1) {
      const item = items.nth(i);
      const checkbox = item.locator('input[type="checkbox"]').first();
      if (await checkbox.isVisible().catch(() => false)) {
        if (!(await checkbox.isChecked())) {
          await checkbox.check();
        }
        continue;
      }

      const toggleBtn = item
        .locator('[role="checkbox"], button[aria-pressed], button:has-text("Vybrat"), button:has-text("Porovnat")')
        .first();
      if (await toggleBtn.isVisible().catch(() => false)) {
        const pressed = await toggleBtn.getAttribute('aria-pressed');
        const checked = await toggleBtn.getAttribute('aria-checked');
        if (pressed !== 'true' && checked !== 'true') {
          await toggleBtn.click();
        }
        continue;
      }

      await item.click();
    }
  }

  await expect(compareBtn).toBeEnabled();
  await compareBtn.click();
  await expect(page.getByTestId('compare-view')).toBeVisible();
}
