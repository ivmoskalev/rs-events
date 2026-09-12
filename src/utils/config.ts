function getBoolean(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  return value === undefined ? fallback : value.toLowerCase() === 'true';
}

function getNumber(name: string, fallback: number): number {
  const rawValue = process.env[name]?.trim();
  if (!rawValue) return fallback;

  const value = Number(rawValue);
  return Number.isFinite(value) ? value : fallback;
}

export const config = {
  // API settings
  api: {
    baseUrl: process.env.EVENTS_API_BASE_URL || 'https://wearecommunity.io',
    communityId: getNumber('EVENTS_COMMUNITY_ID', 9),
    requestTimeout: getNumber('EVENTS_REQUEST_TIMEOUT_MS', 30000),
    retryAttempts: getNumber('EVENTS_RETRY_ATTEMPTS', 3),
    retryDelay: getNumber('EVENTS_RETRY_DELAY_MS', 1000),
    rateLimitDelay: getNumber('EVENTS_RATE_LIMIT_DELAY_MS', 1000),
    userAgent: process.env.EVENTS_USER_AGENT || 'RS-Events-Parser/1.0.0',
  },

  // Fetch settings
  fetch: {
    includePast: getBoolean('EVENTS_INCLUDE_PAST', true),
    includeUpcoming: getBoolean('EVENTS_INCLUDE_UPCOMING', true),
  },

  // Output settings
  output: {
    dataDir: './data',
    filename: 'events.json',
    prettyPrint: true,
    indent: 2,
  },
} as const;

export type Config = typeof config;
