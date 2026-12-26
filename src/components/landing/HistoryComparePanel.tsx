import { useId, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Eye,
  GitCompareArrows,
  History,
  Trash2,
  Upload,
} from 'lucide-react';
import type { SavedReportRecord } from '../../types/mindMap';

export interface HistoryComparePanelProps {
  history: SavedReportRecord[];
  selectedIds: string[];
  canCompare: boolean;
  importError: string | null;
  onOpenReport: (id: string) => void;
  onDeleteReport: (id: string) => void;
  onToggleSelect: (id: string) => void;
  onCompare: () => void;
  onImportFile: (file: File) => void | Promise<unknown>;
  onClearHistory?: () => void;
}

function formatCzechDateTime(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return 'Neznámé datum';
  }
  try {
    return new Intl.DateTimeFormat('cs-CZ', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(parsed);
  } catch {
    return parsed.toLocaleDateString('cs-CZ');
  }
}

export function HistoryComparePanel({
  history,
  selectedIds,
  canCompare,
  importError,
  onOpenReport,
  onDeleteReport,
  onToggleSelect,
  onCompare,
  onImportFile,
  onClearHistory,
}: HistoryComparePanelProps) {
  const importInputId = useId();

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) {
      void onImportFile(file);
    }
  };

  return (
    <section
      data-testid="history-panel"
      aria-labelledby="history-panel-heading"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-7"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[var(--accent-primary)] uppercase">
            <History className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Vaše uložené výsledky</span>
          </div>
          <h2
            id="history-panel-heading"
            className="font-display text-2xl text-[var(--ink-primary)]"
          >
            Historie výsledků a porovnání v čase
          </h2>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
            Dokončené profily se ukládají lokálně v tomto prohlížeči. Kdykoli
            můžete načíst zálohu JSON nebo porovnat dva výsledky vedle sebe.
          </p>
        </div>

        <div className="shrink-0">
          <input
            id={importInputId}
            type="file"
            accept=".json,application/json"
            data-testid="import-json-input"
            className="peer sr-only"
            onChange={handleFileChange}
          />
          <label
            htmlFor={importInputId}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2.5 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] peer-focus-visible:border-[var(--accent-primary)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--accent-primary)]"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Načíst zálohu JSON</span>
          </label>
        </div>
      </div>

      {importError ? (
        <div
          data-testid="import-json-error"
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-soft)] px-4 py-3 text-sm text-[var(--danger)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 break-words">{importError}</span>
        </div>
      ) : null}

      {history.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 px-5 py-6 text-sm leading-relaxed text-[var(--ink-secondary)]">
          Zatím zde nemáte žádný uložený výsledek. Po dokončení rychlého nebo
          hloubkového testu se váš profil zobrazí přímo tady, případně můžete
          načíst dříve uloženou zálohu JSON.
        </div>
      ) : (
        <>
          {history.length >= 2 ? (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)]/65 px-4 py-3">
              <p className="min-w-0 text-sm text-[var(--ink-secondary)] tabular-nums">
                Vybráno {selectedIds.length} ze 2 profilů k porovnání
              </p>
              <button
                type="button"
                data-testid="compare-results-btn"
                disabled={!canCompare}
                onClick={onCompare}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-sm font-bold text-[var(--accent-on-primary)] transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <GitCompareArrows
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <span>Porovnat vybrané výsledky</span>
              </button>
            </div>
          ) : null}

          <ul className="mt-4 space-y-3">
            {history.map((item) => {
              const isSelected = selectedIds.includes(item.id);
              const modeLabel =
                item.mode === 'quick' ? 'Rychlý profil' : 'Hloubkový profil';

              return (
                <li
                  key={item.id}
                  data-testid="history-item"
                  className={`flex flex-col gap-3 rounded-xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between ${
                    isSelected
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]/50'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <label className="-ml-2 -mt-1 inline-flex min-h-10 min-w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(item.id)}
                        aria-label={`Vybrat výsledek ${item.archetypeName} k porovnání`}
                        className="h-6 w-6 shrink-0 cursor-pointer accent-[var(--accent-primary)]"
                      />
                    </label>
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 max-w-full flex-wrap items-baseline gap-x-2.5 gap-y-1">
                        <p className="min-w-0 max-w-full font-display text-lg text-[var(--ink-primary)] [overflow-wrap:anywhere]">
                          {item.archetypeName}
                        </p>
                        {item.label ? (
                          <span className="min-w-0 max-w-full text-sm font-bold text-[var(--accent-primary)] [overflow-wrap:anywhere]">
                            {item.label}
                          </span>
                        ) : null}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-secondary)] tabular-nums">
                        <span>{formatCzechDateTime(item.completedAtIso)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-0.5 font-bold text-[var(--ink-primary)]">
                          {modeLabel}
                        </span>
                        {item.isDemo ? (
                          <span className="rounded-full bg-[var(--accent-warm-soft)] px-2.5 py-0.5 font-bold text-[var(--accent-warm)]">
                            Ukázkový profil
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenReport(item.id)}
                      aria-label={`Otevřít výsledek ${item.archetypeName}`}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)]"
                    >
                      <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Otevřít</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteReport(item.id)}
                      aria-label={`Smazat výsledek ${item.archetypeName}`}
                      className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-sm font-bold text-[var(--ink-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Smazat</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          {onClearHistory && history.length >= 2 ? (
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={onClearHistory}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[var(--ink-secondary)] transition-colors hover:text-[var(--danger)]"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Smazat celou historii</span>
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
