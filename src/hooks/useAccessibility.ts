import { useState, useEffect, useCallback } from 'react';

export type AccessibilityTheme = 'light' | 'dark' | 'contrast';
export type FontSizeScale = 'sm' | 'md' | 'lg' | 'xl';

export function useAccessibility() {
  const [theme, setTheme] = useState<AccessibilityTheme>(() => {
    try {
      const saved = localStorage.getItem('civic-theme');
      if (saved === 'dark' || saved === 'contrast') return saved;
      return 'light';
    } catch {
      return 'light';
    }
  });

  const [fontSize, setFontSize] = useState<FontSizeScale>(() => {
    try {
      const saved = localStorage.getItem('civic-font-size');
      if (saved === 'sm' || saved === 'lg' || saved === 'xl') return saved;
      return 'md';
    } catch {
      return 'md';
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('theme-light', 'theme-dark', 'theme-contrast');
    root.classList.add(`theme-${theme}`);
    try {
      localStorage.setItem('civic-theme', theme);
    } catch {
      // Ignore
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('font-size-sm', 'font-size-md', 'font-size-lg', 'font-size-xl');
    root.classList.add(`font-size-${fontSize}`);
    try {
      localStorage.setItem('civic-font-size', fontSize);
    } catch {
      // Ignore
    }
  }, [fontSize]);

  const announceToScreenReader = useCallback((message: string) => {
    if (typeof document === 'undefined') return;
    const announcerId = 'sr-announcer';
    let announcer = document.getElementById(announcerId);
    if (!announcer) {
      announcer = document.createElement('div');
      announcer.id = announcerId;
      announcer.className = 'sr-only';
      announcer.setAttribute('aria-live', 'assertive');
      announcer.setAttribute('aria-atomic', 'true');
      document.body.appendChild(announcer);
    }
    announcer.textContent = '';
    setTimeout(() => {
      if (announcer) announcer.textContent = message;
    }, 80);
  }, []);

  return {
    theme,
    setTheme,
    fontSize,
    setFontSize,
    announceToScreenReader,
  };
}
