import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { ScheduledHandler } from 'aws-lambda';

import { collectEvents } from './collect-events.js';
import type { Output } from './schemas/output.js';
import { logger } from './utils/logger.js';

type ObjectPublisher = {
  send(command: PutObjectCommand): Promise<unknown>;
};

export type PublishEventsOptions = {
  bucket: string;
  cacheControl?: string;
  key: string;
  publisher?: ObjectPublisher;
};

function requireEnvironment(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

export async function publishEvents(
  output: Output,
  {
    bucket,
    cacheControl = 'public, max-age=3600, stale-if-error=86400',
    key,
    publisher = new S3Client({}),
  }: PublishEventsOptions,
): Promise<void> {
  await publisher.send(new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: JSON.stringify(output),
    ContentType: 'application/json; charset=utf-8',
    CacheControl: cacheControl,
  }));
}

export const handler: ScheduledHandler = async () => {
  const bucket = requireEnvironment('EVENTS_BUCKET_NAME');
  const key = process.env.EVENTS_OBJECT_KEY?.trim() || 'events/events.json';
  const cacheControl = process.env.EVENTS_CACHE_CONTROL?.trim() || undefined;

  const output = await collectEvents({ failOnPartial: true });

  await publishEvents(output, { bucket, key, cacheControl });

  logger.info('Published events to S3', {
    bucket,
    key,
    upcomingCount: output.metadata.upcomingCount,
    pastCount: output.metadata.pastCount,
  });
};