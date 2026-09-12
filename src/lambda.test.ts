import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PutObjectCommand } from '@aws-sdk/client-s3';

import { publishEvents } from './lambda.js';
import { OutputSchema } from './schemas/output.js';

describe('publishEvents', () => {
  it('publishes JSON to the selected bucket and object key', async () => {
    const commands: PutObjectCommand[] = [];
    const publisher = {
      send: async (command: PutObjectCommand) => {
        commands.push(command);
        return {};
      },
    };
    const output = OutputSchema.parse({
      metadata: {
        lastUpdated: '2026-09-01T00:00:00.000Z',
        totalEvents: 0,
        upcomingCount: 0,
        pastCount: 0,
        fetchErrors: [],
      },
      upcomingEvents: [],
      pastEvents: [],
    });

    await publishEvents(output, {
      bucket: 'school-events',
      key: 'public/events.json',
      publisher,
    });

    assert.equal(commands.length, 1);
    assert.equal(commands[0].input.Bucket, 'school-events');
    assert.equal(commands[0].input.Key, 'public/events.json');
    assert.equal(commands[0].input.ContentType, 'application/json; charset=utf-8');
    assert.deepEqual(JSON.parse(commands[0].input.Body as string), output);
  });
});