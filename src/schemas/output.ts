import { z } from 'zod';

// Schema for a speaker in the merged output
const OutputSpeakerSchema = z.object({
  id: z.number(),
  name: z.string(),
  photo: z.string().optional(),
  position: z.string().optional(),
  company: z.string().optional(),
});

// Schema for social links
const SocialLinksSchema = z.object({
  telegram: z.string().optional(),
  discord: z.string().optional(),
  youtube: z.string().optional(),
  twitter: z.string().optional(),
  linkedin: z.string().optional(),
  facebook: z.string().optional(),
  instagram: z.string().optional(),
  github: z.string().optional(),
  website: z.string().optional(),
});

// Schema for registration information
const OutputRegistrationSchema = z.object({
  url: z.string().optional(),
  status: z.string().optional(),
  isOpen: z.boolean().optional(),
  capacity: z.number().optional(),
  registered: z.number().optional(),
});

// Schema for session stream
const SessionStreamSchema = z.object({
  url: z.string().optional(),
  platform: z.string().optional(),
  language: z.string().optional(),
});

// Schema for session skill
const SessionSkillSchema = z.object({
  id: z.number().optional(),
  name: z.string(),
  slug: z.string().optional(),
});

// Schema for a session in the merged output
const OutputSessionSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().optional(),
  speakers: z.array(OutputSpeakerSchema).default([]),
  duration: z.number().optional(),
  startTime: z.string().optional(), // ISO 8601
  endTime: z.string().optional(), // ISO 8601
  skills: z.array(SessionSkillSchema).default([]),
  streams: z.array(SessionStreamSchema).default([]),
  sessionType: z.string().optional(),
  track: z.string().optional(),
});

// Schema for a merged event in the output
const MergedEventSchema = z.object({
  // Basic info
  id: z.number(),
  title: z.string(),
  description: z.string().optional(),

  // Date and time (ISO 8601 strings)
  date: z.string(), // YYYY-MM-DD in the event timezone
  time: z.string(),
  startTime: z.string().optional(), // ISO 8601 datetime
  endTime: z.string().optional(), // ISO 8601 datetime
  timezone: z.string().optional(),

  // Organization
  organizedBy: z.string(),
  organization: z.string(),
  eventType: z.string(),
  additionalInfo: z.string().optional(),
  eventStatus: z.string().optional(),

  // Location
  type: z.enum(['Online', 'Offline']),
  address: z.string().default('Online'),
  city: z.string().default(''),
  country: z.string().optional(),
  venue: z.string().optional(),

  // Links
  href: z.string(), // Full URL to event page
  imageUrl: z.string().optional(),
  socialLinks: SocialLinksSchema.optional(),

  // Registration
  registration: OutputRegistrationSchema.optional(),

  // Speakers (deduplicated from all sources)
  speakers: z.array(OutputSpeakerSchema).default([]),

  // Sessions from agenda
  sessions: z.array(OutputSessionSchema).default([]),

  // Community info
  community: z.object({
    id: z.number(),
    name: z.string(),
    slug: z.string().optional(),
  }).optional(),
});

// Schema for metadata
const MetadataSchema = z.object({
  lastUpdated: z.string(), // ISO 8601 timestamp
  totalEvents: z.number(),
  upcomingCount: z.number(),
  pastCount: z.number(),
  fetchErrors: z.array(z.object({
    eventId: z.number().optional(),
    endpoint: z.string(),
    error: z.string(),
    timestamp: z.string(),
  })).default([]),
});

// Schema for the root output structure
export const OutputSchema = z.object({
  metadata: MetadataSchema,
  upcomingEvents: z.array(MergedEventSchema),
  pastEvents: z.array(MergedEventSchema),
});

// Type exports
export type MergedEvent = z.infer<typeof MergedEventSchema>;
export type OutputSession = z.infer<typeof OutputSessionSchema>;
export type OutputSpeaker = z.infer<typeof OutputSpeakerSchema>;
export type SocialLinks = z.infer<typeof SocialLinksSchema>;
export type OutputRegistration = z.infer<typeof OutputRegistrationSchema>;
export type Metadata = z.infer<typeof MetadataSchema>;
export type Output = z.infer<typeof OutputSchema>;
