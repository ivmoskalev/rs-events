#!/usr/bin/env node

import { join } from 'path';
import { WeAreCommunityClient, ApiError, ValidationError } from './api/client.js';
import { mergeEventData } from './transformers/event.js';
import { writeEventsToFile } from './storage/json-writer.js';
import { logger } from './utils/logger.js';
import { config } from './utils/config.js';
import type { MergedEvent } from './schemas/output.js';
import type { EventListItem } from './schemas/event-list.js';

interface FetchError {
  eventId?: number;
  endpoint: string;
  error: string;
  timestamp: string;
}

async function fetchEventData(
  client: WeAreCommunityClient,
  eventItem: EventListItem,
  errors: FetchError[],
): Promise<MergedEvent | null> {
  try {
    logger.info(`Fetching event: ${eventItem.title} (ID: ${eventItem.id})`);

    const [details, agenda] = await Promise.all([
      client.fetchEventDetails(eventItem.id),
      client.fetchEventAgenda(eventItem.id),
    ]);

    const mergedEvent = mergeEventData(eventItem, details, agenda);
    return mergedEvent;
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

async function main(): Promise<void> {
  logger.info('Starting RS Events Parser');
  logger.info(`Community ID: ${config.api.communityId}`);
  logger.info(`Output: ${config.output.dataDir}/${config.output.filename}`);

  const client = new WeAreCommunityClient();
  const errors: FetchError[] = [];

  try {
    // Step 1: Fetch event lists
    logger.info('Fetching event lists...');

    const fetchPromises = [];
    if (config.fetch.includeUpcoming) {
      fetchPromises.push(client.fetchEventsList('upcoming'));
    }
    if (config.fetch.includePast) {
      fetchPromises.push(client.fetchEventsList('past'));
    }

    const [upcomingResponse, pastResponse] = await Promise.all([
      config.fetch.includeUpcoming ? client.fetchEventsList('upcoming') : { events: [] },
      config.fetch.includePast ? client.fetchEventsList('past') : { events: [] },
    ]);

    logger.info(`Found ${upcomingResponse.events.length} upcoming events`);
    logger.info(`Found ${pastResponse.events.length} past events`);

    // Step 2: Fetch details and agenda for each event
    const upcomingEvents: MergedEvent[] = [];
    const pastEvents: MergedEvent[] = [];

    logger.info('Fetching event details and agendas...');

    // Process upcoming events
    for (const eventItem of upcomingResponse.events) {
      const mergedEvent = await fetchEventData(client, eventItem, errors);
      if (mergedEvent) {
        upcomingEvents.push(mergedEvent);
      }
    }

    // Process past events
    for (const eventItem of pastResponse.events) {
      const mergedEvent = await fetchEventData(client, eventItem, errors);
      if (mergedEvent) {
        pastEvents.push(mergedEvent);
      }
    }

    // Step 3: Write to file
    const outputPath = join(config.output.dataDir, config.output.filename);
    await writeEventsToFile(upcomingEvents, pastEvents, errors, outputPath);

    // Step 4: Log summary
    logger.info('Fetch completed successfully');
    logger.info('Summary', {
      totalEvents: upcomingEvents.length + pastEvents.length,
      upcomingEvents: upcomingEvents.length,
      pastEvents: pastEvents.length,
      errors: errors.length,
    });

    if (errors.length > 0) {
      logger.warn(`${errors.length} events failed to fetch - see output file for details`);
      process.exit(0); // Partial success - don't fail completely
    }

    process.exit(0);
  } catch (error) {
    logger.error('Fatal error during fetch', {
      error: error instanceof Error ? error.message : String(error),
    });

    if (error instanceof ValidationError) {
      logger.error('Validation error details', {
        zodError: error.zodError.issues,
      });
      process.exit(2); // Validation failure
    }

    if (error instanceof ApiError) {
      process.exit(1); // Network failure
    }

    // File system or other error
    process.exit(3);
  }
}

main();
