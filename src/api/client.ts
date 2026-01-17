import { z } from 'zod';
import { config } from '../utils/config.js';
import { logger } from '../utils/logger.js';
import {
  EventsListResponseSchema,
  type EventsListResponse,
} from '../schemas/event-list.js';
import {
  EventDetailsResponseSchema,
  type EventDetailsResponse,
} from '../schemas/event-details.js';
import {
  EventAgendaResponseSchema,
  type EventAgendaResponse,
} from '../schemas/event-agenda.js';

type Period = 'past' | 'upcoming';

class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public endpoint?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

class ValidationError extends Error {
  constructor(
    message: string,
    public zodError: z.ZodError,
    public endpoint?: string,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class WeAreCommunityClient {
  private lastRequestTime = 0;

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async rateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    if (timeSinceLastRequest < config.api.rateLimitDelay) {
      const waitTime = config.api.rateLimitDelay - timeSinceLastRequest;
      await this.delay(waitTime);
    }
    this.lastRequestTime = Date.now();
  }

  private async fetchWithTimeout(
    url: string,
    timeoutMs: number,
  ): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': config.api.userAgent,
        },
      });
      return response;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  private async fetchWithRetry<T>(
    url: string,
    schema: z.ZodSchema<T>,
    endpoint: string,
  ): Promise<T> {
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= config.api.retryAttempts; attempt++) {
      try {
        await this.rateLimit();

        logger.info(`Fetching ${endpoint} (attempt ${attempt}/${config.api.retryAttempts})`);

        const response = await this.fetchWithTimeout(
          url,
          config.api.requestTimeout,
        );

        if (!response.ok) {
          throw new ApiError(
            `HTTP ${response.status}: ${response.statusText}`,
            response.status,
            endpoint,
          );
        }

        const data = await response.json();

        // Validate with Zod schema
        const validated = schema.parse(data);
        return validated;
      } catch (error) {
        lastError = error as Error;

        if (error instanceof z.ZodError) {
          // Schema validation error - don't retry
          throw new ValidationError(
            `Schema validation failed for ${endpoint}`,
            error,
            endpoint,
          );
        }

        if (error instanceof ApiError && error.statusCode === 404) {
          // 404 errors - don't retry
          throw error;
        }

        // For other errors, retry with exponential backoff
        if (attempt < config.api.retryAttempts) {
          const backoffDelay = config.api.retryDelay * Math.pow(2, attempt - 1);
          logger.warn(
            `Request failed, retrying in ${backoffDelay}ms`,
            { error: lastError.message },
          );
          await this.delay(backoffDelay);
        }
      }
    }

    // All retries exhausted
    throw new ApiError(
      `Failed after ${config.api.retryAttempts} attempts: ${lastError?.message}`,
      undefined,
      endpoint,
    );
  }

  async fetchEventsList(period: Period): Promise<EventsListResponse> {
    const url = `${config.api.baseUrl}/api/v2/events.json?start=0&period=${period}&community_id=${config.api.communityId}`;
    return this.fetchWithRetry(
      url,
      EventsListResponseSchema,
      `events-list-${period}`,
    );
  }

  async fetchEventDetails(eventId: number): Promise<EventDetailsResponse> {
    const url = `${config.api.baseUrl}/api/v2/events/${eventId}/pages/home`;
    return this.fetchWithRetry(
      url,
      EventDetailsResponseSchema,
      `event-details-${eventId}`,
    );
  }

  async fetchEventAgenda(eventId: number): Promise<EventAgendaResponse> {
    const timestamp = Date.now();
    const url = `${config.api.baseUrl}/api/v2/events/${eventId}/agenda?cf=${timestamp}&collection_filter=false`;
    return this.fetchWithRetry(
      url,
      EventAgendaResponseSchema,
      `event-agenda-${eventId}`,
    );
  }
}

export { ApiError, ValidationError };
