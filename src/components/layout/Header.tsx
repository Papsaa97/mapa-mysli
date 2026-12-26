import { Compass, Moon, ShieldCheck, Sun } from 'lucide-react';
import type { ThemeMode } from '../../types/mindMap';

export interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigateHome: () => void;
}

export function Header({
  theme,
  onToggleTheme,
  onNavigateHome,
}: HeaderProps) {
  const isDark = theme === 'dark';
  const toggleAriaLabel = isDark
    ? 'Přepnout na světlý režim'
    : 'Přepnout na tmavý režim';

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
        <button
          type="button"
          data-testid="brand-home-button"
          onClick={onNavigateHome}
          aria-label="Mapa Mysli – návrat na úvodní obrazovku"
          className="group flex min-w-0 items-center gap-2 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)] text-[var(--accent-primary)] transition-colors group-hover:border-[var(--accent-primary)]"
          >
            <Compass className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="truncate font-display text-lg leading-none tracking-tight text-[var(--ink-primary)] sm:text-2xl">
            Mapa Mysli
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-secondary)] sm:gap-1.5 sm:px-3 sm:text-xs">
            <ShieldCheck
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <span>100{'\u00A0'}% lokálně</span>
          </span>

          <button
            type="button"
            data-testid="theme-toggle"
            aria-pressed={isDark}
            aria-label={toggleAriaLabel}
            title={toggleAriaLabel}
            onClick={onToggleTheme}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs font-bold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:text-[var(--accent-primary)] sm:px-3.5 sm:text-sm"
          >
            {isDark ? (
              <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span className="sm:hidden">{isDark ? 'Světlý' : 'Tmavý'}</span>
            <span className="hidden sm:inline">
              {isDark ? 'Světlý režim' : 'Tmavý režim'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
