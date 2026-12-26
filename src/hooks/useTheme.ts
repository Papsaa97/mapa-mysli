import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../types/mindMap';
import { loadTheme, saveTheme } from '../utils/storage';

export interface UseThemeReturn {
  theme: ThemeMode;
  isDark: boolean;
  toggleTheme: () => void;
  setTheme: (nextTheme: ThemeMode) => void;
}

function resolveInitialTheme(): ThemeMode {
  const stored = loadTheme();
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    try {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Ignore matchMedia errors in restricted environments.
    }
  }

  if (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
  ) {
    return 'dark';
  }

  return 'light';
}

function applyThemeToDocument(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function useTheme(): UseThemeReturn {
  const [theme, setThemeState] = useState<ThemeMode>(resolveInitialTheme);
  const themeRef = useRef<ThemeMode>(theme);
  themeRef.current = theme;

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const setTheme = useCallback((nextTheme: ThemeMode) => {
    themeRef.current = nextTheme;
    applyThemeToDocument(nextTheme);
    saveTheme(nextTheme);
    setThemeState(nextTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = themeRef.current === 'dark' ? 'light' : 'dark';
    themeRef.current = next;
    applyThemeToDocument(next);
    saveTheme(next);
    setThemeState(next);
  }, []);

  return {
    theme,
    isDark: theme === 'dark',
    toggleTheme,
    setTheme,
  };
}
