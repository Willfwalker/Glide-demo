/**
 * ThemeScript - Prevents dark mode flash on page load
 *
 * This script runs BEFORE React hydrates to immediately apply the dark theme.
 * It reads from localStorage (where user settings are cached) to avoid waiting
 * for the settings API call.
 *
 * Note: Uses dangerouslySetInnerHTML with hardcoded, safe content (no user input)
 */
export function ThemeScript() {
  return (
    <script
      dangerouslySetInnerHTML={{
        __html: `
          (function() {
            try {
              // Check localStorage for cached theme preference
              const cachedSettings = localStorage.getItem('userSettings');
              if (cachedSettings) {
                const settings = JSON.parse(cachedSettings);
                if (settings?.display?.theme === 'dark') {
                  document.documentElement.classList.add('dark');
                }
              }
            } catch (e) {
              // Silently fail - default to light mode
            }
          })();
        `,
      }}
    />
  );
}
