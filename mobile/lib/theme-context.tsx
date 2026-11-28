import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  COLORS,
  getPalette,
  type ThemePalette,
  type ThemePolarity,
} from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export type ThemePreference = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'orva_theme_preference';

interface ThemeContextValue {
  preference: ThemePreference;
  polarity: ThemePolarity;
  isDark: boolean;
  palette: ThemePalette;
  setPreference: (next: ThemePreference) => void;
  togglePolarity: () => void;
}

const DEFAULT_CONTEXT: ThemeContextValue = {
  preference: 'dark',
  polarity: 'dark',
  isDark: true,
  palette: COLORS,
  setPreference: () => {},
  togglePolarity: () => {},
};

const ThemeContext = createContext<ThemeContextValue>(DEFAULT_CONTEXT);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        let stored: string | null = null;
        if (Platform.OS === 'web') {
          if (typeof window !== 'undefined' && window.localStorage) {
            stored = window.localStorage.getItem(THEME_STORAGE_KEY);
          }
        } else {
          stored = await SecureStore.getItemAsync(THEME_STORAGE_KEY);
        }
        if (active && (stored === 'system' || stored === 'light' || stored === 'dark')) {
          setPreferenceState(stored);
        }
      } catch {
        // Fallback silently to system polarity
      }
    };
    hydrate();
    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(THEME_STORAGE_KEY, next);
        }
      } catch {
        // Ignore private browsing storage restrictions
      }
      return;
    }
    SecureStore.setItemAsync(THEME_STORAGE_KEY, next).catch(() => {});
  }, []);

  const polarity: ThemePolarity = useMemo(() => {
    if (preference === 'system') {
      return systemScheme === 'light' ? 'light' : 'dark';
    }
    return preference;
  }, [preference, systemScheme]);

  const togglePolarity = useCallback(() => {
    setPreference(polarity === 'dark' ? 'light' : 'dark');
  }, [polarity, setPreference]);

  const value = useMemo<ThemeContextValue>(() => {
    const palette = getPalette(polarity);
    return {
      preference,
      polarity,
      isDark: polarity === 'dark',
      palette,
      setPreference,
      togglePolarity,
    };
  }, [preference, polarity, setPreference, togglePolarity]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
