import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Info,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { formatReportForTts } from '../../engine/ttsFormatter';
import {
  TTS_RATES,
  useSpeechSynthesis,
  type TtsRate,
} from '../../hooks/useSpeechSynthesis';
import type { MindMapReport } from '../../types/mindMap';

export interface AudioReportPlayerProps {
  report: MindMapReport;
}

interface CopyFeedbackState {
  message: string;
  isError: boolean;
}

const RATE_LABELS: Readonly<Record<TtsRate, string>> = {
  0.9: '0,9×',
  1: '1,0×',
  1.25: '1,25×',
  1.5: '1,5×',
};

async function copyTextToClipboard(
  text: string,
  shouldFallback?: () => boolean,
): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to temporary textarea copy fallback.
    }
  }

  if (shouldFallback && !shouldFallback()) {
    return false;
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  let textarea: HTMLTextAreaElement | null = null;
  try {
    textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok =
      typeof document.execCommand === 'function'
        ? document.execCommand('copy')
        : false;
    return ok;
  } catch {
    return false;
  } finally {
    if (textarea && textarea.parentNode) {
      textarea.parentNode.removeChild(textarea);
    }
  }
}

export function AudioReportPlayer({ report }: AudioReportPlayerProps) {
  const ttsOutput = useMemo(() => formatReportForTts(report), [report]);
  const {
    isSupported,
    hasVoices,
    hasCzechVoice,
    canSpeak,
    selectedVoice,
    status,
    seemsSilent,
    activeParagraphIndex,
    rate,
    play,
    togglePause,
    stop,
    setRate,
  } = useSpeechSynthesis(ttsOutput.paragraphs, report.id);

  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const copyRequestIdRef = useRef<number>(0);
  const transcriptRef = useRef<HTMLDivElement | null>(null);

  // Čtený odstavec drží v okně přepisu, aniž by hýbal celou stránkou.
  useEffect(() => {
    const box = transcriptRef.current;
    const paragraph =
      activeParagraphIndex === null
        ? undefined
        : box?.children.item(activeParagraphIndex);
    if (box && paragraph instanceof HTMLElement) {
      box.scrollTop = Math.max(0, paragraph.offsetTop - 12);
    }
  }, [activeParagraphIndex]);

  const activeReportIdRef = useRef<string>(report.id);
  activeReportIdRef.current = report.id;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      copyRequestIdRef.current += 1;
      if (feedbackTimerRef.current !== null) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    copyRequestIdRef.current += 1;
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
      feedbackTimerRef.current = null;
    }
    setCopyFeedback(null);
  }, [report.id]);

  const handleCopyTtsText = useCallback(async () => {
    const requestId = ++copyRequestIdRef.current;
    const startedForReportId = activeReportIdRef.current;
    const isCurrentRequest = () =>
      isMountedRef.current &&
      copyRequestIdRef.current === requestId &&
      activeReportIdRef.current === startedForReportId;

    const copied = await copyTextToClipboard(
      ttsOutput.fullText,
      isCurrentRequest,
    );
    if (!isCurrentRequest()) {
      return;
    }
    if (feedbackTimerRef.current !== null) {
      clearTimeout(feedbackTimerRef.current);
    }
    setCopyFeedback(
      copied
        ? {
            message: 'Text byl zkopírován do schránky.',
            isError: false,
          }
        : {
            message:
              'Nepodařilo se zkopírovat text do schránky. Zkuste to prosím znovu.',
            isError: true,
          },
    );
    feedbackTimerRef.current = setTimeout(() => {
      if (!isMountedRef.current || copyRequestIdRef.current !== requestId) {
        return;
      }
      setCopyFeedback(null);
      feedbackTimerRef.current = null;
    }, 4000);
  }, [ttsOutput.fullText]);

  const fallbackMessage = useMemo(() => {
    if (!isSupported) {
      return 'Váš prohlížeč nepodporuje vestavěné hlasové předčítání. Můžete však kdykoli použít tlačítko „Zkopírovat text“ a přehrát si report ve vlastní hlasové čtečce.';
    }
    if (!hasVoices) {
      return 'V prohlížeči momentálně není dostupný žádný hlas pro předčítání. Použijte tlačítko „Zkopírovat text“ a vložte čistý mluvený text do vlastní čtečky.';
    }
    if (!hasCzechVoice) {
      return 'V systému nebyl nalezen český hlas (cs-CZ), proto může být výslovnost omezená. Přehrávání můžete spustit i přesto, nebo použít tlačítko „Zkopírovat text“.';
    }
    return null;
  }, [hasCzechVoice, hasVoices, isSupported]);

  return (
    <section
      id="sekce-audio"
      data-testid="audio-report-player"
      aria-labelledby="audio-player-heading"
      className="no-print scroll-mt-24 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:scroll-mt-36 sm:p-7"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2
            id="audio-player-heading"
            className="flex items-center gap-2 font-display text-3xl text-[var(--ink-primary)] sm:text-4xl"
          >
            {canSpeak ? (
              <Volume2
                className="h-6 w-6 shrink-0 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
            ) : (
              <VolumeX
                className="h-6 w-6 shrink-0 text-[var(--ink-secondary)]"
                aria-hidden="true"
              />
            )}
            <span>Poslechnout si výsledek</span>
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Celý výsledek přečtený nahlas.
            {selectedVoice ? ` Aktivní hlas: ${selectedVoice.name}.` : ''}
          </p>
        </div>

        <button
          type="button"
          data-testid="tts-copy-btn"
          onClick={() => void handleCopyTtsText()}
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--accent-primary)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-bold text-[var(--accent-primary)] transition-colors hover:bg-[var(--accent-soft)] sm:w-auto"
        >
          {copyFeedback !== null && !copyFeedback.isError ? (
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>Zkopírovat text</span>
        </button>
      </div>

      {copyFeedback ? (
        <p
          data-testid="tts-copy-feedback"
          role={copyFeedback.isError ? 'alert' : 'status'}
          aria-live={copyFeedback.isError ? 'assertive' : 'polite'}
          className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-bold sm:text-sm ${
            copyFeedback.isError
              ? 'border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger)]'
              : 'border-[var(--accent-primary)]/40 bg-[var(--accent-soft)] text-[var(--accent-primary)]'
          }`}
        >
          {copyFeedback.message}
        </p>
      ) : null}

      {fallbackMessage ? (
        <div
          data-testid="tts-fallback-notice"
          role="status"
          className="mt-4 flex items-start gap-2.5 border-l-4 border-[var(--trail-yellow)] pl-4 text-sm leading-relaxed text-[var(--ink-primary)] sm:text-sm"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
            aria-hidden="true"
          />
          <p className="min-w-0 break-words">{fallbackMessage}</p>
        </div>
      ) : null}

      {status === 'playing' ? (
        <p
          data-testid="tts-silent-hint"
          role="status"
          className={`mt-4 text-sm leading-relaxed ${
            seemsSilent
              ? 'border-l-4 border-[var(--trail-yellow)] pl-4 text-[var(--ink-primary)]'
              : 'text-[var(--ink-secondary)]'
          }`}
        >
          {seemsSilent
            ? 'Hlas se nerozběhl. Vypněte tichý režim telefonu, přidejte hlasitost médií a zkuste přehrávání zastavit a spustit znovu.'
            : 'Neslyšíte nic? Zkontrolujte tichý režim telefonu a hlasitost.'}
        </p>
      ) : null}

      {/* Transport & speed controls */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/80 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="tts-play-btn"
            disabled={!canSpeak || status === 'playing'}
            onClick={play}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{status === 'paused' ? 'Pokračovat' : 'Přehrát'}</span>
          </button>

          <button
            type="button"
            data-testid="tts-pause-btn"
            disabled={status === 'idle' || (status === 'paused' && !canSpeak)}
            aria-pressed={status === 'paused'}
            onClick={togglePause}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Pause className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{status === 'paused' ? 'Pokračovat' : 'Pozastavit'}</span>
          </button>

          <button
            type="button"
            data-testid="tts-stop-btn"
            disabled={status === 'idle'}
            onClick={stop}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Square className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Zastavit</span>
          </button>
        </div>

        <div
          role="group"
          aria-label="Rychlost čtení"
          className="flex flex-wrap items-center gap-1.5"
        >
          <span className="mr-1 text-xs font-bold text-[var(--ink-secondary)]">
            Rychlost:
          </span>
          {TTS_RATES.map((optionRate) => {
            const isSelected = rate === optionRate;
            return (
              <button
                key={optionRate}
                type="button"
                data-testid={`tts-speed-${optionRate}`}
                aria-pressed={isSelected}
                onClick={() => setRate(optionRate)}
                className={`inline-flex min-h-9 min-w-[3.25rem] items-center justify-center rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-on-primary)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--ink-primary)] hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]'
                }`}
              >
                {RATE_LABELS[optionRate]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Synchronized spoken transcript with live paragraph highlighting */}
      <div className="mt-5 space-y-2.5">
        <p className="text-xs font-bold text-[var(--ink-secondary)]">
          Přepis mluveného textu ({ttsOutput.paragraphs.length}
          {'\u00A0'}odstavců)
        </p>

        <div
          ref={transcriptRef}
          tabIndex={0}
          role="region"
          aria-label="Přepis mluveného textu"
          className="relative max-h-80 space-y-2.5 overflow-y-auto border-y border-[var(--border-subtle)] py-2.5"
        >
          {ttsOutput.paragraphs.map((paragraph, index) => {
            const isSpeaking = activeParagraphIndex === index;
            return (
              <div
                key={paragraph.id}
                data-testid={`tts-paragraph-${index}`}
                data-speaking={isSpeaking ? 'true' : 'false'}
                aria-current={isSpeaking ? 'true' : undefined}
                className={`min-w-0 rounded-xl border p-3.5 transition-colors sm:p-4 ${
                  isSpeaking
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-[var(--ink-primary)] break-words">
                    {paragraph.heading}
                  </h3>
                  {isSpeaking ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent-on-primary)]">
                      <Volume2
                        className="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        {status === 'paused' ? 'Pozastaveno' : 'Právě čteno'}
                      </span>
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)] break-words">
                  {paragraph.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
