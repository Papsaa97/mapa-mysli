import '@testing-library/jest-dom/vitest';
import { StrictMode } from 'react';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../src/App';
import { CompareView } from '../../src/components/compare/CompareView';
import { AudioReportPlayer } from '../../src/components/report/AudioReportPlayer';
import { ExportToolbar } from '../../src/components/report/ExportToolbar';
import { ReportView } from '../../src/components/report/ReportView';
import {
  AXES,
  getDemoAnswers,
  getQuestionsForMode,
} from '../../src/data/questions';
import { buildMindMapReport } from '../../src/engine/archetypes';
import { formatReportForTts } from '../../src/engine/ttsFormatter';
import {
  selectBestCzechVoice,
  useSpeechSynthesis,
} from '../../src/hooks/useSpeechSynthesis';
import {
  AXIS_IDS,
  type AnswerMap,
  type LikertValue,
  type MindMapReport,
} from '../../src/types/mindMap';
import { exportReportToJson } from '../../src/utils/export';

interface MockUtterance {
  text: string;
  lang: string;
  rate: number;
  voice: SpeechSynthesisVoice | null;
  onstart: ((ev: Event) => void) | null;
  onend: ((ev: Event) => void) | null;
  onerror: ((ev: SpeechSynthesisErrorEvent) => void) | null;
}

interface SpeechMockController {
  utterances: MockUtterance[];
  speakCalls: MockUtterance[];
  cancelMock: ReturnType<typeof vi.fn>;
  pauseMock: ReturnType<typeof vi.fn>;
  resumeMock: ReturnType<typeof vi.fn>;
  setVoices: (nextVoices: SpeechSynthesisVoice[]) => void;
  dispatchVoicesChanged: () => void;
  restore: () => void;
}

function makeVoice(
  overrides: Partial<SpeechSynthesisVoice> & { name: string; lang: string },
): SpeechSynthesisVoice {
  return {
    default: false,
    localService: true,
    voiceURI: overrides.name,
    ...overrides,
  };
}

function installSpeechMock(options?: {
  voices?: SpeechSynthesisVoice[];
  emitCanceledErrorOnCancel?: boolean;
  deferOnStart?: boolean;
}): SpeechMockController {
  const originalSynthDesc = Object.getOwnPropertyDescriptor(
    window,
    'speechSynthesis',
  );
  const originalUtteranceDesc = Object.getOwnPropertyDescriptor(
    window,
    'SpeechSynthesisUtterance',
  );

  let currentVoices: SpeechSynthesisVoice[] = options?.voices ?? [];
  const listeners = new Set<() => void>();
  const utterances: MockUtterance[] = [];
  const speakCalls: MockUtterance[] = [];
  let activeUtterance: MockUtterance | null = null;

  class MockSpeechSynthesisUtterance implements MockUtterance {
    text: string;
    lang = '';
    rate = 1;
    voice: SpeechSynthesisVoice | null = null;
    onstart: ((ev: Event) => void) | null = null;
    onend: ((ev: Event) => void) | null = null;
    onerror: ((ev: SpeechSynthesisErrorEvent) => void) | null = null;

    constructor(text = '') {
      this.text = text;
      utterances.push(this);
    }
  }

  const cancelMock = vi.fn(() => {
    const previous = activeUtterance;
    activeUtterance = null;
    if (options?.emitCanceledErrorOnCancel && previous?.onerror) {
      previous.onerror({ error: 'canceled' } as SpeechSynthesisErrorEvent);
    }
  });
  const pauseMock = vi.fn();
  const resumeMock = vi.fn();

  const synthMock = {
    getVoices: vi.fn(() => currentVoices),
    speak: vi.fn((utterance: MockUtterance) => {
      speakCalls.push(utterance);
      activeUtterance = utterance;
      if (!options?.deferOnStart) {
        utterance.onstart?.(new Event('start'));
      }
    }),
    cancel: cancelMock,
    pause: pauseMock,
    resume: resumeMock,
    addEventListener: vi.fn((type: string, cb: () => void) => {
      if (type === 'voiceschanged') {
        listeners.add(cb);
      }
    }),
    removeEventListener: vi.fn((type: string, cb: () => void) => {
      if (type === 'voiceschanged') {
        listeners.delete(cb);
      }
    }),
    onvoiceschanged: null as (() => void) | null,
  };

  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    writable: true,
    value: synthMock,
  });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    writable: true,
    value: MockSpeechSynthesisUtterance,
  });

  const dispatchVoicesChanged = () => {
    for (const cb of Array.from(listeners)) {
      cb();
    }
    if (typeof synthMock.onvoiceschanged === 'function') {
      synthMock.onvoiceschanged();
    }
  };

  const restore = () => {
    if (originalSynthDesc) {
      Object.defineProperty(window, 'speechSynthesis', originalSynthDesc);
    } else {
      delete (window as unknown as Record<string, unknown>).speechSynthesis;
    }
    if (originalUtteranceDesc) {
      Object.defineProperty(
        window,
        'SpeechSynthesisUtterance',
        originalUtteranceDesc,
      );
    } else {
      delete (window as unknown as Record<string, unknown>)
        .SpeechSynthesisUtterance;
    }
  };

  return {
    utterances,
    speakCalls,
    cancelMock,
    pauseMock,
    resumeMock,
    setVoices: (nextVoices) => {
      currentVoices = nextVoices;
    },
    dispatchVoicesChanged,
    restore,
  };
}

function removeSpeechSynthesis(): () => void {
  const originalSynthDesc = Object.getOwnPropertyDescriptor(
    window,
    'speechSynthesis',
  );
  const originalUtteranceDesc = Object.getOwnPropertyDescriptor(
    window,
    'SpeechSynthesisUtterance',
  );

  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    writable: true,
    value: undefined,
  });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true,
    writable: true,
    value: undefined,
  });

  return () => {
    if (originalSynthDesc) {
      Object.defineProperty(window, 'speechSynthesis', originalSynthDesc);
    } else {
      delete (window as unknown as Record<string, unknown>).speechSynthesis;
    }
    if (originalUtteranceDesc) {
      Object.defineProperty(
        window,
        'SpeechSynthesisUtterance',
        originalUtteranceDesc,
      );
    } else {
      delete (window as unknown as Record<string, unknown>)
        .SpeechSynthesisUtterance;
    }
  };
}

function buildExtremeAnswers(mode: 'quick' | 'deep', high: boolean): AnswerMap {
  const answers: AnswerMap = {};
  for (const question of getQuestionsForMode(mode)) {
    const targetHigh: LikertValue = question.reverse ? 1 : 5;
    const targetLow: LikertValue = question.reverse ? 5 : 1;
    answers[question.id] = high ? targetHigh : targetLow;
  }
  return answers;
}

describe('M4 Report Dashboard, Interactive SVG Radar, TTS Player, Compare & App Wiring', () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;
  let consoleWarnSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.className = '';
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.localStorage.clear();
    document.documentElement.className = '';
    expect(consoleErrorSpy).not.toHaveBeenCalled();
    expect(consoleWarnSpy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  describe('1. ReportView (Demo, Non-Demo, Radar, Bipolar Bars, Deep-Dive, Contrasts, Strengths & Challenges)', () => {
    it('renders the full Demo report through the real engine with interactive radar, L+R=100 bars, 24 open bands, contrasts, and 3+3 priorities/challenges', () => {
      const demoReport = buildMindMapReport(getDemoAnswers('deep'), {
        mode: 'deep',
        isDemo: true,
        completedAt: new Date('2026-12-26T10:30:00.000Z'),
      });
      const onNewTest = vi.fn();

      render(<ReportView report={demoReport} onNewTest={onNewTest} />);

      expect(screen.getByTestId('report-view')).toBeInTheDocument();
      expect(screen.getByTestId('archetype-hero')).toBeInTheDocument();
      expect(screen.getByTestId('archetype-name')).toHaveTextContent(
        demoReport.synthesis.archetypeMatch.primary.name,
      );
      expect(screen.getByTestId('demo-badge')).toHaveTextContent(
        'Ukázkový profil',
      );

      // Radar chart interactive vertices + default Axis 1 honesty readout
      expect(screen.getByTestId('radar-chart')).toBeInTheDocument();
      const readout = screen.getByTestId('radar-readout');
      expect(readout).toHaveTextContent('Poctivost a pokora');
      expect(readout).toHaveTextContent('72');
      expect(readout).toHaveTextContent(/Přímý a férový \(72\s*%\)/);

      // Click / focus / Enter / Space / ArrowRight update radar readout
      const opennessVertex = screen.getByTestId('radar-vertex-openness');
      fireEvent.click(opennessVertex);
      expect(readout).toHaveTextContent('Otevřenost a zvídavost');
      expect(readout).toHaveTextContent('84');
      expect(opennessVertex).toHaveAttribute('aria-pressed', 'true');

      const cognitiveVertex = screen.getByTestId('radar-vertex-cognitiveStyle');
      fireEvent.focus(cognitiveVertex);
      fireEvent.keyDown(cognitiveVertex, { key: 'Enter' });
      expect(readout).toHaveTextContent('Kognitivní styl');
      expect(readout).toHaveTextContent('22');

      fireEvent.keyDown(cognitiveVertex, { key: 'ArrowRight' });
      expect(readout).toHaveTextContent('Tempo a vztah k riziku');

      // All 8 bipolar bars with exact L + R = 100, including Demo's <18% openness left segment (16%)
      for (const axisScore of demoReport.scoring.axes) {
        const bar = screen.getByTestId(`bipolar-bar-${axisScore.axisId}`);
        const left = Number(bar.getAttribute('data-left-percent'));
        const right = Number(bar.getAttribute('data-right-percent'));
        expect(left).toBe(axisScore.leftPercent);
        expect(right).toBe(axisScore.rightPercent);
        expect(left + right).toBe(100);
      }

      // Openness left segment is 16% (<18%) -> only shown in external pill (1 occurrence), not inside bar track
      const opennessBar = screen.getByTestId('bipolar-bar-openness');
      expect(within(opennessBar).getAllByText('16 %')).toHaveLength(1);
      expect(within(opennessBar).getAllByText('84 %')).toHaveLength(2);

      // All 8x3 = 24 deep-dive band panels visible simultaneously (8 active, 16 inactive)
      let activeBandCount = 0;
      let totalBandCount = 0;
      for (const axis of AXES) {
        expect(
          screen.getByTestId(`axis-deep-dive-${axis.id}`),
        ).toBeInTheDocument();
        for (const level of ['low', 'balanced', 'high'] as const) {
          const bandEl = screen.getByTestId(`axis-band-${axis.id}-${level}`);
          expect(bandEl).toBeVisible();
          totalBandCount += 1;
          if (bandEl.getAttribute('data-active') === 'true') {
            activeBandCount += 1;
          }
        }
      }
      expect(totalBandCount).toBe(24);
      expect(activeBandCount).toBe(8);

      // Contrasts: 2-3 cards
      const contrastsSection = screen.getByTestId('contrasts-section');
      const contrastCards =
        within(contrastsSection).getAllByTestId('contrast-card');
      expect(contrastCards.length).toBeGreaterThanOrEqual(2);
      expect(contrastCards.length).toBeLessThanOrEqual(3);

      // Exact 3 strengths + 3 challenges each paired with a visible solution
      const strengthCards = within(
        screen.getByTestId('strengths-section'),
      ).getAllByTestId('strength-card');
      expect(strengthCards).toHaveLength(3);

      const challengesSection = screen.getByTestId('challenges-section');
      const challengeCards =
        within(challengesSection).getAllByTestId('challenge-card');
      const challengeSolutions =
        within(challengesSection).getAllByTestId('challenge-solution');
      expect(challengeCards).toHaveLength(3);
      expect(challengeSolutions).toHaveLength(3);
      for (const card of challengeCards) {
        expect(
          within(card).getByTestId('challenge-solution'),
        ).toBeVisible();
      }
    });

    it('omits demo-badge on non-demo reports and handles 0%/100% bipolar bar extremes cleanly', () => {
      const extremeReport = buildMindMapReport(
        buildExtremeAnswers('quick', true),
        {
          mode: 'quick',
          isDemo: false,
          completedAt: new Date('invalid-date'),
        },
      );

      render(<ReportView report={extremeReport} onNewTest={vi.fn()} />);

      expect(screen.queryByTestId('demo-badge')).not.toBeInTheDocument();

      // Axis 1 honesty has highScorePole='left' -> 100% left / 0% right
      const honestyBar = screen.getByTestId('bipolar-bar-honesty');
      expect(honestyBar).toHaveAttribute('data-left-percent', '100');
      expect(honestyBar).toHaveAttribute('data-right-percent', '0');
      expect(within(honestyBar).getAllByText('0 %')).toHaveLength(1);
      expect(within(honestyBar).getAllByText('100 %')).toHaveLength(2);

      // Axis 5 conscientiousness has highScorePole='right' -> 0% left / 100% right
      const consBar = screen.getByTestId('bipolar-bar-conscientiousness');
      expect(consBar).toHaveAttribute('data-left-percent', '0');
      expect(consBar).toHaveAttribute('data-right-percent', '100');
      expect(within(consBar).getAllByText('0 %')).toHaveLength(1);
    });

    it('renders explicit SVG focus ring when focusing default active radar vertex and removes it on blur (D6), and uses Czech NBSP before % in all deep-dive band ranges (D8)', () => {
      const demoReport = buildMindMapReport(getDemoAnswers('deep'), {
        mode: 'deep',
        isDemo: true,
      });

      const { container } = render(
        <ReportView report={demoReport} onNewTest={vi.fn()} />,
      );

      // D6: focusing default active honesty vertex mounts [data-focus-ring="true"], blurring removes it
      const honestyVertex = screen.getByTestId('radar-vertex-honesty');
      expect(container.querySelector('[data-focus-ring="true"]')).toBeNull();

      fireEvent.focus(honestyVertex);
      const focusRing = container.querySelector('[data-focus-ring="true"]');
      expect(focusRing).not.toBeNull();
      expect(focusRing?.tagName.toLowerCase()).toBe('circle');
      expect(honestyVertex).toHaveClass('cursor-pointer', 'focus:outline-none');

      fireEvent.blur(honestyVertex);
      expect(container.querySelector('[data-focus-ring="true"]')).toBeNull();

      // D8: band range headings use Czech non-breaking space (\u00A0) before %
      const lowBand = screen.getByTestId('axis-band-honesty-low');
      const balancedBand = screen.getByTestId('axis-band-honesty-balanced');
      const highBand = screen.getByTestId('axis-band-honesty-high');
      expect(lowBand.textContent).toContain('0–39\u00A0%');
      expect(balancedBand.textContent).toContain('40–60\u00A0%');
      expect(highBand.textContent).toContain('61–100\u00A0%');
      expect(lowBand.textContent).not.toContain('0–39 %');
      expect(balancedBand.textContent).not.toContain('40–60 %');
      expect(highBand.textContent).not.toContain('61–100 %');
    });

    it('distinguishes pointer click from keyboard focus on RadarChart vertices (G2) and keeps the report nav sticky in a single scrollable row (G3)', () => {
      const demoReport = buildMindMapReport(getDemoAnswers('deep'), {
        mode: 'deep',
        isDemo: true,
      });

      const { container } = render(
        <ReportView report={demoReport} onNewTest={vi.fn()} />,
      );

      // G3: report anchor nav only sticks at md (768px+), avoiding 2-row overlap at 640px
      const reportNav = screen.getByRole('navigation', {
        name: 'Navigace v reportu',
      });
      expect(reportNav).toHaveClass('sticky', 'overflow-x-auto');
      expect(reportNav).not.toHaveClass('sm:sticky');

      const readout = screen.getByTestId('radar-readout');
      const opennessVertex = screen.getByTestId('radar-vertex-openness');
      const extraversionVertex = screen.getByTestId('radar-vertex-extraversion');
      const agreeablenessVertex = screen.getByTestId('radar-vertex-agreeableness');
      const riskVertex = screen.getByTestId('radar-vertex-riskAppetite');
      const honestyVertex = screen.getByTestId('radar-vertex-honesty');

      // G2: Pointer click (pointerDown + focus + click) updates readout with 0 keyboard focus rings
      fireEvent.pointerDown(opennessVertex);
      fireEvent.focus(opennessVertex);
      fireEvent.click(opennessVertex);
      expect(readout).toHaveTextContent('Otevřenost a zvídavost');
      expect(container.querySelectorAll('[data-focus-ring="true"]')).toHaveLength(0);

      // D14: Sequential pointer click on a second vertex (pointerDown -> blur previous -> focus -> click) keeps 0 focus rings
      fireEvent.pointerDown(extraversionVertex);
      fireEvent.blur(opennessVertex);
      fireEvent.focus(extraversionVertex);
      fireEvent.click(extraversionVertex);
      expect(readout).toHaveTextContent('Extraverze a energie');
      expect(container.querySelectorAll('[data-focus-ring="true"]')).toHaveLength(0);

      // Keyboard ArrowRight immediately after pointer click renders [data-focus-ring="true"]
      fireEvent.keyDown(extraversionVertex, { key: 'ArrowRight' });
      expect(readout).toHaveTextContent('Přívětivost v konfliktu');
      expect(container.querySelectorAll('[data-focus-ring="true"]')).toHaveLength(1);

      // D14: Pointer click on another vertex while agreeableness holds keyboard focus clears focus ring cleanly
      fireEvent.pointerDown(riskVertex);
      fireEvent.blur(agreeablenessVertex);
      fireEvent.focus(riskVertex);
      fireEvent.click(riskVertex);
      expect(readout).toHaveTextContent('Tempo a vztah k riziku');
      expect(container.querySelectorAll('[data-focus-ring="true"]')).toHaveLength(0);

      // Direct keyboard focus on honesty vertex renders [data-focus-ring="true"]
      fireEvent.blur(riskVertex);
      expect(container.querySelectorAll('[data-focus-ring="true"]')).toHaveLength(0);

      fireEvent.focus(honestyVertex);
      expect(container.querySelectorAll('[data-focus-ring="true"]')).toHaveLength(1);
    });

    it('falls back to window.scrollTo(0, 0) in ReportView Zpět nahoru when smooth ScrollToOptions throws (D13)', () => {
      const demoReport = buildMindMapReport(getDemoAnswers('deep'), {
        mode: 'deep',
        isDemo: true,
      });

      const scrollToSpy = vi
        .spyOn(window, 'scrollTo')
        .mockImplementation((arg1: unknown) => {
          if (typeof arg1 === 'object' && arg1 !== null) {
            throw new TypeError('ScrollToOptions not supported');
          }
        });

      render(<ReportView report={demoReport} onNewTest={vi.fn()} />);

      const backToTopBtn = screen.getByRole('button', { name: /Zpět nahoru/i });
      fireEvent.click(backToTopBtn);

      expect(scrollToSpy).toHaveBeenCalledTimes(2);
      expect(scrollToSpy).toHaveBeenNthCalledWith(1, {
        top: 0,
        behavior: 'smooth',
      });
      expect(scrollToSpy).toHaveBeenNthCalledWith(2, 0, 0);
    });
  });

  describe('2. useSpeechSynthesis & AudioReportPlayer', () => {
    it('selects cs-CZ voice over en-US default distractor and returns null when no Czech voice exists', () => {
      const enDefault = makeVoice({
        name: 'Samantha',
        lang: 'en-US',
        default: true,
        localService: true,
      });
      const csRemote = makeVoice({
        name: 'Google čeština',
        lang: 'cs-CZ',
        localService: false,
      });
      const csLocal = makeVoice({
        name: 'Zuzana',
        lang: 'cs_CZ',
        localService: true,
      });

      expect(selectBestCzechVoice([enDefault, csRemote, csLocal])).toBe(
        csLocal,
      );
      expect(selectBestCzechVoice([enDefault])).toBeNull();
      expect(
        selectBestCzechVoice([
          enDefault,
          makeVoice({ name: 'Czech Synthetic', lang: 'und' }),
        ])?.name,
      ).toBe('Czech Synthetic');
    });

    it('handles delayed voiceschanged, Play/Pause/Resume/Stop, mid-playback speed switch without canceled-error clobber, paragraph advancement, and StrictMode unmount cleanup', () => {
      const enDefault = makeVoice({
        name: 'Alex',
        lang: 'en-US',
        default: true,
      });
      const csVoice = makeVoice({
        name: 'Jakub',
        lang: 'cs-CZ',
        localService: true,
      });

      const speech = installSpeechMock({
        voices: [],
        emitCanceledErrorOnCancel: true,
      });

      try {
        const report = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          isDemo: true,
        });

        render(<AudioReportPlayer report={report} />);

        // Empty voices initially -> fallback notice visible, Play disabled
        expect(screen.getByTestId('tts-fallback-notice')).toBeInTheDocument();
        expect(screen.getByTestId('tts-play-btn')).toBeDisabled();

        // Delayed voiceschanged arrives with en-US default + cs-CZ voice
        act(() => {
          speech.setVoices([enDefault, csVoice]);
          speech.dispatchVoicesChanged();
        });

        expect(
          screen.queryByTestId('tts-fallback-notice'),
        ).not.toBeInTheDocument();
        expect(screen.getByTestId('tts-play-btn')).toBeEnabled();

        // Play starts paragraph 0 with cs-CZ voice (not en-US!)
        fireEvent.click(screen.getByTestId('tts-play-btn'));
        expect(speech.speakCalls).toHaveLength(1);
        expect(speech.speakCalls[0]?.voice).toBe(csVoice);
        expect(speech.speakCalls[0]?.lang).toBe('cs-CZ');
        expect(speech.speakCalls[0]?.rate).toBe(1);
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // Advance paragraph via onend -> paragraph 1 becomes speaking
        act(() => {
          speech.speakCalls[0]?.onend?.(new Event('end'));
        });
        expect(speech.speakCalls).toHaveLength(2);
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'false',
        );
        expect(screen.getByTestId('tts-paragraph-1')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // Switch speed mid-playback (1.25x): cancel emits 'canceled' error synchronously,
        // generation token prevents clobbering and restarts paragraph 1 at 1.25x cleanly
        fireEvent.click(screen.getByTestId('tts-speed-1.25'));
        expect(screen.getByTestId('tts-speed-1.25')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        expect(speech.speakCalls).toHaveLength(3);
        expect(speech.speakCalls[2]?.rate).toBe(1.25);
        expect(screen.getByTestId('tts-paragraph-1')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // Pause -> keeps active paragraph highlighted
        fireEvent.click(screen.getByTestId('tts-pause-btn'));
        expect(speech.pauseMock).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('tts-pause-btn')).toHaveAttribute(
          'aria-pressed',
          'true',
        );
        expect(screen.getByTestId('tts-paragraph-1')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // Change speed while paused (1.5x) then resume via Play button -> restarts paragraph 1 at 1.5x
        fireEvent.click(screen.getByTestId('tts-speed-1.5'));
        fireEvent.click(screen.getByTestId('tts-play-btn'));
        expect(speech.speakCalls).toHaveLength(4);
        expect(speech.speakCalls[3]?.rate).toBe(1.5);
        expect(screen.getByTestId('tts-paragraph-1')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // Stop resets cleanly
        fireEvent.click(screen.getByTestId('tts-stop-btn'));
        expect(screen.getByTestId('tts-paragraph-1')).toHaveAttribute(
          'data-speaking',
          'false',
        );
        expect(screen.getByTestId('tts-stop-btn')).toBeDisabled();

        // Verify StrictMode hook mount/play/unmount cleanup cancels cleanly
        const paragraphs = formatReportForTts(report).paragraphs;
        const cancelBeforeStrict = speech.cancelMock.mock.calls.length;
        const { result, unmount } = renderHook(
          () => useSpeechSynthesis(paragraphs),
          { wrapper: StrictMode },
        );
        expect(result.current.hasCzechVoice).toBe(true);
        // Idle mount under StrictMode does not spuriously cancel
        expect(speech.cancelMock.mock.calls.length).toBe(cancelBeforeStrict);

        act(() => {
          result.current.play();
        });
        const cancelBeforeUnmount = speech.cancelMock.mock.calls.length;
        unmount();
        expect(speech.cancelMock.mock.calls.length).toBeGreaterThan(
          cancelBeforeUnmount,
        );
      } finally {
        speech.restore();
      }
    });

    it('gracefully falls back when speechSynthesis is unsupported while keeping clean TTS copy functional', async () => {
      const restoreSpeech = removeSpeechSynthesis();
      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      const originalClipboardDesc = Object.getOwnPropertyDescriptor(
        navigator,
        'clipboard',
      );
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: writeTextMock },
      });

      try {
        const report = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          isDemo: true,
        });
        render(<AudioReportPlayer report={report} />);

        expect(screen.getByTestId('tts-fallback-notice')).toBeInTheDocument();
        expect(screen.getByTestId('tts-play-btn')).toBeDisabled();

        const copyBtn = screen.getByTestId('tts-copy-btn');
        expect(copyBtn).toBeEnabled();
        expect(copyBtn).toHaveTextContent('Zkopírovat text');

        fireEvent.click(copyBtn);

        await waitFor(() => {
          expect(screen.getByTestId('tts-copy-feedback')).toBeInTheDocument();
        });

        expect(writeTextMock).toHaveBeenCalledTimes(1);
        const copiedText = writeTextMock.mock.calls[0]?.[0] as string;
        expect(copiedText.length).toBeGreaterThan(100);
        expect(copiedText).not.toMatch(/[#*%()]/);
      } finally {
        restoreSpeech();
        if (originalClipboardDesc) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDesc);
        } else {
          delete (navigator as unknown as Record<string, unknown>).clipboard;
        }
      }
    });

    it('cancels active speech and resets state when switching report mid-playback between reports with identical score digit-widths or identical answers', () => {
      const csVoice = makeVoice({
        name: 'Zuzana',
        lang: 'cs-CZ',
        localService: true,
      });
      const speech = installSpeechMock({
        voices: [csVoice],
        emitCanceledErrorOnCancel: true,
      });

      try {
        const baseAnswers = getDemoAnswers('deep');
        const reportA = buildMindMapReport(baseAnswers, {
          mode: 'deep',
          id: 'report-A',
          isDemo: false,
        });
        const reportB = buildMindMapReport(
          { ...baseAnswers, q01: 3 },
          {
            mode: 'deep',
            id: 'report-B',
            isDemo: false,
          },
        );
        const reportC = buildMindMapReport(
          { ...baseAnswers, q01: 5 },
          {
            mode: 'deep',
            id: 'report-C',
            isDemo: false,
          },
        );
        const reportBSameAnswersNewId = buildMindMapReport(
          { ...baseAnswers, q01: 3 },
          {
            mode: 'deep',
            id: 'report-B-clone',
            isDemo: false,
          },
        );

        // Confirm exact score digit-width pairs: 72%/28% vs 69%/31% and 75%/25%
        expect(reportA.scoring.axes[0]?.leftPercent).toBe(72);
        expect(reportA.scoring.axes[0]?.rightPercent).toBe(28);
        expect(reportB.scoring.axes[0]?.leftPercent).toBe(69);
        expect(reportB.scoring.axes[0]?.rightPercent).toBe(31);
        expect(reportC.scoring.axes[0]?.leftPercent).toBe(75);
        expect(reportC.scoring.axes[0]?.rightPercent).toBe(25);

        const ttsA = formatReportForTts(reportA);
        const ttsB = formatReportForTts(reportB);
        const ttsC = formatReportForTts(reportC);
        expect(ttsA.fullText).not.toBe(ttsB.fullText);
        expect(ttsA.fullText).not.toBe(ttsC.fullText);
        // Verify reportA & reportC have 100% colliding id:length on every paragraph (exact legacy key collision)
        expect(ttsA.paragraphs.map((p) => `${p.id}:${p.text.length}`)).toEqual(
          ttsC.paragraphs.map((p) => `${p.id}:${p.text.length}`),
        );

        // 1. Component-level test: switch reportA (72%/28%) -> reportB (69%/31%) mid-playback
        const { rerender } = render(<AudioReportPlayer report={reportA} />);
        fireEvent.click(screen.getByTestId('tts-play-btn'));
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'true',
        );
        expect(screen.getByTestId('tts-stop-btn')).toBeEnabled();

        const cancelBeforeSwitch = speech.cancelMock.mock.calls.length;
        rerender(<AudioReportPlayer report={reportB} />);

        expect(speech.cancelMock.mock.calls.length).toBeGreaterThan(
          cancelBeforeSwitch,
        );
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'false',
        );
        expect(screen.getByTestId('tts-stop-btn')).toBeDisabled();
        expect(screen.getByTestId('tts-play-btn')).toBeEnabled();

        // 2. Also verify identical answers with different report.id still resets playback
        fireEvent.click(screen.getByTestId('tts-play-btn'));
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'true',
        );
        const cancelBeforeIdSwitch = speech.cancelMock.mock.calls.length;
        rerender(<AudioReportPlayer report={reportBSameAnswersNewId} />);

        expect(speech.cancelMock.mock.calls.length).toBeGreaterThan(
          cancelBeforeIdSwitch,
        );
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'false',
        );
        expect(screen.getByTestId('tts-stop-btn')).toBeDisabled();

        // 3. Hook-level verification WITHOUT resetKey on 100% id:length-colliding reports (reportA vs reportC)
        const { result, rerender: rerenderHook } = renderHook(
          ({ paragraphs, resetKey }) =>
            useSpeechSynthesis(paragraphs, resetKey),
          {
            initialProps: {
              paragraphs: ttsA.paragraphs,
              resetKey: undefined as string | undefined,
            },
          },
        );
        act(() => {
          result.current.play();
        });
        expect(result.current.status).toBe('playing');
        expect(result.current.activeParagraphIndex).toBe(0);

        const cancelBeforeHookSwitch = speech.cancelMock.mock.calls.length;
        rerenderHook({ paragraphs: ttsC.paragraphs, resetKey: undefined });

        expect(speech.cancelMock.mock.calls.length).toBeGreaterThan(
          cancelBeforeHookSwitch,
        );
        expect(result.current.status).toBe('idle');
        expect(result.current.activeParagraphIndex).toBeNull();
      } finally {
        speech.restore();
      }
    });

    it('handles throwing synth.addEventListener and throwing synth.onvoiceschanged getter without uncaught exceptions or console noise', () => {
      const originalSynthDesc = Object.getOwnPropertyDescriptor(
        window,
        'speechSynthesis',
      );
      const originalUtteranceDesc = Object.getOwnPropertyDescriptor(
        window,
        'SpeechSynthesisUtterance',
      );

      class StubUtterance {
        text: string;
        constructor(text = '') {
          this.text = text;
        }
      }

      const paragraphs = formatReportForTts(
        buildMindMapReport(getDemoAnswers('quick'), {
          mode: 'quick',
          isDemo: true,
        }),
      ).paragraphs;

      try {
        Object.defineProperty(window, 'SpeechSynthesisUtterance', {
          configurable: true,
          writable: true,
          value: StubUtterance,
        });

        // Case A: addEventListener throws synchronously on mount
        Object.defineProperty(window, 'speechSynthesis', {
          configurable: true,
          writable: true,
          value: {
            getVoices: vi.fn(() => []),
            speak: vi.fn(),
            cancel: vi.fn(),
            addEventListener: vi.fn(() => {
              throw new Error('addEventListener boom');
            }),
            removeEventListener: vi.fn(),
          },
        });

        const hookA = renderHook(() => useSpeechSynthesis(paragraphs));
        expect(hookA.result.current.isSupported).toBe(true);
        expect(() => hookA.unmount()).not.toThrow();

        // Case B: no addEventListener, and onvoiceschanged getter throws on mount
        const synthWithThrowingGetter: Record<string, unknown> = {
          getVoices: vi.fn(() => []),
          speak: vi.fn(),
          cancel: vi.fn(),
        };
        Object.defineProperty(synthWithThrowingGetter, 'onvoiceschanged', {
          configurable: true,
          enumerable: true,
          get() {
            throw new Error('onvoiceschanged getter boom');
          },
          set() {
            throw new Error('onvoiceschanged setter boom');
          },
        });
        Object.defineProperty(window, 'speechSynthesis', {
          configurable: true,
          writable: true,
          value: synthWithThrowingGetter,
        });

        const hookB = renderHook(() => useSpeechSynthesis(paragraphs));
        expect(hookB.result.current.isSupported).toBe(true);
        expect(() => hookB.unmount()).not.toThrow();
      } finally {
        if (originalSynthDesc) {
          Object.defineProperty(window, 'speechSynthesis', originalSynthDesc);
        } else {
          delete (window as unknown as Record<string, unknown>).speechSynthesis;
        }
        if (originalUtteranceDesc) {
          Object.defineProperty(
            window,
            'SpeechSynthesisUtterance',
            originalUtteranceDesc,
          );
        } else {
          delete (window as unknown as Record<string, unknown>)
            .SpeechSynthesisUtterance;
        }
      }
    });

    it('renders alert role and danger styling (not success icon/styling) when clipboard copy fails, and clears feedback on report switch', async () => {
      const restoreSpeech = removeSpeechSynthesis();
      const writeTextMock = vi
        .fn()
        .mockRejectedValue(new Error('Clipboard denied'));
      const originalClipboardDesc = Object.getOwnPropertyDescriptor(
        navigator,
        'clipboard',
      );
      const originalExecCommandDesc = Object.getOwnPropertyDescriptor(
        document,
        'execCommand',
      );

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: writeTextMock },
      });
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        writable: true,
        value: vi.fn(() => false),
      });

      try {
        const reportA = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          id: 'copy-fail-A',
          isDemo: true,
        });
        const reportB = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          id: 'copy-fail-B',
          isDemo: true,
        });

        const { rerender } = render(<AudioReportPlayer report={reportA} />);
        const copyBtn = screen.getByTestId('tts-copy-btn');
        fireEvent.click(copyBtn);

        const feedback = await screen.findByTestId('tts-copy-feedback');
        expect(feedback).toHaveAttribute('role', 'alert');
        expect(feedback).toHaveTextContent(
          'Nepodařilo se zkopírovat text do schránky. Zkuste to prosím znovu.',
        );
        expect(feedback.className).toContain('--danger-border');
        expect(feedback.className).toContain('--danger-soft');
        expect(feedback.className).toContain('--danger');
        expect(feedback.className).not.toContain('--accent-soft');
        expect(feedback.className).not.toContain('--accent-primary');

        // Button must keep Copy icon and NOT render Check icon on error
        expect(copyBtn.querySelector('.lucide-check')).toBeNull();
        expect(copyBtn.querySelector('.lucide-copy')).not.toBeNull();

        // Switching to another report clears stale copy feedback
        rerender(<AudioReportPlayer report={reportB} />);
        expect(
          screen.queryByTestId('tts-copy-feedback'),
        ).not.toBeInTheDocument();
      } finally {
        restoreSpeech();
        if (originalClipboardDesc) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDesc);
        } else {
          delete (navigator as unknown as Record<string, unknown>).clipboard;
        }
        if (originalExecCommandDesc) {
          Object.defineProperty(
            document,
            'execCommand',
            originalExecCommandDesc,
          );
        } else {
          delete (document as unknown as Record<string, unknown>).execCommand;
        }
      }
    });

    it('keeps playing on internal setRate canceled error, but resets to idle and re-enables Play on external interrupted/canceled onerror for active utterance (D1)', () => {
      const csVoice = makeVoice({
        name: 'Zuzana',
        lang: 'cs-CZ',
        localService: true,
      });
      const speech = installSpeechMock({
        voices: [csVoice],
        emitCanceledErrorOnCancel: true,
      });

      try {
        const report = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          isDemo: true,
        });
        render(<AudioReportPlayer report={report} />);

        const playBtn = screen.getByTestId('tts-play-btn');
        const stopBtn = screen.getByTestId('tts-stop-btn');

        // Start playback
        fireEvent.click(playBtn);
        expect(playBtn).toBeDisabled();
        expect(stopBtn).toBeEnabled();
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // (a) Internal mid-playback setRate triggers synth.cancel() which fires 'canceled' synchronously
        // on the OLD generation token -> must keep playing cleanly at the new rate
        fireEvent.click(screen.getByTestId('tts-speed-1.25'));
        expect(playBtn).toBeDisabled();
        expect(speech.speakCalls.at(-1)?.rate).toBe(1.25);
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'true',
        );

        // (b) External 'interrupted' error on the ACTIVE utterance resets to idle & re-enables Play
        act(() => {
          speech.speakCalls
            .at(-1)
            ?.onerror?.({ error: 'interrupted' } as SpeechSynthesisErrorEvent);
        });
        expect(playBtn).toBeEnabled();
        expect(stopBtn).toBeDisabled();
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'false',
        );

        // (c) Restart and verify external 'canceled' error on ACTIVE utterance also resets cleanly
        fireEvent.click(playBtn);
        expect(playBtn).toBeDisabled();
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'true',
        );
        act(() => {
          speech.speakCalls
            .at(-1)
            ?.onerror?.({ error: 'canceled' } as SpeechSynthesisErrorEvent);
        });
        expect(playBtn).toBeEnabled();
        expect(stopBtn).toBeDisabled();
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'false',
        );
      } finally {
        speech.restore();
      }
    });

    it('cleans up temporary fallback textarea in finally when navigator.clipboard is undefined and document.execCommand throws synchronously (D2)', async () => {
      const restoreSpeech = removeSpeechSynthesis();
      const originalClipboardDesc = Object.getOwnPropertyDescriptor(
        navigator,
        'clipboard',
      );
      const originalExecCommandDesc = Object.getOwnPropertyDescriptor(
        document,
        'execCommand',
      );

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: undefined,
      });
      const throwingExecCommand = vi.fn(() => {
        throw new Error('execCommand crashed synchronously');
      });
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        writable: true,
        value: throwingExecCommand,
      });

      try {
        const report = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          isDemo: true,
        });
        render(<AudioReportPlayer report={report} />);

        expect(document.querySelectorAll('textarea')).toHaveLength(0);
        fireEvent.click(screen.getByTestId('tts-copy-btn'));

        const feedback = await screen.findByTestId('tts-copy-feedback');
        expect(feedback).toHaveAttribute('role', 'alert');
        expect(throwingExecCommand).toHaveBeenCalledWith('copy');
        expect(document.querySelectorAll('textarea')).toHaveLength(0);
      } finally {
        restoreSpeech();
        if (originalClipboardDesc) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDesc);
        } else {
          delete (navigator as unknown as Record<string, unknown>).clipboard;
        }
        if (originalExecCommandDesc) {
          Object.defineProperty(
            document,
            'execCommand',
            originalExecCommandDesc,
          );
        } else {
          delete (document as unknown as Record<string, unknown>).execCommand;
        }
      }
    });

    it('guards overlapping deferred clipboard promises and Report A -> B -> A round-trips against stale feedback clobbering (D3)', async () => {
      const restoreSpeech = removeSpeechSynthesis();
      const originalClipboardDesc = Object.getOwnPropertyDescriptor(
        navigator,
        'clipboard',
      );
      const originalExecCommandDesc = Object.getOwnPropertyDescriptor(
        document,
        'execCommand',
      );

      interface Deferred {
        resolve: () => void;
        reject: (err: Error) => void;
      }
      const deferreds: Deferred[] = [];
      const writeTextMock = vi.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            deferreds.push({ resolve, reject });
          }),
      );

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: writeTextMock },
      });
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        writable: true,
        value: vi.fn(() => false),
      });

      try {
        const reportA = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          id: 'copy-race-A',
          isDemo: true,
        });
        const reportB = buildMindMapReport(getDemoAnswers('quick'), {
          mode: 'quick',
          id: 'copy-race-B',
          isDemo: false,
        });

        const { rerender } = render(<AudioReportPlayer report={reportA} />);
        const copyBtn = screen.getByTestId('tts-copy-btn');

        // Part 1: Overlapping clicks on same report — slow failing #1 vs fast succeeding #2
        fireEvent.click(copyBtn);
        fireEvent.click(copyBtn);
        expect(deferreds).toHaveLength(2);

        await act(async () => {
          deferreds[1]?.resolve();
          await Promise.resolve();
        });
        const feedback = await screen.findByTestId('tts-copy-feedback');
        expect(feedback).toHaveAttribute('role', 'status');

        await act(async () => {
          deferreds[0]?.reject(new Error('stale failure'));
          await Promise.resolve();
        });
        expect(screen.getByTestId('tts-copy-feedback')).toHaveAttribute(
          'role',
          'status',
        );

        // Part 2: Report A -> B -> A round-trip suppresses stale toast from first visit
        fireEvent.click(copyBtn);
        expect(deferreds).toHaveLength(3);

        rerender(<AudioReportPlayer report={reportB} />);
        expect(
          screen.queryByTestId('tts-copy-feedback'),
        ).not.toBeInTheDocument();

        rerender(<AudioReportPlayer report={reportA} />);
        expect(
          screen.queryByTestId('tts-copy-feedback'),
        ).not.toBeInTheDocument();

        await act(async () => {
          deferreds[2]?.resolve();
          await Promise.resolve();
        });
        expect(
          screen.queryByTestId('tts-copy-feedback'),
        ).not.toBeInTheDocument();
      } finally {
        restoreSpeech();
        if (originalClipboardDesc) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDesc);
        } else {
          delete (navigator as unknown as Record<string, unknown>).clipboard;
        }
        if (originalExecCommandDesc) {
          Object.defineProperty(
            document,
            'execCommand',
            originalExecCommandDesc,
          );
        } else {
          delete (document as unknown as Record<string, unknown>).execCommand;
        }
      }
    });

    it('keeps paused state and allows resume when delayed utterance.onstart fires after pause() (D10)', () => {
      const csVoice = makeVoice({
        name: 'Zuzana',
        lang: 'cs-CZ',
        localService: true,
      });
      const speech = installSpeechMock({
        voices: [csVoice],
        deferOnStart: true,
      });

      try {
        const report = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          isDemo: true,
        });
        render(<AudioReportPlayer report={report} />);

        const playBtn = screen.getByTestId('tts-play-btn');
        const pauseBtn = screen.getByTestId('tts-pause-btn');

        // Start playback (onstart deferred, simulating real browser async dispatch)
        fireEvent.click(playBtn);
        expect(speech.speakCalls).toHaveLength(1);
        expect(playBtn).toBeDisabled();

        // Pause BEFORE delayed onstart arrives
        fireEvent.click(pauseBtn);
        expect(speech.pauseMock).toHaveBeenCalledTimes(1);
        expect(pauseBtn).toHaveTextContent('Pokračovat');
        expect(pauseBtn).toHaveAttribute('aria-pressed', 'true');

        // Delayed utterance.onstart arrives -> MUST NOT clobber paused state back to playing
        act(() => {
          speech.speakCalls[0]?.onstart?.(new Event('start'));
        });

        expect(pauseBtn).toHaveTextContent('Pokračovat');
        expect(pauseBtn).toHaveAttribute('aria-pressed', 'true');
        expect(playBtn).toBeEnabled();

        // Clicking tts-pause-btn resumes via synth.resume() (not a second synth.pause())
        fireEvent.click(pauseBtn);
        expect(speech.resumeMock).toHaveBeenCalledTimes(1);
        expect(speech.pauseMock).toHaveBeenCalledTimes(1);
        expect(pauseBtn).toHaveTextContent('Pozastavit');
      } finally {
        speech.restore();
      }
    });

    it('never invokes execCommand("copy") fallback when stale writeText promise rejects after newer click, report switch, or unmount (D11)', async () => {
      const restoreSpeech = removeSpeechSynthesis();
      const originalClipboardDesc = Object.getOwnPropertyDescriptor(
        navigator,
        'clipboard',
      );
      const originalExecCommandDesc = Object.getOwnPropertyDescriptor(
        document,
        'execCommand',
      );

      interface Deferred {
        resolve: () => void;
        reject: (err: Error) => void;
      }
      const deferreds: Deferred[] = [];
      const writeTextMock = vi.fn(
        () =>
          new Promise<void>((resolve, reject) => {
            deferreds.push({ resolve, reject });
          }),
      );
      const execCommandMock = vi.fn(() => true);

      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: writeTextMock },
      });
      Object.defineProperty(document, 'execCommand', {
        configurable: true,
        writable: true,
        value: execCommandMock,
      });

      try {
        const reportA = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          id: 'd11-report-A',
          isDemo: true,
        });
        const reportB = buildMindMapReport(getDemoAnswers('quick'), {
          mode: 'quick',
          id: 'd11-report-B',
          isDemo: false,
        });

        const { rerender, unmount } = render(
          <AudioReportPlayer report={reportA} />,
        );
        const copyBtn = screen.getByTestId('tts-copy-btn');

        // (a) Stale rejection after newer copy click succeeds
        fireEvent.click(copyBtn);
        fireEvent.click(copyBtn);
        expect(deferreds).toHaveLength(2);

        await act(async () => {
          deferreds[1]?.resolve();
          await Promise.resolve();
        });
        expect(screen.getByTestId('tts-copy-feedback')).toHaveAttribute(
          'role',
          'status',
        );

        await act(async () => {
          deferreds[0]?.reject(new Error('stale click #1 rejected'));
          await Promise.resolve();
          await Promise.resolve();
        });
        expect(execCommandMock).toHaveBeenCalledTimes(0);
        expect(document.querySelectorAll('textarea')).toHaveLength(0);

        // (b) Stale rejection after report switch A -> B
        fireEvent.click(copyBtn);
        expect(deferreds).toHaveLength(3);

        rerender(<AudioReportPlayer report={reportB} />);
        await act(async () => {
          deferreds[2]?.reject(new Error('stale report A rejected'));
          await Promise.resolve();
          await Promise.resolve();
        });
        expect(execCommandMock).toHaveBeenCalledTimes(0);
        expect(document.querySelectorAll('textarea')).toHaveLength(0);

        // (c) Stale rejection after unmount
        fireEvent.click(screen.getByTestId('tts-copy-btn'));
        expect(deferreds).toHaveLength(4);

        unmount();
        await act(async () => {
          deferreds[3]?.reject(new Error('post-unmount rejected'));
          await Promise.resolve();
          await Promise.resolve();
        });
        expect(execCommandMock).toHaveBeenCalledTimes(0);
        expect(document.querySelectorAll('textarea')).toHaveLength(0);
      } finally {
        restoreSpeech();
        if (originalClipboardDesc) {
          Object.defineProperty(navigator, 'clipboard', originalClipboardDesc);
        } else {
          delete (navigator as unknown as Record<string, unknown>).clipboard;
        }
        if (originalExecCommandDesc) {
          Object.defineProperty(
            document,
            'execCommand',
            originalExecCommandDesc,
          );
        } else {
          delete (document as unknown as Record<string, unknown>).execCommand;
        }
      }
    });

    it('prevents resume() from re-entering playing and cleanly resets when voices drop to empty while paused (D12)', () => {
      const csVoice = makeVoice({
        name: 'Zuzana',
        lang: 'cs-CZ',
        localService: true,
      });
      const speech = installSpeechMock({
        voices: [csVoice],
      });

      try {
        const report = buildMindMapReport(getDemoAnswers('deep'), {
          mode: 'deep',
          isDemo: true,
        });

        // 1. Component-level: play -> pause -> voices drop to [] -> resets to idle, pause & play disabled
        const { unmount } = render(<AudioReportPlayer report={report} />);
        const playBtn = screen.getByTestId('tts-play-btn');
        const pauseBtn = screen.getByTestId('tts-pause-btn');

        fireEvent.click(playBtn);
        fireEvent.click(pauseBtn);
        expect(pauseBtn).toHaveAttribute('aria-pressed', 'true');
        expect(pauseBtn).toBeEnabled();

        const cancelsBeforeDrop = speech.cancelMock.mock.calls.length;
        act(() => {
          speech.setVoices([]);
          speech.dispatchVoicesChanged();
        });

        expect(speech.cancelMock.mock.calls.length).toBeGreaterThan(
          cancelsBeforeDrop,
        );
        expect(playBtn).toBeDisabled();
        expect(pauseBtn).toBeDisabled();
        expect(screen.getByTestId('tts-stop-btn')).toBeDisabled();
        expect(screen.getByTestId('tts-fallback-notice')).toBeInTheDocument();
        expect(screen.getByTestId('tts-paragraph-0')).toHaveAttribute(
          'data-speaking',
          'false',
        );
        unmount();

        // 2. Hook-level synchronous guard: voiceschanged([]) followed by resume() in the SAME tick
        speech.setVoices([csVoice]);
        const paragraphs = formatReportForTts(report).paragraphs;
        const { result } = renderHook(() => useSpeechSynthesis(paragraphs));

        act(() => {
          result.current.play();
        });
        expect(result.current.status).toBe('playing');

        act(() => {
          result.current.pause();
        });
        expect(result.current.status).toBe('paused');

        const resumeCallsBefore = speech.resumeMock.mock.calls.length;
        act(() => {
          speech.setVoices([]);
          speech.dispatchVoicesChanged();
          result.current.resume();
        });

        expect(result.current.canSpeak).toBe(false);
        expect(result.current.status).toBe('idle');
        expect(result.current.activeParagraphIndex).toBeNull();
        expect(speech.resumeMock.mock.calls.length).toBe(resumeCallsBefore);
      } finally {
        speech.restore();
      }
    });
  });

  describe('3. ExportToolbar', () => {
    it('triggers print, Markdown .md download, JSON .json download, and new-test callback', () => {
      const report = buildMindMapReport(getDemoAnswers('deep'), {
        mode: 'deep',
        isDemo: true,
        completedAt: new Date('2026-12-26T08:00:00.000Z'),
      });
      const onNewTest = vi.fn();
      const originalPrintDesc = Object.getOwnPropertyDescriptor(
        window,
        'print',
      );
      const printMock = vi.fn();
      Object.defineProperty(window, 'print', {
        configurable: true,
        writable: true,
        value: printMock,
      });

      try {
        const createObjectUrlSpy = vi
          .spyOn(URL, 'createObjectURL')
          .mockReturnValue('blob:mapa-mysli-test');
        const revokeObjectUrlSpy = vi
          .spyOn(URL, 'revokeObjectURL')
          .mockImplementation(() => {});
        const anchorClickSpy = vi
          .spyOn(HTMLAnchorElement.prototype, 'click')
          .mockImplementation(() => {});

        render(<ExportToolbar report={report} onNewTest={onNewTest} />);

        fireEvent.click(screen.getByTestId('export-print-btn'));
        expect(printMock).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByTestId('export-md-btn'));
        fireEvent.click(screen.getByTestId('export-json-btn'));
        expect(createObjectUrlSpy).toHaveBeenCalledTimes(2);
        expect(revokeObjectUrlSpy).toHaveBeenCalledTimes(2);
        expect(anchorClickSpy).toHaveBeenCalledTimes(2);

        fireEvent.click(screen.getByTestId('new-test-btn'));
        expect(onNewTest).toHaveBeenCalledTimes(1);
      } finally {
        if (originalPrintDesc) {
          Object.defineProperty(window, 'print', originalPrintDesc);
        } else {
          delete (window as unknown as Record<string, unknown>).print;
        }
      }
    });
  });

  describe('4. CompareView', () => {
    it('renders dual radar overlay, all 8 delta rows with Axis 1 polarity hints, and identical-profile fallback', () => {
      const baseline = buildMindMapReport(buildExtremeAnswers('quick', false), {
        mode: 'quick',
        completedAt: new Date('2026-11-01T10:00:00.000Z'),
      });
      const current = buildMindMapReport(buildExtremeAnswers('quick', true), {
        mode: 'quick',
        completedAt: new Date('2026-12-26T10:00:00.000Z'),
      });
      const onBack = vi.fn();
      const onOpenReport = vi.fn();

      const { rerender } = render(
        <CompareView
          current={current}
          baseline={baseline}
          onBack={onBack}
          onOpenReport={onOpenReport}
        />,
      );

      expect(screen.getByTestId('compare-view')).toBeInTheDocument();
      expect(screen.getByTestId('compare-radar-chart')).toBeInTheDocument();

      for (const axisId of AXIS_IDS) {
        expect(
          screen.getByTestId(`compare-delta-row-${axisId}`),
        ).toBeInTheDocument();
      }

      // Axis 1 honesty went 0 -> 100 (+100 %), which shifts toward leftPole ('Přímý a férový')
      const honestyRow = screen.getByTestId('compare-delta-row-honesty');
      expect(honestyRow).toHaveTextContent('+100 %');
      expect(honestyRow).toHaveTextContent('Přímý a férový');

      // Axis 5 conscientiousness went 0 -> 100 (+100 %), which shifts toward rightPole ('Systematický a disciplinovaný')
      const consRow = screen.getByTestId('compare-delta-row-conscientiousness');
      expect(consRow).toHaveTextContent('Systematický a disciplinovaný');

      fireEvent.click(screen.getByTestId('compare-back-btn'));
      expect(onBack).toHaveBeenCalledTimes(1);

      // Identical profile comparison -> graceful Czech message for empty largestShifts
      rerender(
        <CompareView
          current={current}
          baseline={current}
          onBack={onBack}
        />,
      );
      expect(
        screen.getByText('Oba výsledky mají shodné skóre na všech osách.'),
      ).toBeInTheDocument();
    });
  });

  describe('5. Full App Integration (Landing -> Draft -> Demo -> Dark Mode -> Quick Quiz -> Import -> Compare)', () => {
    it('completes end-to-end user journey while preserving draft during Demo and supporting JSON import + Compare', async () => {
      render(<App />);

      // Start Quick quiz, answer 2 questions, then exit preserving draft
      fireEvent.click(screen.getByTestId('start-quick-btn'));
      expect(screen.getByTestId('quiz-view')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('likert-option-4'));
      fireEvent.click(screen.getByTestId('quiz-next-btn'));
      fireEvent.click(screen.getByTestId('likert-option-2'));
      fireEvent.click(screen.getByTestId('quiz-exit-btn'));

      // Draft banner visible on Landing
      expect(screen.getByTestId('resume-draft-banner')).toBeInTheDocument();

      // Open Demo -> real report with demo-badge, toggle Dark Mode, return Home
      fireEvent.click(screen.getByTestId('show-demo-btn'));
      expect(screen.getByTestId('report-view')).toBeInTheDocument();
      expect(screen.getByTestId('demo-badge')).toBeInTheDocument();

      const themeBtn = screen.getByTestId('theme-toggle');
      fireEvent.click(themeBtn);
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(themeBtn).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(screen.getByTestId('brand-home-button'));

      // Demo did NOT discard active draft and did NOT pollute history
      expect(screen.getByTestId('resume-draft-banner')).toBeInTheDocument();
      expect(screen.queryAllByTestId('history-item')).toHaveLength(0);

      // Resume draft and finish all 32 Quick questions
      fireEvent.click(screen.getByTestId('resume-draft-btn'));
      expect(screen.getByTestId('quiz-view')).toBeInTheDocument();

      const quickQuestions = getQuestionsForMode('quick');
      for (let i = 0; i < quickQuestions.length + 2; i += 1) {
        if (screen.queryByTestId('report-view')) {
          break;
        }
        const optionBtn = screen.getByTestId('likert-option-4');
        fireEvent.click(optionBtn);
        const nextBtn = screen.getByTestId('quiz-next-btn');
        if (!nextBtn.hasAttribute('disabled')) {
          fireEvent.click(nextBtn);
        }
      }

      // Report view shown for completed non-demo quiz
      expect(screen.getByTestId('report-view')).toBeInTheDocument();
      expect(screen.queryByTestId('demo-badge')).not.toBeInTheDocument();

      // Return to landing -> 1 item saved in history, draft cleared
      fireEvent.click(screen.getByTestId('new-test-btn'));
      expect(
        screen.queryByTestId('resume-draft-banner'),
      ).not.toBeInTheDocument();
      expect(screen.getAllByTestId('history-item')).toHaveLength(1);

      // Import an older exported JSON report
      const olderReport: MindMapReport = buildMindMapReport(
        buildExtremeAnswers('quick', false),
        {
          mode: 'quick',
          id: 'mm-older-baseline',
          completedAt: new Date('2026-10-01T12:00:00.000Z'),
        },
      );
      const olderJson = exportReportToJson(olderReport, 'Podzimní měření');
      const importFile = new File([olderJson], 'podzim.json', {
        type: 'application/json',
      });
      Object.defineProperty(importFile, 'text', {
        value: async () => olderJson,
      });

      const fileInput = screen.getByTestId('import-json-input');
      fireEvent.change(fileInput, { target: { files: [importFile] } });

      await waitFor(() => {
        expect(screen.getAllByTestId('history-item')).toHaveLength(2);
      });

      // Select both history items and launch CompareView
      const historyItems = screen.getAllByTestId('history-item');
      for (const item of historyItems) {
        const checkbox = within(item).getByRole('checkbox');
        fireEvent.click(checkbox);
      }

      const compareBtn = screen.getByTestId('compare-results-btn');
      expect(compareBtn).toBeEnabled();
      fireEvent.click(compareBtn);

      expect(screen.getByTestId('compare-view')).toBeInTheDocument();
      expect(screen.getByTestId('compare-radar-chart')).toBeInTheDocument();
      expect(
        screen.getByTestId('compare-delta-row-honesty'),
      ).toBeInTheDocument();

      // Return to Landing
      fireEvent.click(screen.getByTestId('compare-back-btn'));
      expect(screen.getByTestId('show-demo-btn')).toBeInTheDocument();
    });
  });
});
