import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { SWRConfig } from 'swr';
import React from 'react';
import { openmrsFetch } from '@openmrs/esm-framework';
import { usePatientOrders } from './useOrders';

const mockOpenmrsFetch = openmrsFetch as Mock;

// A fresh SWR cache per test, so one test's orders are not served to the next.
const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(SWRConfig, { value: { provider: () => new Map(), dedupingInterval: 0 } }, children);

function order(uuid: string, dateActivated: string, extra: Record<string, unknown> = {}) {
  return { uuid, dateActivated, ...extra };
}

describe('usePatientOrders', () => {
  afterEach(() => mockOpenmrsFetch.mockReset());

  it('reads every page the server returns, not just the first', async () => {
    mockOpenmrsFetch
      .mockResolvedValueOnce({
        data: {
          results: [order('o1', '2026-12-10'), order('o2', '2026-12-09')],
          links: [{ rel: 'next', uri: 'https://other-host/openmrs/ws/rest/v1/order?patient=p1&startIndex=100' }],
        },
      })
      .mockResolvedValueOnce({ data: { results: [order('o3', '2026-12-01')] } });

    const { result } = renderHook(() => usePatientOrders('p1', 'ACTIVE'), { wrapper });

    await waitFor(() => expect(result.current.data).not.toBeNull());
    expect(result.current.data.map((o) => o.uuid)).toEqual(['o1', 'o2', 'o3']);
    expect(mockOpenmrsFetch).toHaveBeenCalledTimes(2);
    expect(mockOpenmrsFetch.mock.calls[0][0]).toContain('&limit=100');
    // the next link is kept on the browser's origin, whatever host the server wrote into it
    expect(mockOpenmrsFetch.mock.calls[1][0]).toBe('/ws/rest/v1/order?patient=p1&startIndex=100');
  });

  it('applies the ACTIVE filter across all pages', async () => {
    mockOpenmrsFetch
      .mockResolvedValueOnce({
        data: {
          results: [order('open', '2026-12-10'), order('stopped', '2026-12-09', { dateStopped: '2026-12-09' })],
          links: [{ rel: 'next', uri: '/openmrs/ws/rest/v1/order?patient=p2&startIndex=100' }],
        },
      })
      .mockResolvedValueOnce({
        data: {
          results: [order('fulfilled', '2026-12-01', { dateStopped: '2026-12-02', fulfillerStatus: 'COMPLETED' })],
        },
      });

    const { result } = renderHook(() => usePatientOrders('p2', 'ACTIVE'), { wrapper });

    await waitFor(() => expect(result.current.data).not.toBeNull());
    expect(result.current.data.map((o) => o.uuid)).toEqual(['open', 'fulfilled']);
  });
});
