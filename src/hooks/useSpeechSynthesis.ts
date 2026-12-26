import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TtsParagraph } from '../types/mindMap';

export type TtsRate = 0.9 | 1 | 1.25 | 1.5;
export type TtsStatus = 'idle' | 'playing' | 'paused';

export const TTS_RATES = [0.9, 1, 1.25, 1.5] as const;

export interface UseSpeechSynthesisReturn {
  isSupported: boolean;
  hasVoices: boolean;
  hasCzechVoice: boolean;
  canSpeak: boolean;
  selectedVoice: SpeechSynthesisVoice | null;
  status: TtsStatus;
  /** Přehrávání běží, ale zařízení dosud neohlásilo žádný zvuk. */
  seemsSilent: boolean;
  activeParagraphIndex: number | null;
  rate: TtsRate;
  play: () => void;
  pause: () => void;
  resume: () => void;
  togglePause: () => void;
  stop: () => void;
  setRate: (nextRate: TtsRate) => void;
}

const VOICE_RETRY_DELAYS_MS = [250, 800, 2000, 4000];
const SILENCE_TIMEOUT_MS = 3000;

/** Android neumí řeč pozastavit: `pause()` ji ukončí a `resume()` mlčí. */
function pauseEndsSpeech(): boolean {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent ?? '');
}

const CZECH_NAME_PATTERN = /czech|češtin|česk/i;

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const win = window as Window & {
      speechSynthesis?: SpeechSynthesis;
      SpeechSynthesisUtterance?: typeof SpeechSynthesisUtterance;
    };
    const synth = win.speechSynthesis;
    if (
      !synth ||
      typeof synth.speak !== 'function' ||
      typeof synth.cancel !== 'function' ||
      typeof win.SpeechSynthesisUtterance !== 'function'
    ) {
      return null;
    }
    return synth;
  } catch {
    return null;
  }
}

function readVoices(synth: SpeechSynthesis): SpeechSynthesisVoice[] {
  try {
    if (typeof synth.getVoices !== 'function') {
      return [];
    }
    const list = synth.getVoices();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function normalizeLang(lang: string | undefined): string {
  return (lang ?? '').replace(/_/g, '-').trim().toLowerCase();
}

function pickLocalPreferred(
  candidates: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (candidates.length === 0) {
    return null;
  }
  return candidates.find((voice) => voice.localService) ?? candidates[0] ?? null;
}

export function selectBestCzechVoice(
  voices: readonly SpeechSynthesisVoice[],
): SpeechSynthesisVoice | null {
  if (voices.length === 0) {
    return null;
  }

  const exactCsCz = voices.filter(
    (voice) => normalizeLang(voice.lang) === 'cs-cz',
  );
  if (exactCsCz.length > 0) {
    return pickLocalPreferred(exactCsCz);
  }

  const prefixCs = voices.filter((voice) => {
    const lang = normalizeLang(voice.lang);
    return lang === 'cs' || lang.startsWith('cs-');
  });
  if (prefixCs.length > 0) {
    return pickLocalPreferred(prefixCs);
  }

  const byName = voices.filter((voice) =>
    CZECH_NAME_PATTERN.test(voice.name ?? ''),
  );
  if (byName.length > 0) {
    return pickLocalPreferred(byName);
  }

  return null;
}

export function useSpeechSynthesis(
  paragraphs: readonly TtsParagraph[],
  resetKey?: string,
): UseSpeechSynthesisReturn {
  const [isSupported, setIsSupported] = useState<boolean>(
    () => getSpeechSynthesis() !== null,
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => {
    const synth = getSpeechSynthesis();
    return synth ? readVoices(synth) : [];
  });
  const [status, setStatus] = useState<TtsStatus>('idle');
  const [activeParagraphIndex, setActiveParagraphIndex] = useState<
    number | null
  >(null);
  const [rate, setRateState] = useState<TtsRate>(1);
  const [seemsSilent, setSeemsSilent] = useState(false);

  const selectedVoice = useMemo(() => selectBestCzechVoice(voices), [voices]);
  const hasVoices = voices.length > 0;
  const hasCzechVoice = selectedVoice !== null;
  const canSpeak = isSupported && hasVoices && paragraphs.length > 0;

  const paragraphsRef = useRef<readonly TtsParagraph[]>(paragraphs);
  paragraphsRef.current = paragraphs;

  const selectedVoiceRef = useRef<SpeechSynthesisVoice | null>(selectedVoice);
  selectedVoiceRef.current = selectedVoice;

  const canSpeakRef = useRef<boolean>(canSpeak);
  canSpeakRef.current = canSpeak;

  const generationRef = useRef<number>(0);
  const statusRef = useRef<TtsStatus>('idle');
  const activeIndexRef = useRef<number | null>(null);
  const rateRef = useRef<TtsRate>(1);
  const rateChangedWhilePausedRef = useRef<boolean>(false);
  // Chrome jinak rozečtenou promluvu uklidí z paměti a nikdy neohlásí konec.
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    setSeemsSilent(false);
  }, []);

  const paragraphsKey = useMemo(
    () =>
      `${resetKey ?? ''}\u0002${paragraphs.map((p) => `${p.id}\u0000${p.text}`).join('\u0001')}`,
    [paragraphs, resetKey],
  );
  const prevParagraphsKeyRef = useRef<string>(paragraphsKey);

  useEffect(() => {
    const synth = getSpeechSynthesis();
    if (!synth) {
      setIsSupported(false);
      setVoices([]);
      return;
    }

    setIsSupported(true);
    const refreshVoices = () => {
      const nextVoices = readVoices(synth);
      if (nextVoices.length === 0) {
        canSpeakRef.current = false;
      }
      setVoices(nextVoices);
    };

    refreshVoices();

    try {
      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', refreshVoices);
        return () => {
          try {
            synth.removeEventListener('voiceschanged', refreshVoices);
          } catch {
            // Ignore cleanup errors on mocked or detached synth instances.
          }
        };
      }
    } catch {
      return undefined;
    }

    try {
      if ('onvoiceschanged' in synth) {
        const previousHandler = synth.onvoiceschanged;
        synth.onvoiceschanged = refreshVoices;
        return () => {
          try {
            if (synth.onvoiceschanged === refreshVoices) {
              synth.onvoiceschanged = previousHandler ?? null;
            }
          } catch {
            // Ignore cleanup errors on read-only fallback handlers.
          }
        };
      }
    } catch {
      return undefined;
    }

    return undefined;
  }, []);

  // Některé prohlížeče seznam hlasů naplní až po chvíli a událost nepošlou.
  useEffect(() => {
    if (hasVoices) {
      return undefined;
    }
    const timers = VOICE_RETRY_DELAYS_MS.map((delay) =>
      setTimeout(() => {
        const synth = getSpeechSynthesis();
        const found = synth ? readVoices(synth) : [];
        if (found.length > 0) {
          setVoices(found);
        }
      }, delay),
    );
    return () => timers.forEach(clearTimeout);
  }, [hasVoices]);

  const resetPlaybackState = useCallback(() => {
    clearSilenceTimer();
    utteranceRef.current = null;
    activeIndexRef.current = null;
    statusRef.current = 'idle';
    rateChangedWhilePausedRef.current = false;
    setActiveParagraphIndex(null);
    setStatus('idle');
  }, [clearSilenceTimer]);

  const speakParagraph = useCallback(
    (index: number, token: number, targetRate: TtsRate) => {
      if (generationRef.current !== token) {
        return;
      }

      const synth = getSpeechSynthesis();
      const list = paragraphsRef.current;

      if (!synth || index < 0 || index >= list.length) {
        resetPlaybackState();
        return;
      }

      const paragraph = list[index];
      if (!paragraph) {
        resetPlaybackState();
        return;
      }

      let utterance: SpeechSynthesisUtterance;
      try {
        utterance = new window.SpeechSynthesisUtterance(paragraph.text);
        utterance.lang = 'cs-CZ';
        utterance.rate = targetRate;
        if (selectedVoiceRef.current !== null) {
          utterance.voice = selectedVoiceRef.current;
        }
      } catch {
        resetPlaybackState();
        return;
      }

      activeIndexRef.current = index;
      statusRef.current = 'playing';
      rateChangedWhilePausedRef.current = false;
      setActiveParagraphIndex(index);
      setStatus('playing');

      utteranceRef.current = utterance;
      clearSilenceTimer();
      silenceTimerRef.current = setTimeout(() => {
        if (generationRef.current === token && statusRef.current === 'playing') {
          setSeemsSilent(true);
        }
      }, SILENCE_TIMEOUT_MS);

      utterance.onstart = () => {
        if (generationRef.current === token) {
          clearSilenceTimer();
        }
        if (generationRef.current !== token || statusRef.current !== 'playing') {
          return;
        }
        activeIndexRef.current = index;
        setActiveParagraphIndex(index);
      };

      utterance.onend = () => {
        if (generationRef.current !== token) {
          return;
        }
        const nextIndex = index + 1;
        if (nextIndex < paragraphsRef.current.length) {
          speakParagraph(nextIndex, token, rateRef.current);
        } else {
          resetPlaybackState();
        }
      };

      utterance.onerror = () => {
        if (generationRef.current !== token) {
          return;
        }
        resetPlaybackState();
      };

      try {
        synth.speak(utterance);
      } catch {
        resetPlaybackState();
      }
    },
    [clearSilenceTimer, resetPlaybackState],
  );

  const stop = useCallback(() => {
    generationRef.current += 1;
    const synth = getSpeechSynthesis();
    if (synth) {
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors in restricted environments.
      }
    }
    resetPlaybackState();
  }, [resetPlaybackState]);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') {
      return;
    }

    if (!canSpeakRef.current) {
      stop();
      return;
    }

    const synth = getSpeechSynthesis();
    if (!synth) {
      stop();
      return;
    }

    if (rateChangedWhilePausedRef.current && activeIndexRef.current !== null) {
      const restartIndex = activeIndexRef.current;
      const token = ++generationRef.current;
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors before restart.
      }
      speakParagraph(restartIndex, token, rateRef.current);
      return;
    }

    statusRef.current = 'playing';
    setStatus('playing');
    try {
      if (typeof synth.resume === 'function') {
        synth.resume();
      }
    } catch {
      // Ignore resume errors on partial mocks.
    }
  }, [speakParagraph, stop]);

  const play = useCallback(() => {
    if (!canSpeakRef.current) {
      return;
    }

    if (statusRef.current === 'paused') {
      resume();
      return;
    }

    if (statusRef.current === 'playing') {
      return;
    }

    const synth = getSpeechSynthesis();
    if (!synth) {
      return;
    }

    const token = ++generationRef.current;
    try {
      synth.cancel();
    } catch {
      // Ignore cancel errors before starting fresh playback.
    }
    speakParagraph(0, token, rateRef.current);
  }, [resume, speakParagraph]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'playing') {
      return;
    }

    const synth = getSpeechSynthesis();
    statusRef.current = 'paused';
    setStatus('paused');
    clearSilenceTimer();
    if (synth && pauseEndsSpeech()) {
      // Po obnovení se začne znovu od začátku rozečteného odstavce.
      generationRef.current += 1;
      rateChangedWhilePausedRef.current = true;
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors in restricted environments.
      }
      return;
    }
    if (synth && typeof synth.pause === 'function') {
      try {
        synth.pause();
      } catch {
        // Ignore pause errors on partial mocks.
      }
    }
  }, [clearSilenceTimer]);

  const togglePause = useCallback(() => {
    if (statusRef.current === 'playing') {
      pause();
    } else if (statusRef.current === 'paused') {
      resume();
    }
  }, [pause, resume]);

  const setRate = useCallback(
    (nextRate: TtsRate) => {
      rateRef.current = nextRate;
      setRateState(nextRate);

      if (statusRef.current === 'playing' && activeIndexRef.current !== null) {
        const currentIndex = activeIndexRef.current;
        const synth = getSpeechSynthesis();
        const token = ++generationRef.current;
        if (synth) {
          try {
            synth.cancel();
          } catch {
            // Ignore cancel errors before restarting at new rate.
          }
        }
        speakParagraph(currentIndex, token, nextRate);
      } else if (statusRef.current === 'paused') {
        rateChangedWhilePausedRef.current = true;
      }
    },
    [speakParagraph],
  );

  useEffect(() => {
    if (prevParagraphsKeyRef.current !== paragraphsKey) {
      prevParagraphsKeyRef.current = paragraphsKey;
      if (statusRef.current !== 'idle') {
        stop();
      }
    }
  }, [paragraphsKey, stop]);

  useEffect(() => {
    if (!canSpeak && statusRef.current !== 'idle') {
      stop();
    }
  }, [canSpeak, stop]);

  useEffect(() => {
    return () => {
      if (silenceTimerRef.current !== null) {
        clearTimeout(silenceTimerRef.current);
      }
      generationRef.current += 1;
      if (statusRef.current !== 'idle') {
        const synth = getSpeechSynthesis();
        if (synth) {
          try {
            synth.cancel();
          } catch {
            // Ignore cancel errors on unmount.
          }
        }
        statusRef.current = 'idle';
        activeIndexRef.current = null;
        rateChangedWhilePausedRef.current = false;
      }
    };
  }, []);

  return {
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
    pause,
    resume,
    togglePause,
    stop,
    setRate,
  };
}
