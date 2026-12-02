'use client';

import { Moon, Sun } from 'lucide-react';
import { useUserSettings } from '@/context/UserSettingsContext';

const ThemeToggle = () => {
  const { settings, saveSettings } = useUserSettings();
  const theme = settings.display.theme;

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    const newSettings = {
      ...settings,
      display: { ...settings.display, theme: newTheme }
    };

    saveSettings(newSettings).catch((error) => {
      console.error('Failed to save theme preference:', error);
    });
  };

  return (
    <button
      onClick={toggleTheme}
      className="p-2 rounded-full hover:bg-[var(--nav-hover)] transition-colors cursor-pointer"
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
    >
      {theme === 'light' ? (
        <Moon className="h-5 w-5 text-[var(--text-secondary)]" />
      ) : (
        <Sun className="h-5 w-5 text-[var(--text-secondary)]" />
      )}
    </button>
  );
};

export default ThemeToggle;
