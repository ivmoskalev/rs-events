import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  collectEvents,
  PartialFetchError,
  type EventsClient,
} from './collect-events.js';

describe('collectEvents', () => {
  it('fetches each enabled event list once and validates empty output', async () => {
    const requestedPeriods: string[] = [];
    const client = {
      fetchEventsList: async (period: string) => {
        requestedPeriods.push(period);
        return { events: [] };
      },
      fetchEventDetails: async () => [],
      fetchEventAgenda: async () => ({ sessions: [] }),
    } as EventsClient;

    const output = await collectEvents({ client });

    assert.deepEqual(requestedPeriods.sort(), ['past', 'upcoming']);
    assert.equal(output.metadata.totalEvents, 0);
    assert.deepEqual(output.upcomingEvents, []);
    assert.deepEqual(output.pastEvents, []);
  });

  it('rejects partial results when safe publishing is enabled', async () => {
    const listEvent = {
      id: 1,
      title: 'Upcoming event',
      url: 'upcoming-event',
      time_stamp: { start: 1_788_588_000 },
    };
    const client = {
      fetchEventsList: async (period: string) => ({
        events: period === 'upcoming' ? [listEvent] : [],
      }),
      fetchEventDetails: async () => {
        throw new Error('Details unavailable');
      },
      fetchEventAgenda: async () => ({ sessions: [] }),
    } as EventsClient;

    await assert.rejects(
      collectEvents({ client, failOnPartial: true }),
      (error: unknown) => error instanceof PartialFetchError && error.errors.length === 1,
    );
  });
});