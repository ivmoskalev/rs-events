import { z } from 'zod';

// Schema for "on_the_web" social links in EventNavigation
const OnTheWebSchema = z.object({
  title: z.string().optional(),
  link: z.string(),
  icon: z.string().optional(),
});

// Schema for dates_timestamp
const DatesTimestampSchema = z.object({
  start: z.number(),
  end: z.number().optional(),
});

// Schema for participation_format
const ParticipationFormatSchema = z.object({
  online: z.boolean().optional(),
  online_label: z.string().optional(),
  indoor: z.boolean().optional(),
  location: z.string().optional(),
});

// Schema for registration limit info
const LimitInfoSchema = z.object({
  is_reached: z.boolean().optional(),
  hybrid_is_reached: z.boolean().optional(),
  limit: z.number().optional(),
  registered_count: z.number().optional(),
});

// Schema for registration info
const RegistrationInfoSchema = z.object({
  button_type: z.string().optional(),
  show_qr: z.boolean().optional(),
  is_editable: z.boolean().optional(),
});

// Schema for attendee registration
const AttendeeSchema = z.object({
  open: z.boolean().optional(),
  limit_info: LimitInfoSchema.optional(),
  registration_info: RegistrationInfoSchema.optional(),
  registration_status_id: z.number().nullable().optional(),
});

// Schema for registration in Main properties
const MainRegistrationSchema = z.object({
  attendee: AttendeeSchema.optional(),
});

// Schema for details object in Main properties
const DetailsSchema = z.object({
  is_past: z.boolean().optional(),
  dates_timestamp: DatesTimestampSchema.optional(),
  default_time_format: z.boolean().optional(),
  participation_format: ParticipationFormatSchema.optional(),
  title: z.string().optional(),
  timezones: z.array(z.object({
    id: z.string().optional(),
    zone_name: z.string().optional(),
    offset: z.number().optional(),
  })).optional(),
  internal: z.boolean().optional(),
  location: z.object({
    address: z.string().optional(),
    city: z.string().optional(),
    country: z.string().optional(),
    venue: z.string().optional(),
  }).optional(),
});

// Schema for text items in Main properties
const TextItemSchema = z.object({
  type: z.string(),
  text: z.string(),
  maxLength: z.number().optional(),
});

// Schema for EventNavigation properties
const EventNavigationPropertiesSchema = z.object({
  event: z.object({
    id: z.number(),
    event_url: z.string().optional(),
    title: z.string(),
    on_the_web: z.array(OnTheWebSchema).optional().default([]),
    org_team: z.string().optional(),
    is_past: z.boolean().optional(),
  }).optional(),
});

// Schema for Main properties
const MainPropertiesSchema = z.object({
  text: z.array(TextItemSchema).optional().default([]),
  image: z.string().optional(),
  details: DetailsSchema.optional(),
  registration: MainRegistrationSchema.optional(),
});

// Schema for a page part
const PagePartSchema = z.union([
  z.object({
    type: z.literal('EventNavigation'),
    properties: EventNavigationPropertiesSchema.optional(),
  }),
  z.object({
    type: z.literal('Main'),
    properties: MainPropertiesSchema.optional(),
  }),
  z.object({
    type: z.string(),
    properties: z.object({}).passthrough().optional(),
  }),
]);

// Schema for the full event details response (array of page parts)
export const EventDetailsResponseSchema = z.array(PagePartSchema);

// Type exports
export type EventDetailsResponse = z.infer<typeof EventDetailsResponseSchema>;
export type PagePart = z.infer<typeof PagePartSchema>;
export type OnTheWeb = z.infer<typeof OnTheWebSchema>;
export type DatesTimestamp = z.infer<typeof DatesTimestampSchema>;
