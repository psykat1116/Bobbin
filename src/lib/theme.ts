/**
 * @file theme.ts
 * @brief Light, dark or system theme: stores the choice and applies it.
 *
 * The colours themselves are CSS tokens in globals.css, which react to
 * `data-theme` on the html element.
 */

/** @brief The choices in the theme menu. "system" follows the device. */
export type Theme = "light" | "dark" | "system";

/** @brief Name of the saved choice in localStorage. */
const KEY = "theme";

/**
 * @brief Applies the saved choice before the page is drawn.
 *
 * Runs in <head>, before the first paint, so a saved choice never flashes.
 * With no choice saved, CSS follows the device.
 */
export const themeScript = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/** @brief Components to tell when the theme changes. */
const listeners = new Set<() => void>();

/**
 * @brief Puts a theme on the page and tells every listener.
 *
 * @param theme The theme. Anything but "light" and "dark" means system.
 */
function apply(theme: string | null) {
  if (theme === "light" || theme === "dark") {
    document.documentElement.dataset.theme = theme;
  } else {
    delete document.documentElement.dataset.theme;
  }
  listeners.forEach((listener) => listener());
}

/**
 * @brief Changes the theme and remembers it in this browser.
 *
 * @param theme The new choice.
 */
export function setTheme(theme: Theme) {
  apply(theme);
  try {
    if (theme === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, theme);
  } catch {
    // Storage is blocked: the choice lasts until the page is reloaded
  }
}

/**
 * @brief Reads the current choice from the page. Browser only.
 *
 * @returns The choice, "system" when none was made.
 */
export const getTheme = () =>
  (document.documentElement.dataset.theme ?? "system") as Theme;

/**
 * @brief Listens for theme changes, including those made in another tab.
 *
 * Made for React's `useSyncExternalStore`.
 *
 * @param listener Called after every change.
 * @returns A function that stops listening.
 */
export function subscribeToTheme(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    // The key is null when all storage was cleared
    if (event.key === KEY || event.key === null) apply(event.newValue);
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}
