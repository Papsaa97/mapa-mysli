import { Info, Lock } from 'lucide-react';

export interface DisclaimerFooterProps {
  className?: string;
}

export function DisclaimerFooter({ className = '' }: DisclaimerFooterProps) {
  return (
    <footer
      className={`print-avoid-break mt-16 border-t border-[var(--border-subtle)] bg-[var(--bg-subtle)]/55 ${className}`.trim()}
    >
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="flex min-w-0 items-start gap-3">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1.5">
              <h2 className="text-xs font-bold tracking-wider text-[var(--ink-primary)] uppercase">
                Upozornění k interpretaci
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                „Mapa Mysli“ slouží k osobní sebereflexi a hlubšímu porozumění
                vlastnímu stylu myšlení a rozhodování. Nejde o klinickou ani
                lékařskou diagnostiku a žádný pól měřených os není lepší ani
                horší.
              </p>
            </div>
          </div>

          <div className="flex min-w-0 items-start gap-3">
            <Lock
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-1.5">
              <h2 className="text-xs font-bold tracking-wider text-[var(--ink-primary)] uppercase">
                Soukromí bez kompromisů
              </h2>
              <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                Veškeré výpočty, rozpracované dotazníky i historie výsledků
                běží 100{'\u00A0'}% lokálně ve vašem prohlížeči. Žádná data se
                neodesílají na externí servery a není vyžadována žádná
                registrace.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-6 border-t border-[var(--border-subtle)] pt-4 text-xs leading-relaxed text-[var(--ink-secondary)]">
          Psychometrická struktura je inspirována šestifaktorovým modelem
          osobnosti HEXACO doplněným o osu kognitivního stylu a vztahu k riziku.
        </p>
      </div>
    </footer>
  );
}
