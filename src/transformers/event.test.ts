import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { EventAgendaResponse } from '../schemas/event-agenda.js';
import {
  EventDetailsResponseSchema,
  type EventDetailsResponse,
} from '../schemas/event-details.js';
import type { EventListItem } from '../schemas/event-list.js';
import { mergeEventData } from './event.js';

const agenda: EventAgendaResponse = { sessions: [] };

function createListEvent(overrides: Partial<EventListItem> = {}): EventListItem {
  return {
    id: 1,
    title: 'JavaScript Course',
    url: 'javascript-course',
    time_stamp: { start: Date.parse('2026-09-06T14:00:00.000Z') / 1000 },
    community: { title: 'The Rolling Scopes' },
    ...overrides,
  };
}

function createDetails(
  online: boolean,
  location?: { address?: string; city?: string; country?: string; venue?: string },
  participationLocation?: string,
): EventDetailsResponse {
  return EventDetailsResponseSchema.parse([
    {
      type: 'Main',
      properties: {
        details: {
          participation_format: { online, location: participationLocation },
          timezones: [{ id: 'America/New_York', zone_name: 'ET' }],
          location,
        },
      },
    },
  ]);
}

describe('mergeEventData frontend card fields', () => {
  it('maps online events without duplicating Online as the city', () => {
    const event = mergeEventData(createListEvent(), createDetails(true), agenda);

    assert.equal(event.eventType, 'Course');
    assert.equal(event.organization, 'The Rolling Scopes');
    assert.equal(event.organizedBy, 'Online');
    assert.equal(event.type, 'Online');
    assert.equal(event.address, 'Online');
    assert.equal(event.city, '');
    assert.equal(event.date, '2026-09-06');
    assert.equal(event.time, '10:00 ET');
  });

  it('preserves location details for offline events', () => {
    const event = mergeEventData(
      createListEvent({ event_type: 'Meetup' }),
      createDetails(false, {
        address: '11 Broadway',
        city: 'New York',
        country: 'United States',
        venue: 'Community Hall',
      }),
      agenda,
    );

    assert.equal(event.eventType, 'Meetup');
    assert.equal(event.organizedBy, 'New York, United States');
    assert.equal(event.type, 'Offline');
    assert.equal(event.address, '11 Broadway');
    assert.equal(event.city, 'New York');
  });

  it('uses the participation location when offline events omit structured location', () => {
    const participationLocation = 'IT Park Tashkent, Tashkent, Uzbekistan';
    const event = mergeEventData(
      createListEvent(),
      createDetails(false, undefined, participationLocation),
      agenda,
    );

    assert.equal(event.organizedBy, participationLocation);
    assert.equal(event.type, 'Offline');
    assert.equal(event.address, participationLocation);
    assert.equal(event.city, '');
  });
});