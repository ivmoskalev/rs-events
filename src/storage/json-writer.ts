import { writeFile, rename, mkdir } from 'fs/promises';
import { dirname } from 'path';
import type { MergedEvent, Output } from '../schemas/output.js';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';

interface FetchError {
  eventId?: number;
  endpoint: string;
  error: string;
  timestamp: string;
}

export async function writeEventsToFile(
  upcomingEvents: MergedEvent[],
  pastEvents: MergedEvent[],
  fetchErrors: FetchError[],
  outputPath: string,
): Promise<void> {
  try {
    // Ensure data directory exists
    const dir = dirname(outputPath);
    await mkdir(dir, { recursive: true });

    // Build output structure with metadata
    const output: Output = {
      metadata: {
        lastUpdated: new Date().toISOString(),
        totalEvents: upcomingEvents.length + pastEvents.length,
        upcomingCount: upcomingEvents.length,
        pastCount: pastEvents.length,
        fetchErrors,
      },
      upcomingEvents,
      pastEvents,
    };

    // Serialize to JSON
    const jsonContent = config.output.prettyPrint
      ? JSON.stringify(output, null, config.output.indent)
      : JSON.stringify(output);

    // Atomic write: write to temp file, then rename
    const tempPath = `${outputPath}.tmp`;

    await writeFile(tempPath, jsonContent, 'utf-8');
    await rename(tempPath, outputPath);

    logger.info(`Successfully wrote events to ${outputPath}`, {
      totalEvents: output.metadata.totalEvents,
      upcomingCount: output.metadata.upcomingCount,
      pastCount: output.metadata.pastCount,
      errorsCount: fetchErrors.length,
    });
  } catch (error) {
    logger.error('Failed to write events to file', {
      outputPath,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}
