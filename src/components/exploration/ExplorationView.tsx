import { useEffect } from 'react';
import { ArrowLeft, ArrowRight, LogOut } from 'lucide-react';
import {
  EXPLORATION_ITEM_COUNT,
  EXPLORATION_STAGES,
  optionOrder,
  type ExplorationItem,
} from '../../data/exploration';
import { LIKERT_OPTIONS } from '../../data/questions';
import type { UseExplorationReturn } from '../../hooks/useExploration';
import { PictureOption, PictureSample } from './pictures';

export interface ExplorationViewProps {
  exploration: UseExplorationReturn;
  onExit: () => void;
}

interface ChoiceOption {
  value: number;
  label: string;
}

function listOptions(item: ExplorationItem): ChoiceOption[] {
  if (item.type === 'likert') {
    return LIKERT_OPTIONS.map((option) => ({ value: option.value, label: option.label }));
  }
  return optionOrder(item).map((value) => ({ value, label: item.options[value] }));
}

export function ExplorationView({ exploration, onExit }: ExplorationViewProps) {
  const { item, index, direction, selected, canGoNext, answer, goBack, goNext } = exploration;

  // Po dlouhé otázce by další začínala odrolovaná uprostřed možností.
  useEffect(() => {
    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [index]);

  useEffect(() => {
    if (!item) {
      return undefined;
    }
    const options = listOptions(item);
    const handleKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const option = options[Number.parseInt(event.key, 10) - 1];
      if (option) {
        event.preventDefault();
        answer(option.value);
      } else if (event.key === 'Backspace' || event.key === 'ArrowLeft') {
        event.preventDefault();
        goBack();
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [answer, goBack, goNext, item]);

  if (!item) {
    return null;
  }

  const stageIndex = EXPLORATION_STAGES.findIndex((stage) => stage.items.includes(item));
  const stage = EXPLORATION_STAGES[stageIndex];
  const isFirstOfStage = stage.items[0] === item;
  const options = listOptions(item);
  const isPicture = item.type === 'picture';
  const isLast = index === EXPLORATION_ITEM_COUNT - 1;

  return (
    <section
      data-testid="exploration-view"
      aria-label="Velký průzkum"
      className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6 sm:py-10"
    >
      <div className="flex items-baseline justify-between gap-4">
        <p className="font-display text-xl text-[var(--ink-primary)]">{stage.title}</p>
        <p
          data-testid="exploration-counter"
          className="shrink-0 text-sm text-[var(--ink-secondary)] tabular-nums"
        >
          {index + 1} z {EXPLORATION_ITEM_COUNT}
        </p>
      </div>
      <div
        role="progressbar"
        aria-label="Průběh Velkého průzkumu"
        aria-valuemin={0}
        aria-valuemax={EXPLORATION_ITEM_COUNT}
        aria-valuenow={index}
        aria-valuetext={`Část ${stageIndex + 1} ze ${EXPLORATION_STAGES.length}, otázka ${index + 1} z ${EXPLORATION_ITEM_COUNT}`}
        className="mt-2 flex gap-1"
      >
        {EXPLORATION_STAGES.map((entry, position) => {
          const done =
            position < stageIndex
              ? 1
              : position > stageIndex
                ? 0
                : stage.items.indexOf(item) / stage.items.length;
          return (
            <span
              key={entry.id}
              className="h-1.5 bg-[var(--border-subtle)]"
              style={{ flexGrow: entry.items.length, flexBasis: 0 }}
            >
              <span
                className="block h-full bg-[var(--trail-red)] transition-[width] duration-300"
                style={{ width: `${done * 100}%` }}
              />
            </span>
          );
        })}
      </div>

      <div
        key={item.id}
        className={`mt-6 ${direction === 'backward' ? 'quiz-step-backward' : 'quiz-step-forward'}`}
      >
        {isFirstOfStage ? (
          <p className="mb-5 border-l-4 border-[var(--trail-yellow)] pl-4 leading-snug text-[var(--ink-secondary)]">
            {stage.intro}
          </p>
        ) : null}

        <h1
          id="exploration-question"
          data-testid="exploration-question"
          className="font-display text-[1.75rem] leading-[1.12] text-[var(--ink-primary)] sm:text-[2.1rem]"
        >
          {item.text}
        </h1>

        {isPicture ? (
          <div className="mt-4">
            <PictureSample item={item} />
          </div>
        ) : null}

        <div
          role="group"
          aria-labelledby="exploration-question"
          className={isPicture ? 'mt-4 grid grid-cols-2 gap-3' : 'mt-6 space-y-2.5'}
        >
          {options.map((option, position) => {
            const isSelected = selected === option.value;
            const tone = isSelected
              ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--accent-primary)]';
            return isPicture ? (
              <button
                key={option.value}
                type="button"
                data-testid={`exploration-option-${option.value}`}
                aria-label={option.label}
                aria-pressed={isSelected}
                onClick={() => answer(option.value)}
                className={`min-w-0 overflow-hidden rounded-lg border-2 text-[var(--ink-primary)] ${tone}`}
              >
                <PictureOption item={item} option={option.value} />
              </button>
            ) : (
              <button
                key={option.value}
                type="button"
                data-testid={`exploration-option-${option.value}`}
                aria-pressed={isSelected}
                onClick={() => answer(option.value)}
                className={`flex w-full items-center gap-3 rounded-lg border px-4 py-3 text-left leading-snug text-[var(--ink-primary)] ${
                  item.type === 'pair' ? 'min-h-20 text-lg' : 'min-h-13'
                } ${tone}`}
              >
                <kbd
                  aria-hidden="true"
                  className="hidden h-7 w-7 shrink-0 items-center justify-center rounded border border-[var(--border-subtle)] font-sans text-xs font-bold text-[var(--ink-secondary)] md:inline-flex"
                >
                  {position + 1}
                </kbd>
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <button
          type="button"
          data-testid="exploration-back"
          disabled={index === 0}
          onClick={goBack}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-bold text-[var(--ink-primary)] disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Zpět
        </button>
        <button
          type="button"
          data-testid="exploration-next"
          disabled={!canGoNext}
          onClick={goNext}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 text-sm font-bold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] disabled:opacity-40"
        >
          {isLast ? 'Zobrazit výsledek' : 'Další'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        data-testid="exploration-exit"
        onClick={onExit}
        className="mt-4 -ml-2 inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
      >
        <LogOut className="h-4 w-4" aria-hidden="true" />
        Odejít a pokračovat později
      </button>
    </section>
  );
}

export interface ExplorationGateProps {
  onContinue: () => void;
  onShowResult: () => void;
}

/** Zastávka mezi první a druhou částí Velkého průzkumu. */
export function ExplorationGate({ onContinue, onShowResult }: ExplorationGateProps) {
  return (
    <section
      data-testid="exploration-gate"
      className="mx-auto w-full max-w-2xl space-y-6 px-4 py-10 sm:px-6 sm:py-16"
    >
      <h1 className="font-display text-[2.6rem] leading-none text-[var(--ink-primary)] sm:text-6xl">
        První část je za vámi
      </h1>
      <p className="max-w-[52ch] text-lg leading-snug text-[var(--ink-secondary)]">
        Mapa je hotová a uložená. Druhá část má {EXPLORATION_ITEM_COUNT} krátkých
        otázek: situace, volby ze dvou a obrázky. Zabere asi 15{'\u00A0'}minut a
        kdykoli ji můžete přerušit.
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          data-testid="exploration-continue"
          onClick={onContinue}
          className="inline-flex min-h-12 items-center rounded-lg bg-[var(--accent-primary)] px-6 font-bold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
        >
          Pokračovat druhou částí
        </button>
        <button
          type="button"
          data-testid="exploration-skip"
          onClick={onShowResult}
          className="inline-flex min-h-12 items-center rounded-lg border border-[var(--accent-primary)] px-6 font-bold text-[var(--accent-primary)] hover:bg-[var(--accent-soft)]"
        >
          Ukázat výsledek hned
        </button>
      </div>
    </section>
  );
}
