import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, LogOut } from 'lucide-react';
import { INTIMACY_ITEMS, INTIMACY_MINUTES, INTIMACY_STAGES } from '../../data/intimacy';
import { LIKERT_OPTIONS } from '../../data/questions';
import {
  buildIntimacyReport,
  deleteIntimacy,
  firstOpenIndex,
  loadIntimacy,
  saveIntimacy,
  type IntimacyAnswers,
  type IntimacyTopic,
} from '../../engine/intimacy';

const PRIMARY =
  'inline-flex min-h-12 items-center rounded-lg bg-[var(--accent-primary)] px-6 font-bold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]';
const SECONDARY =
  'inline-flex min-h-12 items-center rounded-lg border border-[var(--accent-primary)] px-6 font-bold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]';
const QUIET =
  'inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]';

const TOTAL = INTIMACY_ITEMS.length;

type Step = 'intro' | 'quiz' | 'result';

function toTop() {
  if (window.scrollY > 0) {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [isAsking, setIsAsking] = useState(false);
  if (!isAsking) {
    return (
      <button
        type="button"
        data-testid="intimacy-delete"
        onClick={() => setIsAsking(true)}
        className="inline-flex min-h-12 items-center rounded-lg px-3 font-bold text-[var(--danger)] hover:underline"
      >
        Smazat odpovědi
      </button>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button
        type="button"
        data-testid="intimacy-delete-confirm"
        onClick={onDelete}
        className="inline-flex min-h-12 items-center rounded-lg border border-[var(--danger)] px-4 font-bold text-[var(--danger)]"
      >
        Opravdu smazat
      </button>
      <button type="button" onClick={() => setIsAsking(false)} className={QUIET}>
        Nechat
      </button>
    </span>
  );
}

function Bar({ name, score }: { name: string; score: number }) {
  return (
    <div>
      <p className="flex items-baseline justify-between gap-4 text-sm text-[var(--ink-secondary)]">
        <span>{name}</span>
        <span className="tabular-nums">
          {score}
          {'\u00A0'}%
        </span>
      </p>
      <div aria-hidden="true" className="mt-1 h-2 bg-[var(--border-subtle)]">
        <div className="h-full bg-[var(--trail-red)]" style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

function Topic({ topic }: { topic: IntimacyTopic }) {
  return (
    <section data-testid={`intimacy-topic-${topic.id}`} className="space-y-3">
      <h3 className="font-display text-2xl leading-tight text-[var(--ink-primary)]">
        {topic.title}
      </h3>
      <div className="space-y-2.5">
        {topic.poles.map((pole) => (
          <Bar key={pole.name} {...pole} />
        ))}
      </div>
      <p className="leading-relaxed text-[var(--ink-secondary)]">{topic.text}</p>
    </section>
  );
}

function IntimacyResult({
  answers,
  isSaved,
  onDelete,
  onRestart,
  onExit,
}: {
  answers: IntimacyAnswers;
  isSaved: boolean;
  onDelete: () => void;
  onRestart: () => void;
  onExit: () => void;
}) {
  const report = useMemo(() => buildIntimacyReport(answers), [answers]);
  const { persona, signs } = report;
  const leaders = signs.filter((sign) => sign.wins === signs[0].wins);

  return (
    <article
      data-testid="intimacy-result"
      className="mx-auto w-full max-w-3xl space-y-12 px-4 py-8 sm:px-6 sm:py-12"
    >
      {report.isEnough ? (
        <header className="space-y-4">
          <p className="text-[var(--ink-secondary)]">V blízkosti jste nejspíš</p>
          <h1
            data-testid="intimacy-persona"
            className="font-display text-[2.9rem] leading-[0.98] text-[var(--ink-primary)] sm:text-6xl"
          >
            {persona.name}
          </h1>
          <p className="font-display text-xl leading-snug text-[var(--ink-primary)]">
            {persona.subtitle}
          </p>
          <p className="max-w-[62ch] leading-relaxed text-[var(--ink-secondary)]">
            {persona.description}
          </p>
          {persona.id === 'harmonicky-pruvodce' ? null : (
            <p className="max-w-[62ch] text-[var(--ink-secondary)]">
              Druhá nejbližší persona:{' '}
              <strong className="text-[var(--ink-primary)]">{report.next.name}</strong>.{' '}
              {report.next.subtitle}.
            </p>
          )}
        </header>
      ) : (
        <header className="space-y-3">
          <h1 className="font-display text-4xl leading-none text-[var(--ink-primary)]">
            Na personu je odpovědí málo
          </h1>
          <p className="max-w-[60ch] leading-relaxed text-[var(--ink-secondary)]">
            Hodně otázek zůstalo přeskočených a hádat nechceme. Níže je jen to, na co
            odpovědi stačí.
          </p>
        </header>
      )}

      {report.topics.length + report.levels.length > 0 ? (
        <section className="space-y-8">
          <div className="max-w-[62ch] space-y-1">
            <h2 className="font-display text-3xl text-[var(--ink-primary)]">Co vám vyšlo</h2>
            <p className="leading-relaxed text-[var(--ink-secondary)]">
              Obě strany se měří zvlášť. Můžete mít hodně z obou i málo z obou.
            </p>
          </div>
          <div className="grid gap-10 md:grid-cols-2 md:gap-x-12">
            {report.topics.map((topic) => (
              <Topic key={topic.id} topic={topic} />
            ))}
            {report.levels.map((level) => (
              <section
                key={level.id}
                data-testid={`intimacy-level-${level.id}`}
                className="space-y-3"
              >
                <h3 className="font-display text-2xl leading-tight text-[var(--ink-primary)]">
                  {level.title}
                </h3>
                <Bar name={level.id === 'voice' ? 'Jak snadno' : 'Jak dobře'} score={level.score} />
                <p className="leading-relaxed text-[var(--ink-secondary)]">{level.text}</p>
              </section>
            ))}
          </div>
        </section>
      ) : null}

      {signs.length > 0 ? (
        <section data-testid="intimacy-signs" className="space-y-4">
          <h2 className="font-display text-3xl text-[var(--ink-primary)]">
            Podle čeho poznáte lásku
          </h2>
          {leaders.map((sign) => (
            <p key={sign.id} className="max-w-[62ch] leading-relaxed text-[var(--ink-secondary)]">
              <strong className="text-[var(--ink-primary)]">{sign.name}.</strong> {sign.text}
            </p>
          ))}
          <ul className="max-w-md space-y-1.5 text-sm text-[var(--ink-secondary)]">
            {signs.map((sign) => (
              <li key={sign.id} className="flex justify-between gap-4 tabular-nums">
                <span>{sign.name}</span>
                <span>vybráno {sign.wins}× ze 4</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.isEnough ? (
        <section className="grid gap-10 md:grid-cols-2 md:gap-x-12">
          <div className="space-y-3">
            <h2 className="font-display text-3xl text-[var(--ink-primary)]">
              Co je pro vás důležité
            </h2>
            <ul className="list-disc space-y-2 pl-5 leading-relaxed text-[var(--ink-secondary)]">
              {persona.priorities.map((priority) => (
                <li key={priority}>{priority}</li>
              ))}
            </ul>
          </div>
          <div className="space-y-3">
            <h2 className="font-display text-3xl text-[var(--ink-primary)]">Na co si dát pozor</h2>
            {persona.challenges.map((challenge) => (
              <div key={challenge.risk} className="leading-relaxed text-[var(--ink-secondary)]">
                <p className="text-[var(--ink-primary)]">{challenge.risk}</p>
                <p className="mt-1">{challenge.solution}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section
        data-testid="intimacy-talk"
        className="space-y-3 border-l-8 border-[var(--trail-yellow)] bg-[var(--bg-surface)] p-5 sm:p-7"
      >
        <h2 className="font-display text-3xl leading-none text-[var(--ink-primary)]">
          Zeptejte se jeden druhého
        </h2>
        <p className="text-[var(--ink-secondary)]">
          Otázky vybrané podle vašich odpovědí. Nejlíp fungují v klidu a mimo ložnici.
        </p>
        <ul className="list-disc space-y-2 pl-5 leading-relaxed text-[var(--ink-primary)]">
          {report.talk.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </section>

      <section className="space-y-4 border-t border-[var(--border-subtle)] pt-6">
        <p className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink-secondary)]">
          Výsledek je k zamyšlení, není to odborný posudek ani závazek. To, že vás něco láká,
          neznamená souhlas. Ten platí jen teď, pro konkrétní věc a kdykoli se dá vzít zpět.
          Pokud vás blízkost bolí, trápí nebo do ní někdo tlačí, promluvte si s lékařem nebo
          psychologem.
        </p>
        <p
          data-testid="intimacy-storage-note"
          className="max-w-[65ch] text-sm leading-relaxed text-[var(--ink-secondary)]"
        >
          {isSaved
            ? 'Odpovědi jsou uložené jen v tomto prohlížeči. Kdo ho používá s vámi, může je tu otevřít. Do odkazu pro kamaráda, zálohy ani uložených výsledků se nedostanou.'
            : 'Prohlížeč odpovědi neuložil. Po zavření stránky zmizí.'}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" data-testid="intimacy-close" onClick={onExit} className={PRIMARY}>
            Zavřít
          </button>
          <button type="button" onClick={onRestart} className={SECONDARY}>
            Vyplnit znovu
          </button>
          <DeleteButton onDelete={onDelete} />
        </div>
      </section>
    </article>
  );
}

export interface IntimacyViewProps {
  onExit: () => void;
}

/**
 * Část jen pro dospělé. Schválně nesahá na hlavní výsledek: má vlastní úložiště
 * a nic z ní se nedostane do odkazu, zálohy ani tisku a poslechu mapy.
 * Vytisknout otevřenou stránku přes prohlížeč ale jde, to je na uživateli.
 */
export function IntimacyView({ onExit }: IntimacyViewProps) {
  const [answers, setAnswers] = useState<IntimacyAnswers>(() => loadIntimacy() ?? {});
  const [step, setStep] = useState<Step>('intro');
  const [index, setIndex] = useState(0);
  const [isSaved, setIsSaved] = useState(true);

  const openIndex = firstOpenIndex(answers);
  const answeredCount = Object.keys(answers).length;
  const isDone = openIndex === TOTAL;

  const moveTo = useCallback((next: number) => {
    if (next >= TOTAL) {
      setStep('result');
    } else {
      setIndex(Math.max(0, next));
    }
  }, []);

  const record = useCallback(
    (values: IntimacyAnswers, next: number) => {
      const updated = { ...answers, ...values };
      setAnswers(updated);
      setIsSaved(saveIntimacy(updated));
      moveTo(next);
    },
    [answers, moveTo],
  );

  const reset = () => {
    deleteIntimacy();
    setAnswers({});
    setIndex(0);
  };

  useEffect(toTop, [index, step]);

  const item = INTIMACY_ITEMS[index];
  const options =
    item.type === 'pair'
      ? item.options.map((label, position) => ({ value: position + 1, label }))
      : LIKERT_OPTIONS.map(({ value, label }) => ({ value: value as number, label: label as string }));

  useEffect(() => {
    if (step !== 'quiz') {
      return undefined;
    }
    const optionCount = item.type === 'pair' ? 2 : 5;
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const value = Number.parseInt(event.key, 10);
      if (value >= 1 && value <= optionCount) {
        event.preventDefault();
        record({ [item.id]: value }, index + 1);
      } else if (event.key === 'Backspace' || event.key === 'ArrowLeft') {
        event.preventDefault();
        moveTo(index - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [index, item, moveTo, record, step]);

  if (step === 'result') {
    return (
      <IntimacyResult
        answers={answers}
        isSaved={isSaved}
        onExit={onExit}
        onRestart={() => {
          // Staré odpovědi zůstanou předvyplněné, dokud je nová nepřepíše.
          setIndex(0);
          setStep('quiz');
        }}
        onDelete={() => {
          reset();
          setStep('intro');
        }}
      />
    );
  }

  if (step === 'intro') {
    return (
      <section
        data-testid="intimacy-intro"
        className="mx-auto w-full max-w-2xl space-y-6 px-4 py-8 sm:px-6 sm:py-14"
      >
        <h1 className="font-display text-[2.9rem] leading-[0.98] text-[var(--ink-primary)] sm:text-6xl">
          Blízkost a intimita
        </h1>
        <p className="max-w-[54ch] text-lg leading-snug text-[var(--ink-secondary)]">
          Co ve vás budí touhu a co ji brzdí, jestli se vám líbí vést, co vás přitahuje a podle čeho
          poznáte, že vás má někdo rád. {TOTAL} krátkých otázek, asi {INTIMACY_MINUTES}
          {'\u00A0'}minut.
        </p>
        <ul className="max-w-[58ch] list-disc space-y-2 pl-5 leading-relaxed text-[var(--ink-primary)]">
          <li>Tato část je jen pro dospělé.</li>
          <li>Každou otázku můžete přeskočit.</li>
          <li>
            Odpovědi se ukládají jen v tomto prohlížeči, odděleně od mapy. Nikam se neposílají a
            kdykoli je smažete.
          </li>
        </ul>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-testid="intimacy-start"
            onClick={() => {
              if (isDone) {
                setStep('result');
              } else {
                setIndex(openIndex);
                setStep('quiz');
              }
            }}
            className={PRIMARY}
          >
            {isDone
              ? 'Je mi 18 a víc, ukázat výsledek'
              : answeredCount > 0
                ? `Je mi 18 a víc, pokračovat (${answeredCount} z ${TOTAL})`
                : 'Je mi 18 a víc, začít'}
          </button>
          <button type="button" onClick={onExit} className={SECONDARY}>
            Zpět
          </button>
          {answeredCount > 0 ? <DeleteButton onDelete={reset} /> : null}
        </div>
      </section>
    );
  }

  const stage =
    INTIMACY_STAGES.find((entry) => entry.items.includes(item)) ?? INTIMACY_STAGES[0];
  const isFirstOfStage = stage.items[0] === item;
  const isAttraction = stage === INTIMACY_STAGES[2];

  return (
    <section
      data-testid="intimacy-quiz"
      aria-label="Blízkost a intimita"
      className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-10"
    >
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-display text-xl text-[var(--ink-primary)]">{stage.title}</p>
        <p
          data-testid="intimacy-counter"
          className="shrink-0 text-sm text-[var(--ink-secondary)] tabular-nums"
        >
          {index + 1} z {TOTAL}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Průběh"
        aria-valuemin={0}
        aria-valuemax={TOTAL}
        aria-valuenow={index}
        className="mt-2 h-1.5 bg-[var(--border-subtle)]"
      >
        <div
          className="h-full bg-[var(--trail-red)] transition-[width] duration-300"
          style={{ width: `${(index / TOTAL) * 100}%` }}
        />
      </div>

      <div key={item.id} className="quiz-step-forward mt-6">
        {isFirstOfStage ? (
          <p className="mb-5 border-l-4 border-[var(--trail-yellow)] pl-4 leading-snug text-[var(--ink-secondary)]">
            {stage.intro}
          </p>
        ) : null}
        <h1
          id="intimacy-question"
          className="font-display text-[1.75rem] leading-[1.12] text-[var(--ink-primary)] sm:text-[2.1rem]"
        >
          {item.text}
        </h1>
        <div role="group" aria-labelledby="intimacy-question" className="mt-6 space-y-2.5">
          {options.map((option) => {
            const isSelected = answers[item.id] === option.value;
            return (
              <button
                key={option.value}
                type="button"
                data-testid={`intimacy-option-${option.value}`}
                aria-pressed={isSelected}
                onClick={() => record({ [item.id]: option.value }, index + 1)}
                className={`flex w-full items-center rounded-lg border px-4 py-3 text-left leading-snug text-[var(--ink-primary)] ${
                  item.type === 'pair' ? 'min-h-20 text-lg' : 'min-h-13'
                } ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          data-testid="intimacy-back"
          disabled={index === 0}
          onClick={() => moveTo(index - 1)}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-[var(--ink-primary)] disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Zpět
        </button>
        <button
          type="button"
          data-testid="intimacy-skip"
          onClick={() => record({ [item.id]: 0 }, index + 1)}
          className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-[var(--ink-primary)]"
        >
          Přeskočit
        </button>
      </div>
      {isAttraction && isFirstOfStage ? (
        <button
          type="button"
          data-testid="intimacy-skip-stage"
          onClick={() =>
            record(Object.fromEntries(stage.items.map((entry) => [entry.id, 0])), TOTAL)
          }
          className={`mt-4 -ml-2 ${QUIET}`}
        >
          Přeskočit celou část a zobrazit výsledek
        </button>
      ) : null}
      <button
        type="button"
        data-testid="intimacy-exit"
        onClick={onExit}
        className={`mt-2 -ml-2 ${QUIET} flex`}
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Odejít a pokračovat později
      </button>
    </section>
  );
}
