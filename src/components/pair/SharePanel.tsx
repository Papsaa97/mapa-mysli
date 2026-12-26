import { useEffect, useId, useRef, useState } from 'react';
import { Download, Send } from 'lucide-react';
import type { AxisProfileVector, MindMapReport, TestMode } from '../../types/mindMap';
import {
  MAX_SHARE_NAME_LENGTH,
  buildShareUrl,
  cleanShareName,
  loadShareName,
  saveShareName,
} from '../../utils/share';
import { renderMapPoster } from '../map/mapPoster';

export interface SharePanelProps {
  vector: AxisProfileVector;
  mode: TestMode;
  /** Bez celého výsledku se nabízí jen odkaz, ne obrázek. */
  report?: MindMapReport;
  title?: string;
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function SharePanel({
  vector,
  mode,
  report,
  title = 'Porovnejte se s někým, koho znáte',
}: SharePanelProps) {
  const inputId = useId();
  const [name, setName] = useState(loadShareName);
  const [message, setMessage] = useState<string | null>(null);
  const [manualLink, setManualLink] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const say = (text: string | null) => {
    if (mountedRef.current) {
      setMessage(text);
    }
  };

  const handleSendLink = async () => {
    const cleanName = cleanShareName(name);
    saveShareName(cleanName);
    setManualLink(null);
    const url = buildShareUrl({ name: cleanName, mode, vector });
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Mapa Mysli',
          text: 'Tohle je mapa mojí mysli. Nakresli si svou a uvidíme, v čem se lišíme.',
          url,
        });
        say(null);
        return;
      } catch (error) {
        if (isAbort(error)) {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      say('Odkaz je zkopírovaný. Vložte ho do zprávy.');
    } catch {
      if (mountedRef.current) {
        setManualLink(url);
      }
      say('Odkaz se nepodařilo zkopírovat. Označte ho a zkopírujte ručně:');
    }
  };

  const handleSaveImage = async () => {
    if (!report || isDrawing) {
      return;
    }
    const cleanName = cleanShareName(name);
    saveShareName(cleanName);
    setIsDrawing(true);
    say(null);
    try {
      const blob = await renderMapPoster(report, cleanName);
      if (!blob) {
        say('Obrázek se v tomto prohlížeči nepodařilo vytvořit.');
        return;
      }
      const file = new File([blob], 'mapa-mysli.png', { type: 'image/png' });
      const isTouch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      if (isTouch && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file] });
          return;
        } catch (error) {
          if (isAbort(error)) {
            return;
          }
        }
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = file.name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      say('Obrázek je uložený mezi staženými soubory.');
    } catch {
      say('Obrázek se nepodařilo vytvořit. Zkuste to prosím znovu.');
    } finally {
      if (mountedRef.current) {
        setIsDrawing(false);
      }
    }
  };

  return (
    <section
      id="sekce-sdileni"
      data-testid="share-panel"
      aria-label="Sdílení mapy"
      className="no-print scroll-mt-24 border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:scroll-mt-36 sm:p-7"
    >
      <h2 className="font-display text-3xl text-[var(--ink-primary)] sm:text-4xl">{title}</h2>
      <p className="mt-1.5 max-w-[60ch] leading-snug text-[var(--ink-secondary)]">
        Pošlete odkaz. Až druhý dokončí test, uvidí vedle sebe obě krajiny, v
        čem si rozumíte a kde to může drhnout.
      </p>

      <label
        htmlFor={inputId}
        className="mt-4 block text-sm font-bold text-[var(--ink-primary)]"
      >
        Jméno nebo přezdívka na mapě
      </label>
      <input
        id={inputId}
        type="text"
        value={name}
        maxLength={MAX_SHARE_NAME_LENGTH}
        autoComplete="off"
        placeholder="Nepovinné"
        data-testid="share-name-input"
        onChange={(event) => setName(event.target.value)}
        className="mt-1.5 min-h-12 w-full max-w-sm rounded-lg border border-[var(--ink-secondary)] bg-[var(--bg-canvas)] px-3.5 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]"
      />

      <div className="mt-4 flex flex-wrap gap-2.5">
        <button
          type="button"
          data-testid="share-link-btn"
          onClick={() => void handleSendLink()}
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-5 font-bold whitespace-nowrap text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)] sm:flex-none"
        >
          <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
          Poslat odkaz
        </button>
        {report ? (
          <button
            type="button"
            data-testid="share-image-btn"
            disabled={isDrawing}
            onClick={() => void handleSaveImage()}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--accent-primary)] px-5 font-bold whitespace-nowrap text-[var(--accent-primary)] hover:bg-[var(--accent-soft)] disabled:opacity-60 sm:flex-none"
          >
            <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
            {isDrawing ? 'Kreslím…' : 'Uložit obrázek'}
          </button>
        ) : null}
      </div>

      <p
        role="status"
        data-testid="share-message"
        className={message ? 'mt-3 text-sm font-bold text-[var(--ink-primary)]' : 'sr-only'}
      >
        {message ?? ''}
      </p>
      {manualLink ? (
        <input
          type="text"
          readOnly
          value={manualLink}
          aria-label="Odkaz na vaši mapu"
          onFocus={(event) => event.target.select()}
          className="mt-2 min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-sm"
        />
      ) : null}

      <p className="mt-3 max-w-[60ch] text-sm leading-snug text-[var(--ink-secondary)]">
        V odkazu je jen přezdívka a osm výsledných čísel, nic se neukládá na
        server. Kdo odkaz má, ten vaši mapu uvidí.
      </p>
    </section>
  );
}
