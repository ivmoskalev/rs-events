import { z } from 'zod';

// Schema for speaker in agenda
const AgendaSpeakerSchema = z.object({
  id: z.number(),
  name: z.string(),
  photo: z.string().optional(),
  position: z.string().optional(),
  company: z.string().optional(),
});

// Schema for skill/tag
const SkillSchema = z.object({
  id: z.number().optional(),
  name: z.string(),
  slug: z.string().optional(),
});

// Schema for stream information
const StreamSchema = z.object({
  url: z.string().optional(),
  platform: z.string().optional(),
  language: z.string().optional(),
});

// Schema for a session in the agenda
const AgendaSessionSchema = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string().optional(),
  speakers: z.array(AgendaSpeakerSchema).optional().default([]),
  duration: z.number().optional(), // Duration in minutes
  start_time: z.number().optional(), // Unix timestamp
  end_time: z.number().optional(), // Unix timestamp
  skills: z.array(SkillSchema).optional().default([]),
  stream_struct: z.array(StreamSchema).optional().default([]),
  session_type: z.string().optional(),
  track: z.string().optional(),
});

// Schema for the full agenda response
export const EventAgendaResponseSchema = z.object({
  sessions: z.array(AgendaSessionSchema).optional().default([]),
  tracks: z.array(z.string()).optional(),
});

// Type exports
export type EventAgendaResponse = z.infer<typeof EventAgendaResponseSchema>;
export type AgendaSession = z.infer<typeof AgendaSessionSchema>;
export type AgendaSpeaker = z.infer<typeof AgendaSpeakerSchema>;
export type Skill = z.infer<typeof SkillSchema>;
export type Stream = z.infer<typeof StreamSchema>;
