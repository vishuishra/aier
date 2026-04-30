import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockGenerateSuggestions = vi.fn();

vi.mock('./suggestions', () => ({
  generateSuggestions: () => mockGenerateSuggestions(),
}));

beforeEach(() => {
  vi.clearAllMocks();

  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: {
      action: {
        setBadgeText: vi.fn(),
        setBadgeBackgroundColor: vi.fn(),
      },
    },
  });
});

import { updateBadge } from './badge';

describe('updateBadge', () => {
  it('sets badge text with count when there are suggestions', async () => {
    mockGenerateSuggestions.mockResolvedValue([
      { tabId: 1, score: 10, reasons: ['inactive'] },
      { tabId: 2, score: 8, reasons: ['inactive'] },
    ]);

    await updateBadge();

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '2' });
    expect(chrome.action.setBadgeBackgroundColor).toHaveBeenCalledWith({ color: '#EF4444' });
  });

  it('clears badge when no suggestions', async () => {
    mockGenerateSuggestions.mockResolvedValue([]);

    await updateBadge();

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '' });
  });

  it('caps display at 99+', async () => {
    const suggestions = Array.from({ length: 150 }, (_, i) => ({
      tabId: i,
      score: 10,
      reasons: ['inactive'],
    }));
    mockGenerateSuggestions.mockResolvedValue(suggestions);

    await updateBadge();

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '99+' });
  });

  it('handles errors silently and clears badge', async () => {
    mockGenerateSuggestions.mockRejectedValue(new Error('fail'));

    await updateBadge();

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '' });
  });

  it('shows exact count for boundary value 99', async () => {
    const suggestions = Array.from({ length: 99 }, (_, i) => ({
      tabId: i,
      score: 10,
      reasons: ['inactive'],
    }));
    mockGenerateSuggestions.mockResolvedValue(suggestions);

    await updateBadge();

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '99' });
  });

  it('shows 1 for single suggestion', async () => {
    mockGenerateSuggestions.mockResolvedValue([{ tabId: 1, score: 5, reasons: ['inactive'] }]);

    await updateBadge();

    expect(chrome.action.setBadgeText).toHaveBeenCalledWith({ text: '1' });
  });
});
