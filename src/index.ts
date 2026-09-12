#!/usr/bin/env node

import { join } from 'path';
import { ApiError, ValidationError } from './api/client.js';
import { collectEvents } from './collect-events.js';
import { writeEventsToFile } from './storage/json-writer.js';
import { logger } from './utils/logger.js';
import { config } from './utils/config.js';

async function main(): Promise<void> {
  logger.info('Starting RS Events Parser');
  logger.info(`Community ID: ${config.api.communityId}`);
  logger.info(`Output: ${config.output.dataDir}/${config.output.filename}`);

  try {
    const output = await collectEvents();
    const outputPath = join(config.output.dataDir, config.output.filename);
    await writeEventsToFile(output, outputPath);

    logger.info('Fetch completed successfully', output.metadata);

    if (output.metadata.fetchErrors.length > 0) {
      logger.warn(`${output.metadata.fetchErrors.length} events failed to fetch.`);
    }
  } catch (error) {
    logger.error('Fatal error during fetch', {
      error: error instanceof Error ? error.message : String(error),
    });

    if (error instanceof ValidationError) {
      logger.error('Validation error details', {
        zodError: error.zodError.issues,
      });
      process.exitCode = 2;
      return;
    }

    process.exitCode = error instanceof ApiError ? 1 : 3;
  }
}

void main();
