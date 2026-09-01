# RS Events Parser

CLI application to fetch, validate, merge, and store RS School event data from wearecommunity.io APIs. This is a research project to create a single source of truth for RS School events, designed for future migration to AWS Lambda.

## Overview

The parser collects event data from three API endpoints per event:
- `/api/v2/events.json` - Event list (past and upcoming)
- `/api/v2/events/{id}/pages/home` - Event details
- `/api/v2/events/{id}/agenda` - Event sessions

All data is validated using Zod schemas, merged into a unified structure, and stored as JSON.

## Features

- Strict schema validation with Zod
- Automatic retry logic with exponential backoff
- Rate limiting to avoid API throttling
- Atomic file writes for data integrity
- Detailed error logging and tracking
- TypeScript with strict mode

## Installation

```bash
npm install
```

## Usage

### Fetch Events

```bash
npm run fetch
```

This will:
1. Fetch both past and upcoming events from wearecommunity.io
2. Retrieve details and agenda for each event
3. Merge and validate all data
4. Write output to `data/events.json`

### Type Check

```bash
npm run type-check
```

### Build

```bash
npm run build
```

## Output Schema

The output file (`data/events.json`) contains:

```typescript
{
  metadata: {
    lastUpdated: string;        // ISO 8601 timestamp
    totalEvents: number;
    upcomingCount: number;
    pastCount: number;
    fetchErrors: Array<{
      eventId?: number;
      endpoint: string;
      error: string;
      timestamp: string;
    }>;
  },
  upcomingEvents: MergedEvent[];
  pastEvents: MergedEvent[];
}
```

### MergedEvent Structure

Each event includes:

```typescript
{
  // Basic info
  id: number;
  title: string;
  description?: string;

  // Card-ready date and time in the event timezone
  date: string;               // YYYY-MM-DD
  time: string;               // e.g. "11:00 Tashkent"
  startTime?: string;
  endTime?: string;
  timezone?: string;

  // Organization
  organizedBy: string;        // "Online" or the physical location
  organization: string;
  eventType: string;
  additionalInfo?: string;
  eventStatus?: string;

  // Location
  type: "Online" | "Offline";
  address: string;
  city: string;               // Empty for online events
  country?: string;
  venue?: string;

  // Links
  href: string;              // Full URL to event page
  imageUrl?: string;
  socialLinks?: {
    telegram?: string;
    discord?: string;
    youtube?: string;
    twitter?: string;
    linkedin?: string;
    facebook?: string;
    instagram?: string;
    github?: string;
    website?: string;
  };

  // Registration
  registration?: {
    url?: string;
    status?: string;
    isOpen?: boolean;
    capacity?: number;
    registered?: number;
  };

  // Speakers (deduplicated from all sources)
  speakers: Array<{
    id: number;
    name: string;
    photo?: string;
    position?: string;
    company?: string;
  }>;

  // Sessions from agenda
  sessions: Array<{
    id: number;
    title: string;
    description?: string;
    speakers: Array<Speaker>;
    duration?: number;
    startTime?: string;       // ISO 8601
    endTime?: string;         // ISO 8601
    skills: Array<{
      id?: number;
      name: string;
      slug?: string;
    }>;
    streams: Array<{
      url?: string;
      platform?: string;
      language?: string;
    }>;
    sessionType?: string;
    track?: string;
  }>;

  // Community info
  community?: {
    id: number;
    name: string;
    slug?: string;
  };
}
```

## Configuration

Edit `src/utils/config.ts` to customize:

- API settings (retry attempts, timeouts, rate limits)
- Fetch settings (include/exclude past or upcoming events)
- Output settings (directory, filename, formatting)

## Error Handling

The parser implements robust error handling:

- **Validation errors**: Fail fast on schema mismatches
- **Network errors**: Retry up to 3 times with exponential backoff
- **Partial failures**: Log errors and continue processing other events
- **Exit codes**:
  - `0`: Success (or partial success with logged errors)
  - `1`: Network failure
  - `2`: Validation failure
  - `3`: File system error

All fetch errors are recorded in the output JSON under `metadata.fetchErrors` for debugging.

## Project Structure

```
rs-events/
├── src/
│   ├── api/
│   │   └── client.ts              # API client with retry logic
│   ├── schemas/
│   │   ├── event-list.ts          # Zod schema for list endpoint
│   │   ├── event-details.ts       # Zod schema for details endpoint
│   │   ├── event-agenda.ts        # Zod schema for agenda endpoint
│   │   └── output.ts              # Final merged event schema
│   ├── transformers/
│   │   └── event.ts               # Data merging and transformation
│   ├── storage/
│   │   └── json-writer.ts         # Atomic JSON file writing
│   ├── utils/
│   │   ├── logger.ts              # Console logging utility
│   │   └── config.ts              # Configuration constants
│   └── index.ts                   # CLI entry point
├── data/
│   └── events.json                # Output file (gitignored)
├── package.json
├── tsconfig.json
└── README.md
```

## Future Migration to AWS Lambda

For AWS Lambda deployment:

1. Wrap main logic in Lambda handler function
2. Replace manual execution with AWS EventBridge Schedule
3. Store output to S3 bucket instead of local file
4. Add CloudWatch logging
5. Consider splitting into multiple Lambda invocations if event count grows
6. Add SNS notifications for failures

## License

MIT
