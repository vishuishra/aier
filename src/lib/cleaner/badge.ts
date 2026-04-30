import { generateSuggestions } from './suggestions';

/**
 * Update the extension badge with the count of stale tab suggestions.
 * Called periodically from the background service worker.
 */
export async function updateBadge(): Promise<void> {
  try {
    const suggestions = await generateSuggestions();
    const count = suggestions.length;

    if (count > 0) {
      const text = count > 99 ? '99+' : String(count);
      chrome.action.setBadgeText({ text });
      chrome.action.setBadgeBackgroundColor({ color: '#EF4444' });
    } else {
      chrome.action.setBadgeText({ text: '' });
    }
  } catch {
    // Silently ignore -- badge is non-critical
    chrome.action?.setBadgeText({ text: '' });
  }
}
