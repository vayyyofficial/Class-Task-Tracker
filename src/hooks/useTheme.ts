import { useEffect, useState } from 'react';

export function useTheme() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ctt_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('ctt_theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('ctt_theme', 'light');
    }
  }, [darkMode]);

  return {
    darkMode,
    toggleDarkMode: () => setDarkMode((prev) => !prev),
  };
}
