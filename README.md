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
- Reusable CLI and AWS Lambda collection logic
- Parameterized AWS SAM deployment with a daily EventBridge schedule
- Safe S3 publishing that preserves the previous object on partial failures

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

Defaults live in `src/utils/config.ts`. Lambda settings are supplied by the SAM
template. Local CLI behavior can be overridden with these environment variables:

- `EVENTS_API_BASE_URL`
- `EVENTS_COMMUNITY_ID`
- `EVENTS_INCLUDE_UPCOMING`
- `EVENTS_INCLUDE_PAST`
- `EVENTS_REQUEST_TIMEOUT_MS`
- `EVENTS_RETRY_ATTEMPTS`
- `EVENTS_RETRY_DELAY_MS`
- `EVENTS_RATE_LIMIT_DELAY_MS`
- `EVENTS_USER_AGENT`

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

## AWS Deployment

The included `template.yaml` can be deployed by any operator with access to the
target AWS account. It contains no account IDs, fixed resource names, credentials,
or RS School-specific bucket names.

The stack creates:

- A Node.js 22 Lambda function
- A daily EventBridge rule
- Permission for EventBridge to invoke Lambda
- A CloudWatch log group with configurable retention
- A private, encrypted, versioned S3 bucket when an existing bucket is not supplied
- A least-privilege Lambda policy for one configured S3 object

### Prerequisites

- Node.js 20 or newer
- AWS CLI v2
- AWS SAM CLI
- AWS credentials configured through a profile, environment variables, AWS SSO,
  or an attached role
- Permission to deploy CloudFormation, Lambda, IAM roles, EventBridge rules,
  CloudWatch Logs, and either create an S3 bucket or write deployment policy for
  an existing bucket

Install dependencies before deployment:

```bash
npm ci
npm run test
npm run sam:validate
npm run sam:build
```

### Deploy with a new bucket

PowerShell:

```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/deploy.ps1 `
  -StackName rs-school-events `
  -Profile school-admin `
  -Region eu-central-1
```

The bucket is retained if the stack is deleted. Use the `BucketName` stack output
when configuring a CDN origin.

### Deploy with an existing bucket

```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/deploy.ps1 `
  -StackName rs-school-events `
  -Profile school-admin `
  -Region eu-central-1 `
  -ExistingBucketName existing-school-assets `
  -EventsObjectKey events/events.json
```

The stack does not modify an existing bucket's encryption, versioning, public
access, CORS, or CloudFront configuration. The operator remains responsible for
those bucket-level settings.

The same deployment can be run without PowerShell on macOS/Linux:

```bash
npm run sam:build
sam deploy \
  --stack-name rs-school-events \
  --region eu-central-1 \
  --capabilities CAPABILITY_IAM \
  --resolve-s3 \
  --parameter-overrides \
    ExistingBucketName=existing-school-assets \
    EventsObjectKey=events/events.json
```

### Parameters

| Parameter | Default | Purpose |
| --- | --- | --- |
| `ExistingBucketName` | empty | Existing bucket, or empty to create one |
| `EventsObjectKey` | `events/events.json` | Destination object key |
| `ScheduleExpression` | `cron(0 3 * * ? *)` | UTC EventBridge schedule |
| `ScheduleState` | `ENABLED` | Set to `DISABLED` for manual-only execution |
| `CommunityId` | `9` | wearecommunity.io community ID |
| `EventsApiBaseUrl` | `https://wearecommunity.io` | Source API base URL |
| `IncludePastEvents` | `false` | Include past events in the published output |
| `CacheControl` | `public, max-age=3600, stale-if-error=86400` | S3/CloudFront cache header |
| `LogRetentionDays` | `30` | CloudWatch log retention |
| `Architecture` | `arm64` | Lambda architecture (`arm64` or `x86_64`) |
| `MemorySize` | `512` | Lambda memory in MB |
| `TimeoutSeconds` | `300` | Lambda timeout in seconds |

All names generated by CloudFormation are scoped to the chosen stack. The operator
chooses the stack name, AWS profile, and region.

### Test and operate

Read stack outputs:

```bash
aws cloudformation describe-stacks \
  --stack-name rs-school-events \
  --query "Stacks[0].Outputs"
```

Run the function immediately instead of waiting for the schedule:

```bash
aws lambda invoke \
  --function-name FUNCTION_NAME_FROM_STACK_OUTPUT \
  response.json
```

### Manual Lambda upload

SAM deployment is the recommended path because it configures the function, IAM
role, schedule, log retention, and optional bucket consistently. If an operator
must create the function manually, a self-contained ZIP can be produced with:

```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/package-lambda.ps1
```

This generates `dist/events-lambda.zip`; upload it to a Lambda function using
the Node.js 22.x runtime with architecture `arm64` or `x86_64` and handler:

```text
lambda.handler
```

Set these Lambda environment variables:

| Variable | Required | Default |
| --- | --- | --- |
| `EVENTS_BUCKET_NAME` | yes | none |
| `EVENTS_OBJECT_KEY` | no | `events/events.json` |
| `EVENTS_CACHE_CONTROL` | no | `public, max-age=3600, stale-if-error=86400` |
| `EVENTS_COMMUNITY_ID` | no | `9` |
| `EVENTS_API_BASE_URL` | no | `https://wearecommunity.io` |
| `EVENTS_INCLUDE_PAST` | no | `true` |
| `EVENTS_INCLUDE_UPCOMING` | no | `true` |

Attach an execution role with CloudWatch Logs permissions and this least-privilege
write permission, substituting the chosen bucket and key:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::BUCKET_NAME/events/events.json"
    }
  ]
}
```

Set the function timeout to 300 seconds and memory to 512 MB. Create an
EventBridge rule targeting the function with `cron(0 3 * * ? *)` for daily
execution at 03:00 UTC, or invoke it manually from the Lambda console.

The bundled `lambda.mjs` is specific to AWS Lambda because it includes the S3
publisher. The reusable `collectEvents()` function is independent of Lambda and
can be called by another Node.js scheduler or hosting platform; such a caller
only needs to provide its own persistence step.

Redeploy after code or parameter changes by running the same deployment command.
Delete the stack with:

```bash
sam delete --stack-name rs-school-events --region eu-central-1
```

If the stack created the bucket, the bucket and its versioned data are retained
and must be removed separately when no longer needed.

### Expose data to the site

The created bucket is intentionally private. Prefer an existing school CloudFront
distribution with Origin Access Control rather than public S3 access. Configure a
behavior for the object key, permit browser `GET` requests, return an
`Access-Control-Allow-Origin` header for the site origin, and use HTTPS.

Set the resulting public URL in the site build environment:

```env
NEXT_PUBLIC_EVENTS_JSON_URL=https://cdn.example.com/events/events.json
```

The site is statically exported, so it must be rebuilt after this environment
variable is added or changed. Daily JSON updates do not require subsequent site
rebuilds because the browser fetches the configured URL at runtime.

### Publishing safety

The Lambda validates the complete output before uploading it. Any event details or
agenda failure causes the invocation to fail before `PutObject`, leaving the last
valid S3 object available. EventBridge retries failed invocations twice, and S3
versioning provides rollback when the stack-managed bucket is used.

## License

MIT
