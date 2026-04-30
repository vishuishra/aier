import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createReconciler } from './reconciler';

const {
  queryTabsMock,
  queryTabsByWindowMock,
  analyzeTabsMock,
  applyGroupingPlanMock,
  loadDomainRulesMock,
} = vi.hoisted(() => ({
  queryTabsMock: vi.fn(),
  queryTabsByWindowMock: vi.fn(),
  analyzeTabsMock: vi.fn(),
  applyGroupingPlanMock: vi.fn(),
  loadDomainRulesMock: vi.fn(),
}));

vi.mock('../browser/tabs', () => ({
  queryTabs: queryTabsMock,
  queryTabsByWindow: queryTabsByWindowMock,
}));

vi.mock('./engine', () => ({
  analyzeTabs: analyzeTabsMock,
}));

vi.mock('./apply', () => ({
  applyGroupingPlan: applyGroupingPlanMock,
}));

vi.mock('../storage/sync', () => ({
  loadDomainRules: loadDomainRulesMock,
}));

describe('reconciler', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();

    loadDomainRulesMock.mockResolvedValue([]);
    analyzeTabsMock.mockReturnValue({
      groupIntents: [],
      tabsToUngroup: [],
      skippedTabIds: [],
      analyzedTabCount: 0,
    });
    applyGroupingPlanMock.mockResolvedValue(undefined);
  });

  it('debounces repeated window events and processes window once', async () => {
    queryTabsByWindowMock.mockResolvedValue([{ id: 1, windowId: 5, url: 'https://example.com' }]);

    const reconciler = createReconciler({ debounceMs: 200 });

    reconciler.queueWindow(5);
    reconciler.queueWindow(5);
    reconciler.queueWindow(5);

    await vi.advanceTimersByTimeAsync(220);

    expect(queryTabsByWindowMock).toHaveBeenCalledTimes(1);
    expect(queryTabsByWindowMock).toHaveBeenCalledWith(5);
    expect(analyzeTabsMock).toHaveBeenCalledTimes(1);
    expect(applyGroupingPlanMock).toHaveBeenCalledTimes(1);
  });

  it('processes all windows when all-window queue is requested', async () => {
    queryTabsMock.mockResolvedValue([
      { id: 1, windowId: 1, url: 'https://github.com' },
      { id: 2, windowId: 1, url: 'https://gist.github.com' },
      { id: 3, windowId: 2, url: 'https://google.com' },
    ]);

    const reconciler = createReconciler({ debounceMs: 50 });

    reconciler.queueAllWindows();
    await vi.advanceTimersByTimeAsync(60);

    expect(queryTabsMock).toHaveBeenCalledTimes(1);
    expect(analyzeTabsMock).toHaveBeenCalledTimes(2);
    expect(applyGroupingPlanMock).toHaveBeenCalledTimes(2);
  });

  it('calls onError when reconciliation fails', async () => {
    const onError = vi.fn();
    queryTabsByWindowMock.mockRejectedValue(new Error('query failed'));

    const reconciler = createReconciler({
      debounceMs: 10,
      onError,
    });

    reconciler.queueWindow(2);
    await vi.advanceTimersByTimeAsync(20);

    expect(onError).toHaveBeenCalledTimes(1);
  });
});
