import { ApiError, ValidationError, WeAreCommunityClient } from './api/client.js';
import type { EventListItem } from './schemas/event-list.js';
import { OutputSchema, type MergedEvent, type Output } from './schemas/output.js';
import { mergeEventData } from './transformers/event.js';
import { config } from './utils/config.js';
import { logger } from './utils/logger.js';

type FetchError = Output['metadata']['fetchErrors'][number];

export type EventsClient = Pick<
  WeAreCommunityClient,
  'fetchEventsList' | 'fetchEventDetails' | 'fetchEventAgenda'
>;

export type CollectEventsOptions = {
  client?: EventsClient;
  failOnPartial?: boolean;
  includePast?: boolean;
  includeUpcoming?: boolean;
};

export class PartialFetchError extends Error {
  constructor(public readonly errors: FetchError[]) {
    super(`Failed to fetch ${errors.length} event(s).`);
    this.name = 'PartialFetchError';
  }
}

async function fetchEventData(
  client: EventsClient,
  eventItem: EventListItem,
  errors: FetchError[],
): Promise<MergedEvent | null> {
  try {
    logger.info(`Fetching event: ${eventItem.title} (ID: ${eventItem.id})`);

    const [details, agenda] = await Promise.all([
      client.fetchEventDetails(eventItem.id),
      client.fetchEventAgenda(eventItem.id),
    ]);

    return mergeEventData(eventItem, details, agenda);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const endpoint = error instanceof ApiError || error instanceof ValidationError
      ? error.endpoint || 'unknown'
      : 'unknown';

    logger.error(`Failed to fetch event ${eventItem.id}`, {
      eventTitle: eventItem.title,
      error: errorMessage,
    });

    errors.push({
      eventId: eventItem.id,
      endpoint,
      error: errorMessage,
      timestamp: new Date().toISOString(),
    });

    return null;
  }
}

export async function collectEvents({
  client = new WeAreCommunityClient(),
  failOnPartial = false,
  includePast = config.fetch.includePast,
  includeUpcoming = config.fetch.includeUpcoming,
}: CollectEventsOptions = {}): Promise<Output> {
  const errors: FetchError[] = [];

  const [upcomingResponse, pastResponse] = await Promise.all([
    includeUpcoming ? client.fetchEventsList('upcoming') : { events: [] },
    includePast ? client.fetchEventsList('past') : { events: [] },
  ]);

  logger.info(`Found ${upcomingResponse.events.length} upcoming events`);
  logger.info(`Found ${pastResponse.events.length} past events`);

  const upcomingEvents: MergedEvent[] = [];
  const pastEvents: MergedEvent[] = [];

  for (const eventItem of upcomingResponse.events) {
    const event = await fetchEventData(client, eventItem, errors);
    if (event) upcomingEvents.push(event);
  }

  for (const eventItem of pastResponse.events) {
    const event = await fetchEventData(client, eventItem, errors);
    if (event) pastEvents.push(event);
  }

  if (failOnPartial && errors.length > 0) {
    throw new PartialFetchError(errors);
  }

  upcomingEvents.sort((first, second) => {
    const firstStart = first.startTime || first.date;
    const secondStart = second.startTime || second.date;
    return Date.parse(firstStart) - Date.parse(secondStart);
  });

  return OutputSchema.parse({
    metadata: {
      lastUpdated: new Date().toISOString(),
      totalEvents: upcomingEvents.length + pastEvents.length,
      upcomingCount: upcomingEvents.length,
      pastCount: pastEvents.length,
      fetchErrors: errors,
    },
    upcomingEvents,
    pastEvents,
  });
}