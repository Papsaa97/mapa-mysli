import { useCallback, useEffect, useMemo, useState } from 'react';
import { CompareView } from './components/compare/CompareView';
import { LandingView } from './components/landing/LandingView';
import {
  ExplorationGate,
  ExplorationView,
} from './components/exploration/ExplorationView';
import { DisclaimerFooter } from './components/layout/DisclaimerFooter';
import { Header } from './components/layout/Header';
import { IntimacyView } from './components/intimacy/IntimacyView';
import { PairView } from './components/pair/PairView';
import { QuizView } from './components/quiz/QuizView';
import { ReportView } from './components/report/ReportView';
import { getDemoExplorationAnswers } from './data/exploration';
import { getDemoAnswers } from './data/questions';
import { buildMindMapReport } from './engine/archetypes';
import {
  isExplorationWanted,
  setExplorationWanted,
  useExploration,
} from './hooks/useExploration';
import { useQuizSession } from './hooks/useQuizSession';
import { useResultHistory } from './hooks/useResultHistory';
import { useTheme } from './hooks/useTheme';
import type {
  ExplorationResult,
  MindMapReport,
  TestMode,
} from './types/mindMap';
import {
  hasSharedHash,
  readSharedHash,
  recallFriend,
  rememberFriend,
  type SharedProfile,
} from './utils/share';

type AppView = 'landing' | 'quiz' | 'report' | 'compare' | 'pair' | 'gate' | 'exploration' | 'intimacy';

function scrollToTop(): void {
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
    try {
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      try {
        window.scrollTo(0, 0);
      } catch {
        // Ignore scroll errors in non-scrolling environments.
      }
    }
  }
}

function readInitialFriend(): SharedProfile | null {
  if (typeof window === 'undefined') {
    return null;
  }
  return hasSharedHash(window.location.hash)
    ? readSharedHash(window.location.hash)
    : recallFriend();
}

function clearSharedHash(): void {
  try {
    if (hasSharedHash(window.location.hash)) {
      window.history.replaceState(
        null,
        '',
        window.location.pathname + window.location.search,
      );
    }
  } catch {
    // Adresa se nedá upravit například v náhledu, na funkci to nemá vliv.
  }
}

export function App() {
  const { theme, toggleTheme } = useTheme();
  const [friend, setFriend] = useState<SharedProfile | null>(readInitialFriend);
  const [brokenLink, setBrokenLink] = useState(
    () =>
      typeof window !== 'undefined' &&
      hasSharedHash(window.location.hash) &&
      readInitialFriend() === null,
  );
  const [view, setView] = useState<AppView>(() =>
    friend !== null && hasSharedHash(window.location.hash) ? 'pair' : 'landing',
  );
  const [activeReport, setActiveReport] = useState<MindMapReport | null>(null);
  const [comparisonPair, setComparisonPair] = useState<
    [MindMapReport, MindMapReport] | null
  >(null);

  const {
    history,
    selectedIds,
    canCompare,
    importError,
    addReport,
    removeReport,
    clearAllHistory,
    openSavedReport,
    importFromFile,
    clearImportError,
    toggleSelectForCompare,
    getComparisonReports,
  } = useResultHistory();

  const handleQuizComplete = useCallback(
    (report: MindMapReport) => {
      addReport(report);
      setActiveReport(report);
      const continues = isExplorationWanted();
      setExplorationWanted(false);
      setView(continues ? 'gate' : 'report');
      scrollToTop();
    },
    [addReport],
  );

  const handleExplorationComplete = useCallback(
    (reportId: string, result: ExplorationResult) => {
      const base =
        activeReport?.id === reportId ? activeReport : openSavedReport(reportId);
      if (!base) {
        setView('landing');
        scrollToTop();
        return;
      }
      const refined = buildMindMapReport(base.answers, {
        mode: base.mode,
        id: base.id,
        completedAt: new Date(),
        exploration: result,
      });
      const label = history.find((record) => record.id === reportId)?.label;
      addReport(refined, label);
      setActiveReport(refined);
      setView('report');
      scrollToTop();
    },
    [activeReport, addReport, history, openSavedReport],
  );

  const exploration = useExploration(handleExplorationComplete);

  const quiz = useQuizSession({
    onComplete: handleQuizComplete,
    keyboardEnabled: view === 'quiz',
  });

  useEffect(() => {
    rememberFriend(friend);
  }, [friend]);

  // Odkaz od kamaráda otevřený v už běžící aplikaci.
  useEffect(() => {
    const handleHashChange = () => {
      if (!hasSharedHash(window.location.hash)) {
        return;
      }
      const incoming = readSharedHash(window.location.hash);
      setBrokenLink(incoming === null);
      setFriend(incoming);
      quiz.exitQuiz();
      setView(incoming === null ? 'landing' : 'pair');
      scrollToTop();
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [quiz]);

  /** Vlastní krajina pro porovnání: právě otevřený, jinak nejnovější výsledek. */
  const ownProfile = useMemo(() => {
    if (activeReport !== null && !activeReport.isDemo) {
      return {
        vector: activeReport.scoring.profileVector,
        mode: activeReport.mode,
      };
    }
    const latest = history.find((record) => !record.isDemo);
    return latest ? { vector: latest.profileVector, mode: latest.mode } : null;
  }, [activeReport, history]);

  const handleOpenFriend = useCallback(() => {
    setView('pair');
    scrollToTop();
  }, []);

  const handleDismissFriend = useCallback(() => {
    setFriend(null);
    clearSharedHash();
  }, []);

  const handleStartExploration = useCallback(
    (reportId: string) => {
      const report =
        activeReport?.id === reportId ? activeReport : openSavedReport(reportId);
      if (!report) {
        return;
      }
      setActiveReport(report);
      exploration.start(reportId);
      setView('exploration');
      scrollToTop();
    },
    [activeReport, exploration, openSavedReport],
  );

  const handleNavigateHome = useCallback(() => {
    exploration.pause();
    quiz.exitQuiz();
    setView('landing');
    scrollToTop();
  }, [exploration, quiz]);

  const handleStartQuiz = useCallback(
    (mode: TestMode, continuesWithExploration = false) => {
      setExplorationWanted(continuesWithExploration);
      clearImportError();
      quiz.startQuiz(mode);
      setView('quiz');
      scrollToTop();
    },
    [clearImportError, quiz],
  );

  const handleResumeDraft = useCallback(() => {
    if (quiz.resumeDraft()) {
      clearImportError();
      setView('quiz');
      scrollToTop();
    }
  }, [clearImportError, quiz]);

  const handleShowDemo = useCallback(() => {
    const demoReport = buildMindMapReport(getDemoAnswers('deep'), {
      mode: 'deep',
      isDemo: true,
      exploration: { answers: getDemoExplorationAnswers(), rushedCount: 0 },
    });
    setActiveReport(demoReport);
    setView('report');
    scrollToTop();
  }, []);

  const handleOpenHistoryReport = useCallback(
    (id: string) => {
      const report = openSavedReport(id);
      if (report) {
        setActiveReport(report);
        setView('report');
        scrollToTop();
      }
    },
    [openSavedReport],
  );

  const handleCompareHistory = useCallback(() => {
    const pair = getComparisonReports();
    if (pair) {
      setComparisonPair(pair);
      setView('compare');
      scrollToTop();
    }
  }, [getComparisonReports]);

  const handleOpenReportFromCompare = useCallback((report: MindMapReport) => {
    setActiveReport(report);
    setView('report');
    scrollToTop();
  }, []);

  const handleOpenIntimacy = useCallback(() => {
    setView('intimacy');
    scrollToTop();
  }, []);

  const renderMainContent = () => {
    if (view === 'intimacy') {
      return <IntimacyView onExit={handleNavigateHome} />;
    }

    if (view === 'quiz' && quiz.isActive && quiz.currentQuestion !== null) {
      return (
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
          onExit={handleNavigateHome}
        />
      );
    }

    if (view === 'gate' && activeReport !== null) {
      return (
        <ExplorationGate
          onContinue={() => handleStartExploration(activeReport.id)}
          onShowResult={() => {
            setView('report');
            scrollToTop();
          }}
        />
      );
    }

    if (view === 'exploration' && exploration.item !== null) {
      return (
        <ExplorationView exploration={exploration} onExit={handleNavigateHome} />
      );
    }

    if (view === 'report' && activeReport !== null) {
      return (
        <ReportView
          report={activeReport}
          onNewTest={handleNavigateHome}
          friend={friend}
          onOpenFriend={handleOpenFriend}
          onStartExploration={handleStartExploration}
          explorationAnswered={
            exploration.draft?.reportId === activeReport.id
              ? Object.keys(exploration.draft.answers).length
              : 0
          }
        />
      );
    }

    if (view === 'compare' && comparisonPair !== null) {
      return (
        <CompareView
          current={comparisonPair[0]}
          baseline={comparisonPair[1]}
          onBack={handleNavigateHome}
          onOpenReport={handleOpenReportFromCompare}
        />
      );
    }

    if (view === 'pair' && friend !== null) {
      return (
        <PairView
          friend={friend}
          own={ownProfile}
          onBack={handleNavigateHome}
          onStartQuiz={handleStartQuiz}
        />
      );
    }

    return (
      <LandingView
        draft={quiz.draft}
        history={history}
        selectedHistoryIds={selectedIds}
        canCompareHistory={canCompare}
        importError={importError}
        friend={friend}
        brokenLink={brokenLink}
        onOpenFriend={handleOpenFriend}
        onDismissFriend={handleDismissFriend}
        onStartQuiz={handleStartQuiz}
        explorationDraft={exploration.draft}
        onResumeExploration={handleStartExploration}
        onDiscardExploration={exploration.discard}
        onShowDemo={handleShowDemo}
        onOpenIntimacy={handleOpenIntimacy}
        onResumeDraft={handleResumeDraft}
        onDiscardDraft={quiz.discardDraft}
        onOpenHistoryReport={handleOpenHistoryReport}
        onDeleteHistoryReport={removeReport}
        onToggleSelectHistory={toggleSelectForCompare}
        onCompareHistory={handleCompareHistory}
        onImportJsonFile={importFromFile}
        onClearHistory={clearAllHistory}
      />
    );
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)]">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigateHome={handleNavigateHome}
      />
      <main className="flex-1">{renderMainContent()}</main>
      {view === 'exploration' || view === 'intimacy' ? null : <DisclaimerFooter />}
    </div>
  );
}

export default App;
