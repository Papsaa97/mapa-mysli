import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
import '@testing-library/jest-dom/vitest';

import {
  AXES,
  DEMO_ANSWERS,
  getDemoAnswers,
  getQuestionsForMode,
} from '../../src/data/questions';
import { buildMindMapReport } from '../../src/engine/archetypes';
import { exportReportToJson } from '../../src/utils/export';
import {
  loadDraft,
  loadHistory,
  saveDraft,
  STORAGE_KEYS,
} from '../../src/utils/storage';
import type { AnswerMap, MindMapReport } from '../../src/types/mindMap';

import { useTheme } from '../../src/hooks/useTheme';
import { useQuizSession } from '../../src/hooks/useQuizSession';
import { useResultHistory } from '../../src/hooks/useResultHistory';
import { Header } from '../../src/components/layout/Header';
import { DisclaimerFooter } from '../../src/components/layout/DisclaimerFooter';
import { LandingView } from '../../src/components/landing/LandingView';
import { HistoryComparePanel } from '../../src/components/landing/HistoryComparePanel';
import {
  formatRemainingCzechEta,
  QuizProgressBar,
} from '../../src/components/quiz/QuizProgressBar';
import { QuizView } from '../../src/components/quiz/QuizView';

function mockMatchMedia(matchesMap: Record<string, boolean>) {
  return vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    const matches = Boolean(matchesMap[query]);
    return {
      matches,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    } as unknown as MediaQueryList;
  });
}

function withMockedLocalStorage(
  overrides: Partial<Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'clear'>>,
  run: (realStorage: Storage) => void,
): void {
  const realStorage = window.localStorage;
  const originalDescriptor = Object.getOwnPropertyDescriptor(
    window,
    'localStorage',
  );
  const wrappedStorage: Storage = {
    get length() {
      return realStorage.length;
    },
    clear: () =>
      overrides.clear ? overrides.clear() : realStorage.clear(),
    getItem: (key: string) =>
      overrides.getItem ? overrides.getItem(key) : realStorage.getItem(key),
    key: (index: number) => realStorage.key(index),
    removeItem: (key: string) =>
      overrides.removeItem
        ? overrides.removeItem(key)
        : realStorage.removeItem(key),
    setItem: (key: string, value: string) =>
      overrides.setItem
        ? overrides.setItem(key, value)
        : realStorage.setItem(key, value),
  };

  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: wrappedStorage,
  });

  try {
    run(realStorage);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(window, 'localStorage', originalDescriptor);
    }
  }
}

function HeaderHarness({
  onNavigateHome = vi.fn(),
}: {
  onNavigateHome?: () => void;
}) {
  const { theme, toggleTheme } = useTheme();
  return (
    <Header
      theme={theme}
      onToggleTheme={toggleTheme}
      onNavigateHome={onNavigateHome}
    />
  );
}

function LandingHarness({
  onStartQuiz = vi.fn(),
  onShowDemo = vi.fn(),
  onOpenReport = vi.fn(),
  onCompareReports = vi.fn(),
  onResumeDraft = vi.fn(),
}: {
  onStartQuiz?: (mode: 'quick' | 'deep') => void;
  onShowDemo?: () => void;
  onOpenReport?: (report: MindMapReport) => void;
  onCompareReports?: (reports: [MindMapReport, MindMapReport]) => void;
  onResumeDraft?: () => void;
}) {
  const quiz = useQuizSession({ keyboardEnabled: false });
  const historyHook = useResultHistory();

  return (
    <LandingView
      draft={quiz.draft}
      history={historyHook.history}
      selectedHistoryIds={historyHook.selectedIds}
      canCompareHistory={historyHook.canCompare}
      importError={historyHook.importError}
      onStartQuiz={onStartQuiz}
      onShowDemo={onShowDemo}
      onResumeDraft={() => {
        quiz.resumeDraft();
        onResumeDraft();
      }}
      onDiscardDraft={quiz.discardDraft}
      onOpenHistoryReport={(id) => {
        const reconstructed = historyHook.openSavedReport(id);
        if (reconstructed) {
          onOpenReport(reconstructed);
        }
      }}
      onDeleteHistoryReport={historyHook.removeReport}
      onToggleSelectHistory={historyHook.toggleSelectForCompare}
      onCompareHistory={() => {
        const pair = historyHook.getComparisonReports();
        if (pair) {
          onCompareReports(pair);
        }
      }}
      onImportJsonFile={historyHook.importFromFile}
      onClearHistory={historyHook.clearAllHistory}
    />
  );
}

function QuizHarness({
  initialMode = 'quick',
  autoAdvanceDelayMs = 160,
  onComplete = vi.fn(),
  onExited = vi.fn(),
  withExternalInput = false,
}: {
  initialMode?: 'quick' | 'deep';
  autoAdvanceDelayMs?: number;
  onComplete?: (report: MindMapReport) => void;
  onExited?: () => void;
  withExternalInput?: boolean;
}) {
  const quiz = useQuizSession({ onComplete, autoAdvanceDelayMs });

  return (
    <div>
      {!quiz.isActive ? (
        <button
          type="button"
          data-testid="harness-start"
          onClick={() => quiz.startQuiz(initialMode)}
        >
          Spustit
        </button>
      ) : null}

      {quiz.hasDraft && !quiz.isActive ? (
        <button
          type="button"
          data-testid="harness-resume"
          onClick={() => quiz.resumeDraft()}
        >
          Pokračovat
        </button>
      ) : null}

      {withExternalInput ? (
        <>
          <input data-testid="external-input" aria-label="Poznámka" />
          <div
            data-testid="external-editable"
            contentEditable
            suppressContentEditableWarning
          />
        </>
      ) : null}

      {quiz.isActive && quiz.currentQuestion ? (
        <QuizView
          mode={quiz.mode}
          question={quiz.currentQuestion}
          currentIndex={quiz.currentIndex}
          answeredCount={quiz.answeredCount}
          totalQuestions={quiz.totalQuestions}
          selectedValue={quiz.currentAnswer}
          direction={quiz.direction}
          canGoBack={quiz.canGoBack}
          canGoNext={quiz.canGoNext}
          isLastQuestion={quiz.isLastQuestion}
          isSubmitting={quiz.isSubmitting}
          onSelectAnswer={quiz.selectAnswer}
          onGoBack={quiz.goBack}
          onGoNext={quiz.goNext}
          onExit={() => {
            quiz.exitQuiz();
            onExited();
          }}
        />
      ) : null}
    </div>
  );
}

describe('M3 UI & Hooks: Editorial Shell, Landing, History & Frictionless Quiz', () => {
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

  describe('Header, DisclaimerFooter & useTheme', () => {
    it('initializes from OS dark preference without overwriting localStorage on passive mount', () => {
      mockMatchMedia({ '(prefers-color-scheme: dark)': true });

      const { result } = renderHook(() => useTheme());

      expect(result.current.theme).toBe('dark');
      expect(result.current.isDark).toBe(true);
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBeNull();
    });

    it('prefers persisted localStorage theme over OS preference and toggles cleanly via Header', () => {
      mockMatchMedia({ '(prefers-color-scheme: dark)': true });
      window.localStorage.setItem(STORAGE_KEYS.theme, 'light');
      const onHome = vi.fn();

      render(<HeaderHarness onNavigateHome={onHome} />);

      const toggleBtn = screen.getByTestId('theme-toggle');
      expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      const privacyBadge = screen.getByText('100 % lokálně');
      expect(privacyBadge).toBeInTheDocument();
      expect(privacyBadge.textContent).toBe('100\u00A0% lokálně');

      fireEvent.click(toggleBtn);

      expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('dark');

      fireEvent.click(toggleBtn);

      expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(window.localStorage.getItem(STORAGE_KEYS.theme)).toBe('light');

      fireEvent.click(screen.getByTestId('brand-home-button'));
      expect(onHome).toHaveBeenCalledTimes(1);
    });

    it('renders DisclaimerFooter with calm Czech non-diagnostic and privacy notice', () => {
      render(<DisclaimerFooter />);
      expect(screen.getByText(/Upozornění k interpretaci/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Nejde o klinickou ani lékařskou diagnostiku/i),
      ).toBeInTheDocument();
      const privacyParagraph = screen.getByText(/100 % lokálně/i);
      expect(privacyParagraph).toBeInTheDocument();
      expect(privacyParagraph.textContent).toContain('100\u00A0% lokálně');
    });

    it('toggles theme cleanly under React StrictMode without double-writing localStorage', () => {
      mockMatchMedia({ '(prefers-color-scheme: dark)': false });
      const setItemCalls: Array<[string, string]> = [];

      withMockedLocalStorage(
        {
          setItem: (key, value) => {
            setItemCalls.push([key, value]);
          },
        },
        () => {
          const { result } = renderHook(() => useTheme(), {
            wrapper: StrictMode,
          });

          expect(result.current.theme).toBe('light');

          act(() => {
            result.current.toggleTheme();
          });

          expect(result.current.theme).toBe('dark');
          expect(document.documentElement.classList.contains('dark')).toBe(true);
          expect(setItemCalls).toEqual([[STORAGE_KEYS.theme, 'dark']]);

          act(() => {
            result.current.toggleTheme();
            result.current.toggleTheme();
          });

          expect(result.current.theme).toBe('dark');
          expect(setItemCalls).toEqual([
            [STORAGE_KEYS.theme, 'dark'],
            [STORAGE_KEYS.theme, 'light'],
            [STORAGE_KEYS.theme, 'dark'],
          ]);
        },
      );
    });
  });

  describe('LandingView, ResumeDraftBanner, HistoryComparePanel & useResultHistory', () => {
    it('renders mode CTAs, exact Demo CTA label, 8 neutral axes, and always-visible history panel', () => {
      const onStartQuiz = vi.fn();
      const onShowDemo = vi.fn();

      render(
        <LandingHarness onStartQuiz={onStartQuiz} onShowDemo={onShowDemo} />,
      );

      const demoBtn = screen.getByTestId('show-demo-btn');
      expect(demoBtn).toHaveTextContent('Zobrazit ukázkový výsledek');

      fireEvent.click(demoBtn);
      expect(onShowDemo).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('start-quick-btn'));
      expect(onStartQuiz).toHaveBeenCalledWith('quick');

      fireEvent.click(screen.getByTestId('start-deep-btn'));
      expect(onStartQuiz).toHaveBeenCalledWith('deep');

      expect(screen.getByTestId('history-panel')).toBeInTheDocument();
      expect(screen.getByTestId('import-json-input')).toBeInTheDocument();
      expect(screen.queryByTestId('resume-draft-banner')).not.toBeInTheDocument();

      for (const axis of AXES) {
        expect(screen.getByText(axis.name)).toBeInTheDocument();
        expect(screen.getByText(axis.leftPole.label)).toBeInTheDocument();
        expect(screen.getByText(axis.rightPole.label)).toBeInTheDocument();
      }
    });

    it('shows ResumeDraftBanner when a valid draft exists and supports resuming or discarding', () => {
      saveDraft({
        mode: 'quick',
        currentIndex: 3,
        answers: { q01: 4, q02: 2, q03: 5 },
      });
      const onResumeDraft = vi.fn();

      render(<LandingHarness onResumeDraft={onResumeDraft} />);

      const banner = screen.getByTestId('resume-draft-banner');
      expect(banner).toBeInTheDocument();
      expect(within(banner).getByText('Rychlý profil')).toBeInTheDocument();
      expect(within(banner).getByText(/Zodpovězeno 3 z 32/)).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('resume-draft-btn'));
      expect(onResumeDraft).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByTestId('discard-draft-btn'));
      expect(screen.queryByTestId('resume-draft-banner')).not.toBeInTheDocument();
      expect(loadDraft()).toBeNull();
    });

    it('imports valid JSON preserving label, rejects invalid/oversized JSON, opens reconstructed report, deletes, and compares two items', async () => {
      const olderReport = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        isDemo: false,
        id: 'report-older',
        completedAt: new Date('2026-01-10T10:00:00.000Z'),
      });
      const newerAnswers: AnswerMap = {};
      for (const q of getQuestionsForMode('deep')) {
        newerAnswers[q.id] = q.reverse ? 1 : 5;
      }
      const newerReport = buildMindMapReport(newerAnswers, {
        mode: 'deep',
        isDemo: false,
        id: 'report-newer',
        completedAt: new Date('2026-03-20T14:30:00.000Z'),
      });

      const onOpenReport = vi.fn();
      const onCompareReports = vi.fn();

      render(
        <LandingHarness
          onOpenReport={onOpenReport}
          onCompareReports={onCompareReports}
        />,
      );

      const fileInput = screen.getByTestId('import-json-input');

      // 1) Invalid JSON shows Czech error alert
      const brokenFile = new File(['{invalid json'], 'rozbity.json', {
        type: 'application/json',
      });
      fireEvent.change(fileInput, { target: { files: [brokenFile] } });

      const errorAlert = await screen.findByTestId('import-json-error');
      expect(errorAlert).toHaveAttribute('role', 'alert');
      expect(errorAlert).toHaveTextContent(/Soubor nemá platný formát JSON/i);

      // 2) Oversized JSON (> 512_000 bytes) rejected before reading
      const hugePayload = ' '.repeat(520_000);
      const hugeFile = new File([hugePayload], 'velky.json', {
        type: 'application/json',
      });
      fireEvent.change(fileInput, { target: { files: [hugeFile] } });

      await waitFor(() => {
        expect(screen.getByTestId('import-json-error')).toHaveTextContent(
          'Importovaný soubor je příliš velký.',
        );
      });

      // 3) Valid JSON import #1 (older) clears error and preserves label
      const olderJson = exportReportToJson(olderReport, 'Leden 2026');
      const olderFile = new File([olderJson], 'leden.json', {
        type: 'application/json',
      });
      fireEvent.change(fileInput, { target: { files: [olderFile] } });

      await waitFor(() => {
        expect(screen.getAllByTestId('history-item')).toHaveLength(1);
      });
      expect(screen.queryByTestId('import-json-error')).not.toBeInTheDocument();
      expect(screen.getByText('Leden 2026')).toBeInTheDocument();
      expect(
        screen.queryByTestId('compare-results-btn'),
      ).not.toBeInTheDocument();

      // 4) Valid JSON import #2 (newer) shows compare button disabled until 2 selected
      const newerJson = exportReportToJson(newerReport, 'Březen 2026');
      const newerFile = new File([newerJson], 'brezen.json', {
        type: 'application/json',
      });
      fireEvent.change(fileInput, { target: { files: [newerFile] } });

      await waitFor(() => {
        expect(screen.getAllByTestId('history-item')).toHaveLength(2);
      });
      expect(screen.getByText('Březen 2026')).toBeInTheDocument();

      const compareBtn = screen.getByTestId('compare-results-btn');
      expect(compareBtn).toBeDisabled();

      // Open first item -> real reconstructed MindMapReport
      const items = screen.getAllByTestId('history-item');
      fireEvent.click(within(items[0]).getByRole('button', { name: /Otevřít/i }));
      expect(onOpenReport).toHaveBeenCalledTimes(1);
      const openedReport = onOpenReport.mock.calls[0][0] as MindMapReport;
      expect(openedReport.id).toBe('report-newer');
      expect(openedReport.scoring.axes).toHaveLength(8);
      expect(openedReport.synthesis.contrasts.length).toBeGreaterThanOrEqual(2);

      // Select both checkboxes and click compare
      const checkboxes = items.map((item) =>
        within(item).getByRole('checkbox'),
      );
      expect(checkboxes[0]).not.toBeChecked();
      expect(checkboxes[1]).not.toBeChecked();

      fireEvent.click(checkboxes[0]);
      expect(compareBtn).toBeDisabled();
      fireEvent.click(checkboxes[1]);
      expect(compareBtn).toBeEnabled();

      fireEvent.click(compareBtn);
      expect(onCompareReports).toHaveBeenCalledTimes(1);
      const [currentCmp, baselineCmp] = onCompareReports.mock.calls[0][0] as [
        MindMapReport,
        MindMapReport,
      ];
      expect(currentCmp.id).toBe('report-newer');
      expect(baselineCmp.id).toBe('report-older');

      // Delete first item -> removes it cleanly
      fireEvent.click(within(items[0]).getByRole('button', { name: /Smazat/i }));
      expect(screen.getAllByTestId('history-item')).toHaveLength(1);
      expect(
        screen.queryByTestId('compare-results-btn'),
      ).not.toBeInTheDocument();
    });

    it('remains fully functional in memory when localStorage throws SecurityError', () => {
      const getItemMock = vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      const setItemMock = vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });

      const r1 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'mem-1',
        completedAt: new Date('2026-01-01T10:00:00.000Z'),
      });
      const r2 = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'mem-2',
        completedAt: new Date('2026-02-01T10:00:00.000Z'),
      });
      const r3 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'mem-3',
        completedAt: new Date('2026-03-01T10:00:00.000Z'),
      });

      withMockedLocalStorage(
        {
          getItem: getItemMock,
          setItem: setItemMock,
          removeItem: removeItemMock,
        },
        () => {
          const { result } = renderHook(() => useResultHistory());

          act(() => {
            result.current.addReport(r1, 'První');
            result.current.addReport(r2, 'Druhý');
            result.current.addReport(r3, 'Třetí');
          });

          expect(getItemMock).toHaveBeenCalled();
          expect(setItemMock).toHaveBeenCalled();
          expect(result.current.history).toHaveLength(3);
          expect(result.current.history[0].id).toBe('mem-3');

          // Selecting 3rd replaces oldest selected
          act(() => {
            result.current.toggleSelectForCompare('mem-1');
            result.current.toggleSelectForCompare('mem-2');
            result.current.toggleSelectForCompare('mem-3');
          });
          expect(result.current.selectedIds).toEqual(['mem-2', 'mem-3']);
          expect(result.current.canCompare).toBe(true);

          const pair = result.current.getComparisonReports();
          expect(pair).not.toBeNull();
          expect(pair?.[0].id).toBe('mem-3');
          expect(pair?.[1].id).toBe('mem-2');

          // Removing a selected item prunes selection and preserves other in-memory items
          act(() => {
            result.current.removeReport('mem-2');
          });
          expect(result.current.history).toHaveLength(2);
          expect(result.current.selectedIds).toEqual(['mem-3']);
          expect(result.current.canCompare).toBe(false);
        },
      );
    });

    it('preserves updated label on blocked-storage re-import with same id and timestamp', () => {
      const getItemMock = vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      const setItemMock = vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Blocked', 'SecurityError');
      });

      const report = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'reimport-same-id',
        completedAt: new Date('2026-02-15T12:00:00.000Z'),
      });

      withMockedLocalStorage(
        {
          getItem: getItemMock,
          setItem: setItemMock,
          removeItem: removeItemMock,
        },
        () => {
          const { result } = renderHook(() => useResultHistory());

          act(() => {
            result.current.importFromJsonText(
              exportReportToJson(report, 'Verze 1'),
            );
          });
          expect(result.current.history).toHaveLength(1);
          expect(result.current.history[0].label).toBe('Verze 1');

          act(() => {
            result.current.importFromJsonText(
              exportReportToJson(report, 'Verze 2'),
            );
          });
          expect(getItemMock).toHaveBeenCalled();
          expect(setItemMock).toHaveBeenCalled();
          expect(result.current.history).toHaveLength(1);
          expect(result.current.history[0].label).toBe('Verze 2');
        },
      );
    });

    it('retains newly added report and handles removal in memory under read-only/QuotaExceededError storage', () => {
      const existingReport = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'q-existing',
        completedAt: new Date('2026-01-10T10:00:00.000Z'),
      });
      const newReport = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'q-new',
        completedAt: new Date('2026-03-15T10:00:00.000Z'),
      });

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(existingReport, 'Původní');
      });
      expect(result.current.history).toHaveLength(1);

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage({ setItem: setItemMock }, () => {
        act(() => {
          result.current.addReport(newReport, 'Nový');
        });

        expect(setItemMock).toHaveBeenCalled();
        expect(result.current.history).toHaveLength(2);
        expect(result.current.history[0].id).toBe('q-new');
        expect(result.current.history[0].label).toBe('Nový');
        expect(result.current.history[1].id).toBe('q-existing');

        act(() => {
          result.current.removeReport('q-new');
        });

        expect(result.current.history).toHaveLength(1);
        expect(result.current.history[0].id).toBe('q-existing');
      });
    });

    it('does not resurrect an in-memory-deleted report when re-importing an unchanged report under read-only/QuotaExceededError storage', () => {
      const deletedReport = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-del',
        completedAt: new Date('2026-01-10T10:00:00.000Z'),
      });
      const keptReport = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'rep-keep',
        completedAt: new Date('2026-02-15T10:00:00.000Z'),
      });

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(deletedReport, 'Smazaný');
        result.current.addReport(keptReport, 'Druhý');
      });
      expect(result.current.history.map((item) => item.id)).toEqual([
        'rep-keep',
        'rep-del',
      ]);

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage(
        { setItem: setItemMock, removeItem: removeItemMock },
        () => {
          act(() => {
            result.current.removeReport('rep-del');
          });
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-keep',
          ]);

          let importOk = false;
          act(() => {
            importOk = result.current.importFromJsonText(
              exportReportToJson(keptReport, 'Druhý'),
            ).ok;
          });

          expect(setItemMock).toHaveBeenCalled();
          expect(importOk).toBe(true);
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-keep',
          ]);
        },
      );
    });

    it('preserves updated answers when re-importing same id, completedAtIso, and label under read-only/QuotaExceededError storage', () => {
      const quickQuestions = getQuestionsForMode('quick');
      const answersAllOnes: AnswerMap = {};
      const answersAllFives: AnswerMap = {};
      for (const question of quickQuestions) {
        answersAllOnes[question.id] = 1;
        answersAllFives[question.id] = 5;
      }

      const completedAt = new Date('2026-02-01T10:00:00.000Z');
      const originalReport = buildMindMapReport(answersAllOnes, {
        mode: 'quick',
        id: 'rep-same-meta',
        completedAt,
      });
      const updatedReport = buildMindMapReport(answersAllFives, {
        mode: 'quick',
        id: 'rep-same-meta',
        completedAt,
      });

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(originalReport, 'Stejný');
      });
      expect(result.current.history).toHaveLength(1);
      expect(result.current.history[0].answers[quickQuestions[0].id]).toBe(1);

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage({ setItem: setItemMock }, () => {
        let importOk = false;
        act(() => {
          importOk = result.current.importFromJsonText(
            exportReportToJson(updatedReport, 'Stejný'),
          ).ok;
        });

        expect(setItemMock).toHaveBeenCalled();
        expect(importOk).toBe(true);
        expect(result.current.history).toHaveLength(1);
        expect(result.current.history[0].id).toBe('rep-same-meta');
        expect(result.current.history[0].label).toBe('Stejný');
        expect(result.current.history[0].answers[quickQuestions[0].id]).toBe(5);
        expect(result.current.history[0].profileVector).toEqual(
          updatedReport.scoring.profileVector,
        );
      });
    });

    it('keeps newer in-memory report and compare selection intact when re-importing unchanged stored report under read-only QuotaExceededError storage (V2.1)', () => {
      const rep1 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-1',
        completedAt: new Date('2026-02-01T10:00:00.000Z'),
      });
      const rep2 = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'rep-2',
        completedAt: new Date('2026-01-15T10:00:00.000Z'),
      });
      const rep3 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-3',
        completedAt: new Date('2026-03-01T10:00:00.000Z'),
      });

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(rep1, 'Únor');
        result.current.addReport(rep2, 'Leden');
      });
      expect(result.current.history.map((item) => item.id)).toEqual([
        'rep-1',
        'rep-2',
      ]);

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage(
        { setItem: setItemMock, removeItem: removeItemMock },
        () => {
          act(() => {
            result.current.addReport(rep3, 'Březen');
          });
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-3',
            'rep-1',
            'rep-2',
          ]);

          act(() => {
            result.current.toggleSelectForCompare('rep-3');
            result.current.toggleSelectForCompare('rep-1');
          });
          expect(result.current.selectedIds).toEqual(['rep-3', 'rep-1']);
          expect(result.current.canCompare).toBe(true);

          act(() => {
            result.current.addReport(rep2, 'Leden');
          });

          expect(setItemMock).toHaveBeenCalled();
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-3',
            'rep-1',
            'rep-2',
          ]);
          expect(result.current.selectedIds).toEqual(['rep-3', 'rep-1']);
          expect(result.current.canCompare).toBe(true);
        },
      );
    });

    it('keeps older in-memory report intact when re-importing unchanged stored report under read-only QuotaExceededError storage (V2.2)', () => {
      const rep1 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-1',
        completedAt: new Date('2026-02-01T10:00:00.000Z'),
      });
      const rep2 = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'rep-2',
        completedAt: new Date('2026-01-15T10:00:00.000Z'),
      });
      const rep0 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-0',
        completedAt: new Date('2025-12-01T10:00:00.000Z'),
      });

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(rep1, 'Únor');
        result.current.addReport(rep2, 'Leden');
      });

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage(
        { setItem: setItemMock, removeItem: removeItemMock },
        () => {
          act(() => {
            result.current.addReport(rep0, 'Prosinec');
          });
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-1',
            'rep-2',
            'rep-0',
          ]);

          act(() => {
            result.current.addReport(rep2, 'Leden');
          });

          expect(setItemMock).toHaveBeenCalled();
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-1',
            'rep-2',
            'rep-0',
          ]);
        },
      );
    });

    it('retains older reports with empty or >128-char IDs in React state matching localStorage under working storage (V2.3)', () => {
      const newestReport = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-newest',
        completedAt: new Date('2026-05-01T10:00:00.000Z'),
      });
      const olderEmptyIdReport: MindMapReport = {
        ...buildMindMapReport(getDemoAnswers('quick'), {
          mode: 'quick',
          id: 'placeholder-empty',
          completedAt: new Date('2026-01-01T10:00:00.000Z'),
        }),
        id: '',
      };
      const overlongId = 'x'.repeat(160);
      const olderOverlongIdReport: MindMapReport = {
        ...buildMindMapReport(DEMO_ANSWERS, {
          mode: 'deep',
          id: 'placeholder-long',
          completedAt: new Date('2025-12-01T10:00:00.000Z'),
        }),
        id: overlongId,
      };

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(newestReport, 'Květen');
      });
      expect(result.current.history).toHaveLength(1);
      expect(loadHistory()).toHaveLength(1);

      act(() => {
        result.current.addReport(olderEmptyIdReport, 'Prázdné ID');
      });
      const afterEmpty = loadHistory();
      expect(afterEmpty).toHaveLength(2);
      expect(result.current.history).toHaveLength(afterEmpty.length);
      expect(result.current.history.map((item) => item.id)).toEqual(
        afterEmpty.map((item) => item.id),
      );
      expect(result.current.history[1].id).toMatch(/^saved-/);

      act(() => {
        result.current.addReport(olderOverlongIdReport, 'Dlouhé ID');
      });
      const afterOverlong = loadHistory();
      expect(afterOverlong).toHaveLength(3);
      expect(result.current.history).toHaveLength(afterOverlong.length);
      expect(result.current.history.map((item) => item.id)).toEqual(
        afterOverlong.map((item) => item.id),
      );
      expect(result.current.history[2].id).toBe(overlongId.slice(0, 128));
    });

    it('does not resurrect deleted record when adding a 0-answer report with new or colliding ID under read-only QuotaExceededError storage (V2.4)', () => {
      const deletedReport = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'rep-del',
        completedAt: new Date('2026-02-02T10:00:00.000Z'),
      });
      const keptReport = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'rep-keep',
        completedAt: new Date('2026-02-01T10:00:00.000Z'),
      });
      const zeroAnswerNewId = buildMindMapReport(
        {},
        {
          mode: 'quick',
          id: 'rep-empty',
          completedAt: new Date('2026-03-01T10:00:00.000Z'),
        },
      );
      const zeroAnswerCollidingId = buildMindMapReport(
        {},
        {
          mode: 'quick',
          id: 'rep-del',
          completedAt: new Date('2026-03-02T10:00:00.000Z'),
        },
      );

      const { result } = renderHook(() => useResultHistory());

      act(() => {
        result.current.addReport(deletedReport, 'Smazaný');
        result.current.addReport(keptReport, 'Zachovaný');
      });
      expect(result.current.history.map((item) => item.id)).toEqual([
        'rep-del',
        'rep-keep',
      ]);

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage(
        { setItem: setItemMock, removeItem: removeItemMock },
        () => {
          act(() => {
            result.current.removeReport('rep-del');
          });
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-keep',
          ]);

          setItemMock.mockClear();

          act(() => {
            result.current.addReport(zeroAnswerNewId, 'Prázdný nový');
            result.current.addReport(zeroAnswerCollidingId, 'Prázdný kolizní');
          });

          expect(setItemMock).not.toHaveBeenCalled();
          expect(result.current.history.map((item) => item.id)).toEqual([
            'rep-keep',
          ]);
        },
      );
    });

    it('renders WCAG focus-visible ring classes on import label, stacked mobile header, and anywhere-wrapping on long record labels', () => {
      const longLabel = 'A'.repeat(120);
      const report = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'long-label-id',
        completedAt: new Date('2026-04-01T10:00:00.000Z'),
      });

      const { container } = render(
        <HistoryComparePanel
          history={[
            {
              id: report.id,
              schemaVersion: 1,
              app: 'mapa-mysli',
              mode: report.mode,
              isDemo: false,
              completedAtIso: report.completedAtIso,
              label: longLabel,
              answers: report.answers,
              archetypeId: report.synthesis.archetypeMatch.primary.id,
              archetypeName: report.synthesis.archetypeMatch.primary.name,
              profileVector: report.scoring.profileVector,
            },
          ]}
          selectedIds={[]}
          canCompare={false}
          importError={null}
          onOpenReport={vi.fn()}
          onDeleteReport={vi.fn()}
          onToggleSelect={vi.fn()}
          onCompare={vi.fn()}
          onImportFile={vi.fn()}
        />,
      );

      // WCAG 2.4.7 peer focus-visible ring on import control
      const importInput = screen.getByTestId('import-json-input');
      expect(importInput).toHaveClass('peer', 'sr-only');
      const importLabel = container.querySelector(
        `label[for="${importInput.id}"]`,
      );
      expect(importLabel).not.toBeNull();
      expect(importLabel).toHaveClass(
        'peer-focus-visible:outline-2',
        'peer-focus-visible:outline-offset-2',
        'peer-focus-visible:outline-[var(--accent-primary)]',
        'peer-focus-visible:border-[var(--accent-primary)]',
      );

      // Responsive stacked header on 390px mobile
      const heading = container.querySelector('#history-panel-heading');
      const headerRow = heading?.parentElement?.parentElement;
      expect(headerRow).toHaveClass('flex-col', 'sm:flex-row');

      // Long unbroken label & archetype wrap cleanly inside history-item
      const labelEl = screen.getByText(longLabel);
      expect(labelEl).toHaveClass(
        'min-w-0',
        'max-w-full',
        '[overflow-wrap:anywhere]',
      );
      const titleRow = labelEl.parentElement;
      expect(titleRow).toHaveClass('min-w-0', 'max-w-full');
      const archetypeEl = screen.getByText(
        report.synthesis.archetypeMatch.primary.name,
      );
      expect(archetypeEl).toHaveClass(
        'min-w-0',
        'max-w-full',
        '[overflow-wrap:anywhere]',
      );

      // G1: WCAG 2.2 SC 2.5.8 — comparison checkbox wrapped in >=40x40px label with 24x24px (h-6 w-6) input
      const compareCheckbox = within(
        screen.getByTestId('history-item'),
      ).getByRole('checkbox');
      expect(compareCheckbox).toHaveClass('h-6', 'w-6');
      const checkboxLabel = compareCheckbox.closest('label');
      expect(checkboxLabel).not.toBeNull();
      expect(checkboxLabel).toHaveClass(
        'inline-flex',
        'min-h-10',
        'min-w-10',
        'cursor-pointer',
      );
    });

    it('synchronously updates selectedIdsRef in toggleSelectForCompare under StrictMode for same-tick compare and unrelated removal (D4)', () => {
      const r1 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'h-1',
        completedAt: new Date('2026-01-01T10:00:00.000Z'),
      });
      const r2 = buildMindMapReport(DEMO_ANSWERS, {
        mode: 'deep',
        id: 'h-2',
        completedAt: new Date('2026-02-01T10:00:00.000Z'),
      });
      const r3 = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'h-3',
        completedAt: new Date('2026-03-01T10:00:00.000Z'),
      });

      const { result } = renderHook(() => useResultHistory(), {
        wrapper: StrictMode,
      });

      act(() => {
        result.current.addReport(r1, 'První');
        result.current.addReport(r2, 'Druhý');
        result.current.addReport(r3, 'Třetí');
      });

      // Same-tick 2x toggleSelectForCompare + getComparisonReports() returns both immediately
      const pairHolder: { value: [MindMapReport, MindMapReport] | null } = {
        value: null,
      };
      act(() => {
        result.current.toggleSelectForCompare('h-1');
        result.current.toggleSelectForCompare('h-2');
        pairHolder.value = result.current.getComparisonReports();
      });

      expect(pairHolder.value).not.toBeNull();
      expect(pairHolder.value?.[0].id).toBe('h-2');
      expect(pairHolder.value?.[1].id).toBe('h-1');
      expect(result.current.selectedIds).toEqual(['h-1', 'h-2']);

      // Clear, then same-tick toggle('h-1') + removeReport('h-3') preserves ['h-1']
      act(() => {
        result.current.clearSelection();
      });
      expect(result.current.selectedIds).toEqual([]);

      act(() => {
        result.current.toggleSelectForCompare('h-1');
        result.current.removeReport('h-3');
      });

      expect(result.current.history.map((item) => item.id)).toEqual([
        'h-2',
        'h-1',
      ]);
      expect(result.current.selectedIds).toEqual(['h-1']);
    });

    it('ignores stale deferred file.text() results when superseded by newer import, clearImportError, or clearAllHistory (D5)', async () => {
      const validReport = buildMindMapReport(getDemoAnswers('quick'), {
        mode: 'quick',
        id: 'race-valid-1',
        completedAt: new Date('2026-04-10T10:00:00.000Z'),
      });
      const validJson = exportReportToJson(validReport, 'Rychlý platný');

      const createDeferredFile = (name: string) => {
        let resolveText!: (text: string) => void;
        let rejectText!: (err: Error) => void;
        const textPromise = new Promise<string>((resolve, reject) => {
          resolveText = resolve;
          rejectText = reject;
        });
        const file = new File(['{}'], name, { type: 'application/json' });
        Object.defineProperty(file, 'text', {
          value: () => textPromise,
        });
        return { file, resolveText, rejectText };
      };

      const { result } = renderHook(() => useResultHistory());

      // Case 1: slow invalid file resolves AFTER fast valid import -> must not clobber importError
      const slowInvalid = createDeferredFile('slow-broken.json');
      const fastValid = createDeferredFile('fast-valid.json');

      let slowPromise!: Promise<unknown>;
      let fastPromise!: Promise<unknown>;
      act(() => {
        slowPromise = result.current.importFromFile(slowInvalid.file);
        fastPromise = result.current.importFromFile(fastValid.file);
      });

      await act(async () => {
        fastValid.resolveText(validJson);
        await fastPromise;
      });
      expect(result.current.history).toHaveLength(1);
      expect(result.current.importError).toBeNull();

      await act(async () => {
        slowInvalid.resolveText('{invalid json');
        await slowPromise;
      });
      expect(result.current.history).toHaveLength(1);
      expect(result.current.importError).toBeNull();

      // Case 2: slow invalid file resolves AFTER clearImportError() -> must not re-set importError
      const slowRejectAfterClear = createDeferredFile('slow-err.json');
      let clearRacePromise!: Promise<unknown>;
      act(() => {
        clearRacePromise = result.current.importFromFile(
          slowRejectAfterClear.file,
        );
        result.current.clearImportError();
      });

      await act(async () => {
        slowRejectAfterClear.rejectText(new Error('read failed'));
        await clearRacePromise;
      });
      expect(result.current.importError).toBeNull();

      // Case 3: slow valid file resolves AFTER clearAllHistory() -> must not resurrect history
      const slowValidAfterClear = createDeferredFile('slow-valid.json');
      let clearHistoryPromise!: Promise<unknown>;
      act(() => {
        clearHistoryPromise = result.current.importFromFile(
          slowValidAfterClear.file,
        );
        result.current.clearAllHistory();
      });

      await act(async () => {
        slowValidAfterClear.resolveText(validJson);
        await clearHistoryPromise;
      });
      expect(result.current.history).toHaveLength(0);
      expect(result.current.importError).toBeNull();
    });
  });

  describe('QuizView, QuizProgressBar & useQuizSession', () => {
    it('formats Czech ETA naturally across all remaining-time ranges', () => {
      expect(formatRemainingCzechEta(2, 'quick')).toBe('Zbývá méně než minuta');
      expect(formatRemainingCzechEta(8, 'quick')).toBe('Zbývá cca 1\u00A0minuta');
      expect(formatRemainingCzechEta(24, 'quick')).toBe('Zbývá cca 3\u00A0minuty');
      expect(formatRemainingCzechEta(64, 'deep')).toBe('Zbývá cca 10\u00A0minut');

      render(
        <QuizProgressBar
          currentIndex={4}
          answeredCount={4}
          totalQuestions={32}
          mode="quick"
        />,
      );

      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 5 z 32',
      );
      const progressBar = screen.getByTestId('quiz-progress-bar');
      expect(progressBar).toHaveAttribute('role', 'progressbar');
      expect(progressBar).toHaveAttribute('aria-valuemin', '0');
      expect(progressBar).toHaveAttribute('aria-valuemax', '100');
      expect(progressBar).toHaveAttribute('aria-valuenow', '13');
    });

    it('supports keyboard 1-5 auto-advance, Backspace/ArrowLeft back preserving answer, Q1 no-op, ArrowRight guard, and modifier/editable/inactive guards', () => {
      vi.useFakeTimers();
      mockMatchMedia({ '(prefers-reduced-motion: reduce)': false });

      render(<QuizHarness initialMode="quick" autoAdvanceDelayMs={160} withExternalInput />);

      // Inactive quiz ignores keys
      fireEvent.keyDown(window, { key: '3' });
      expect(screen.queryByTestId('quiz-view')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('harness-start'));

      const quickQuestions = getQuestionsForMode('quick');
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 1 z 32',
      );
      expect(screen.getByTestId('quiz-question-text')).toHaveTextContent(
        quickQuestions[0].text,
      );
      expect(screen.getByTestId('quiz-back-btn')).toBeDisabled();
      expect(screen.getByTestId('quiz-next-btn')).toBeDisabled();

      // Q1 Backspace & ArrowLeft are safe no-ops
      fireEvent.keyDown(window, { key: 'Backspace' });
      fireEvent.keyDown(window, { key: 'ArrowLeft' });
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 1 z 32',
      );

      // ArrowRight does nothing when Q1 is unanswered
      fireEvent.keyDown(window, { key: 'ArrowRight' });
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 1 z 32',
      );

      // Modifier keys, repeat, IME composing, and editable targets are ignored
      fireEvent.keyDown(window, { key: '4', ctrlKey: true });
      fireEvent.keyDown(window, { key: '4', metaKey: true });
      fireEvent.keyDown(window, { key: '4', altKey: true });
      fireEvent.keyDown(window, { key: '4', repeat: true });
      fireEvent.keyDown(window, { key: '4', isComposing: true });

      const extInput = screen.getByTestId('external-input');
      fireEvent.keyDown(extInput, { key: '4' });
      const extEditable = screen.getByTestId('external-editable');
      fireEvent.keyDown(extEditable, { key: '4' });

      expect(screen.getByTestId('likert-option-4')).toHaveAttribute(
        'aria-pressed',
        'false',
      );

      // Press '4' -> selects option 4 and auto-advances after 160ms
      fireEvent.keyDown(window, { key: '4' });
      expect(screen.getByTestId('likert-option-4')).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      act(() => {
        vi.advanceTimersByTime(160);
      });

      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 2 z 32',
      );
      expect(screen.getByTestId('quiz-question-text')).toHaveTextContent(
        quickQuestions[1].text,
      );

      // Backspace returns to Q1 preserving selected answer 4
      fireEvent.keyDown(window, { key: 'Backspace' });
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 1 z 32',
      );
      expect(screen.getByTestId('likert-option-4')).toHaveAttribute(
        'aria-pressed',
        'true',
      );

      // ArrowRight now advances because Q1 is already answered
      fireEvent.keyDown(window, { key: 'ArrowRight' });
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 2 z 32',
      );

      // Select answer 2 on Q2 via click, advance, then ArrowLeft back
      fireEvent.click(screen.getByTestId('likert-option-2'));
      act(() => {
        vi.advanceTimersByTime(160);
      });
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 3 z 32',
      );

      fireEvent.keyDown(window, { key: 'ArrowLeft' });
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 2 z 32',
      );
      expect(screen.getByTestId('likert-option-2')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('preserves draft on exit and resumes at saved question without losing answers', () => {
      vi.useFakeTimers();
      mockMatchMedia({ '(prefers-reduced-motion: reduce)': false });
      const onExited = vi.fn();

      render(
        <QuizHarness
          initialMode="deep"
          autoAdvanceDelayMs={0}
          onExited={onExited}
        />,
      );

      fireEvent.click(screen.getByTestId('harness-start'));
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 1 z 64',
      );

      fireEvent.click(screen.getByTestId('likert-option-5'));
      fireEvent.click(screen.getByTestId('likert-option-3'));
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 3 z 64',
      );

      fireEvent.click(screen.getByTestId('quiz-exit-btn'));
      expect(onExited).toHaveBeenCalledTimes(1);
      expect(screen.queryByTestId('quiz-view')).not.toBeInTheDocument();

      const saved = loadDraft();
      expect(saved).not.toBeNull();
      expect(saved?.mode).toBe('deep');
      expect(saved?.currentIndex).toBe(2);
      expect(Object.keys(saved?.answers ?? {})).toHaveLength(2);

      // Resume restores exact state
      fireEvent.click(screen.getByTestId('harness-resume'));
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 3 z 64',
      );
      fireEvent.click(screen.getByTestId('quiz-back-btn'));
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 2 z 64',
      );
      expect(screen.getByTestId('likert-option-3')).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    it('deduplicates final-question rapid double-click and quiz-next-btn clicks so onComplete fires strictly once and clears draft', () => {
      vi.useFakeTimers();
      mockMatchMedia({ '(prefers-reduced-motion: reduce)': false });

      const quickQuestions = getQuestionsForMode('quick');
      const prefilledAnswers: AnswerMap = {};
      for (let i = 0; i < quickQuestions.length - 1; i += 1) {
        prefilledAnswers[quickQuestions[i].id] = 4;
      }
      saveDraft({
        mode: 'quick',
        currentIndex: quickQuestions.length - 1,
        answers: prefilledAnswers,
      });

      const onComplete = vi.fn();
      render(
        <QuizHarness
          initialMode="quick"
          autoAdvanceDelayMs={160}
          onComplete={onComplete}
        />,
      );

      fireEvent.click(screen.getByTestId('harness-resume'));
      expect(screen.getByTestId('quiz-counter')).toHaveTextContent(
        'Otázka 32 z 32',
      );
      expect(screen.getByTestId('quiz-next-btn')).toHaveTextContent(
        'Zobrazit výsledek',
      );

      // Rapidly double-click option 5 AND click finish button before 160ms elapses
      const option5 = screen.getByTestId('likert-option-5');
      fireEvent.click(option5);
      fireEvent.click(option5);
      fireEvent.click(screen.getByTestId('quiz-next-btn'));

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(onComplete).toHaveBeenCalledTimes(1);
      const report = onComplete.mock.calls[0][0] as MindMapReport;
      expect(report.mode).toBe('quick');
      expect(report.isDemo).toBe(false);
      expect(report.scoring.isComplete).toBe(true);
      expect(report.scoring.answeredQuestions).toBe(32);
      expect(loadDraft()).toBeNull();
    });

    it('cancels pending auto-advance timer cleanly on unmount with zero warnings', () => {
      vi.useFakeTimers();
      mockMatchMedia({ '(prefers-reduced-motion: reduce)': false });

      const { unmount } = render(
        <QuizHarness initialMode="quick" autoAdvanceDelayMs={160} />,
      );

      fireEvent.click(screen.getByTestId('harness-start'));
      fireEvent.click(screen.getByTestId('likert-option-4'));

      unmount();

      act(() => {
        vi.advanceTimersByTime(500);
      });
    });

    it('keeps newer in-memory progress on exitQuiz and resumeDraft under QuotaExceededError storage', () => {
      const quickQuestions = getQuestionsForMode('quick');
      saveDraft({
        mode: 'quick',
        currentIndex: 0,
        answers: { [quickQuestions[0].id]: 1 },
      });

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage({ setItem: setItemMock }, () => {
        const { result } = renderHook(() =>
          useQuizSession({ autoAdvanceDelayMs: 0, keyboardEnabled: false }),
        );

        act(() => {
          expect(result.current.resumeDraft()).toBe(true);
        });
        act(() => {
          result.current.selectAnswer(5);
        });
        act(() => {
          result.current.selectAnswer(4);
        });
        act(() => {
          result.current.exitQuiz();
        });

        expect(setItemMock).toHaveBeenCalled();
        expect(result.current.isActive).toBe(false);
        expect(result.current.draft?.currentIndex).toBe(2);
        expect(result.current.draft?.answers).toEqual({
          [quickQuestions[0].id]: 5,
          [quickQuestions[1].id]: 4,
        });

        act(() => {
          expect(result.current.resumeDraft()).toBe(true);
        });

        expect(result.current.isActive).toBe(true);
        expect(result.current.currentIndex).toBe(2);
        expect(result.current.answers).toEqual({
          [quickQuestions[0].id]: 5,
          [quickQuestions[1].id]: 4,
        });
      });
    });

    it('returns null from finishQuiz while inactive without calling onComplete or clearing saved draft', () => {
      const quickQuestions = getQuestionsForMode('quick');
      saveDraft({
        mode: 'quick',
        currentIndex: 2,
        answers: {
          [quickQuestions[0].id]: 4,
          [quickQuestions[1].id]: 3,
        },
      });

      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useQuizSession({ onComplete, keyboardEnabled: false }),
      );

      expect(result.current.isActive).toBe(false);

      let finished: MindMapReport | null = null;
      act(() => {
        finished = result.current.finishQuiz();
      });

      expect(finished).toBeNull();
      expect(onComplete).not.toHaveBeenCalled();
      expect(result.current.hasDraft).toBe(true);
      const persistedDraft = loadDraft();
      expect(persistedDraft).not.toBeNull();
      expect(persistedDraft?.answers).toEqual({
        [quickQuestions[0].id]: 4,
        [quickQuestions[1].id]: 3,
      });
    });

    it('treats exitQuiz while inactive as a strict no-op after finishQuiz and after exitQuiz + discardDraft', () => {
      const onComplete = vi.fn();
      const { result } = renderHook(() =>
        useQuizSession({
          onComplete,
          autoAdvanceDelayMs: 0,
          keyboardEnabled: false,
        }),
      );

      // Case 1: after finishQuiz()
      act(() => {
        result.current.startQuiz('quick');
      });
      act(() => {
        result.current.selectAnswer(4);
      });
      act(() => {
        result.current.finishQuiz();
      });

      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(result.current.isActive).toBe(false);
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.draft).toBeNull();
      expect(result.current.answers).toEqual({});
      expect(loadDraft()).toBeNull();

      act(() => {
        result.current.exitQuiz();
      });

      expect(result.current.isActive).toBe(false);
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.draft).toBeNull();
      expect(result.current.answers).toEqual({});
      expect(loadDraft()).toBeNull();

      // Case 2: after exitQuiz() -> discardDraft()
      act(() => {
        result.current.startQuiz('quick');
      });
      act(() => {
        result.current.selectAnswer(3);
      });
      act(() => {
        result.current.exitQuiz();
      });
      expect(result.current.isActive).toBe(false);
      expect(result.current.hasDraft).toBe(true);
      expect(loadDraft()).not.toBeNull();

      act(() => {
        result.current.discardDraft();
      });
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.draft).toBeNull();
      expect(result.current.answers).toEqual({});
      expect(loadDraft()).toBeNull();

      act(() => {
        result.current.exitQuiz();
      });
      expect(result.current.isActive).toBe(false);
      expect(result.current.hasDraft).toBe(false);
      expect(result.current.draft).toBeNull();
      expect(result.current.answers).toEqual({});
      expect(loadDraft()).toBeNull();
    });

    it('does not resurrect a discarded draft via resumeDraft when localStorage removeItem fails with QuotaExceededError', () => {
      const quickQuestions = getQuestionsForMode('quick');
      saveDraft({
        mode: 'quick',
        currentIndex: 1,
        answers: { [quickQuestions[0].id]: 3 },
      });

      const setItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });
      const removeItemMock = vi.fn(() => {
        throw new DOMException('Quota exceeded', 'QuotaExceededError');
      });

      withMockedLocalStorage(
        { setItem: setItemMock, removeItem: removeItemMock },
        () => {
          const { result } = renderHook(() =>
            useQuizSession({
              autoAdvanceDelayMs: 0,
              keyboardEnabled: false,
            }),
          );

          expect(result.current.hasDraft).toBe(true);
          expect(result.current.isActive).toBe(false);

          act(() => {
            result.current.discardDraft();
          });

          expect(removeItemMock).toHaveBeenCalled();
          expect(result.current.hasDraft).toBe(false);
          expect(result.current.draft).toBeNull();
          expect(result.current.answers).toEqual({});
          // Storage still holds the undeleted stale draft
          expect(loadDraft()).not.toBeNull();

          let resumed = true;
          act(() => {
            resumed = result.current.resumeDraft();
          });

          expect(resumed).toBe(false);
          expect(result.current.isActive).toBe(false);
          expect(result.current.hasDraft).toBe(false);
          expect(result.current.draft).toBeNull();
        },
      );
    });

    it('renders exactly one semantic <h1> heading (quiz-question-text) in QuizView (D7)', () => {
      const quickQuestions = getQuestionsForMode('quick');
      const { container } = render(
        <QuizView
          mode="quick"
          question={quickQuestions[0]}
          currentIndex={0}
          answeredCount={0}
          totalQuestions={32}
          selectedValue={undefined}
          direction="forward"
          canGoBack={false}
          canGoNext={false}
          isLastQuestion={false}
          onSelectAnswer={vi.fn()}
          onGoBack={vi.fn()}
          onGoNext={vi.fn()}
          onExit={vi.fn()}
        />,
      );

      const h1Elements = container.querySelectorAll('h1');
      expect(h1Elements).toHaveLength(1);
      expect(h1Elements[0]).toBe(screen.getByTestId('quiz-question-text'));
      expect(h1Elements[0]).toHaveAttribute('id', 'quiz-question-heading');
      expect(h1Elements[0]).toHaveTextContent(quickQuestions[0].text);
    });
  });
});
