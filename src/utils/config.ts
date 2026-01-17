export const config = {
  // API settings
  api: {
    baseUrl: 'https://wearecommunity.io',
    communityId: 9, // RS School community ID
    requestTimeout: 30000, // 30 seconds
    retryAttempts: 3,
    retryDelay: 1000, // 1 second initial delay
    rateLimitDelay: 1000, // 1 second between requests
    userAgent: 'RS-Events-Parser/1.0.0',
  },

  // Fetch settings
  fetch: {
    includePast: true,
    includeUpcoming: true,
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
