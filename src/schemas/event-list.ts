import { z } from 'zod';

// Schema for speaker photo in event list
const SpeakerPhotoSchema = z.object({
  id: z.union([z.number(), z.string()]), // API returns both numeric and hex string IDs
  name: z.string(),
  job_title: z.string().nullable().optional(),
  avatar: z.string().optional(),
});

// Schema for speakers object in event list
const SpeakersSchema = z.object({
  photos: z.array(SpeakerPhotoSchema).optional().default([]),
  count: z.number().optional(),
});

// Schema for time_stamp in event list
const TimeStampSchema = z.object({
  start: z.number(),
  end: z.number().optional(),
});

// Schema for community in event list
const CommunitySchema = z.object({
  title: z.string(),
  logo: z.string().optional(),
});

// Schema for branding images
const BrandingSchema = z.object({
  type: z.string().optional(),
  images: z.object({
    l: z.string().optional(),
    m: z.string().optional(),
    s: z.string().optional(),
  }).optional(),
}).optional();

// Schema for a single event in the list
const EventListItemSchema = z.object({
  id: z.number(),
  title: z.string(),
  url: z.string(),
  time_stamp: TimeStampSchema,
  speakers: SpeakersSchema.optional(),
  community: CommunitySchema.optional(),
  event_status: z.string().optional(),
  event_type: z.string().optional(),
  branding: BrandingSchema,
  language: z.string().optional(),
  languages: z.array(z.string()).optional(),
  size: z.string().optional(),
  is_past: z.boolean().optional(),
});

// Schema for the full events list response
export const EventsListResponseSchema = z.object({
  events: z.array(EventListItemSchema),
  total: z.number().optional(),
});

// Type exports
export type EventListItem = z.infer<typeof EventListItemSchema>;
export type EventsListResponse = z.infer<typeof EventsListResponseSchema>;
export type SpeakerPhoto = z.infer<typeof SpeakerPhotoSchema>;
export type Speakers = z.infer<typeof SpeakersSchema>;
export type Community = z.infer<typeof CommunitySchema>;
export type TimeStamp = z.infer<typeof TimeStampSchema>;
