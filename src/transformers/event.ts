import type { EventListItem } from '../schemas/event-list.js';
import type { EventDetailsResponse } from '../schemas/event-details.js';
import type { EventAgendaResponse } from '../schemas/event-agenda.js';
import type {
  MergedEvent,
  OutputSpeaker,
  OutputSession,
  SocialLinks,
} from '../schemas/output.js';
import { config } from '../utils/config.js';

function unixToIso(timestamp: number): string {
  return new Date(timestamp * 1000).toISOString();
}

function formatEventDate(timestamp: number, timezone?: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: timezone,
    }).format(timestamp * 1000);
  } catch {
    return unixToIso(timestamp).slice(0, 10);
  }
}

function formatEventTime(timestamp: number, timezone?: string, timezoneLabel?: string): string {
  try {
    const time = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: timezone,
    }).format(timestamp * 1000);

    return timezoneLabel ? `${time} ${timezoneLabel}` : time;
  } catch {
    return unixToIso(timestamp).slice(11, 16);
  }
}

function getEventType(eventType: string | undefined, title: string): string {
  if (eventType?.trim()) return eventType;

  const normalizedTitle = title.toLowerCase();
  if (normalizedTitle.includes('course')) return 'Course';
  if (normalizedTitle.includes('meetup')) return 'Meetup';
  if (normalizedTitle.includes('workshop')) return 'Workshop';
  if (normalizedTitle.includes('webinar') || normalizedTitle.includes('вебинар')) return 'Webinar';
  if (normalizedTitle.includes('conference')) return 'Conference';

  return 'Event';
}

function deduplicateSpeakers(
  speakers: Array<{ id: number; name: string; photo?: string; position?: string; company?: string }>,
): OutputSpeaker[] {
  const speakerMap = new Map<number, OutputSpeaker>();

  for (const speaker of speakers) {
    if (!speakerMap.has(speaker.id)) {
      speakerMap.set(speaker.id, {
        id: speaker.id,
        name: speaker.name,
        photo: speaker.photo,
        position: speaker.position,
        company: speaker.company,
      });
    }
  }

  return Array.from(speakerMap.values());
}

function buildSocialLinks(
  onTheWeb: Array<{ title?: string; link: string; icon?: string }> = [],
): SocialLinks | undefined {
  if (onTheWeb.length === 0) return undefined;

  const links: SocialLinks = {};

  for (const item of onTheWeb) {
    const icon = item.icon?.toLowerCase() || item.title?.toLowerCase() || '';
    if (icon.includes('telegram')) {
      links.telegram = item.link;
    } else if (icon.includes('discord')) {
      links.discord = item.link;
    } else if (icon.includes('youtube')) {
      links.youtube = item.link;
    } else if (icon.includes('twitter')) {
      links.twitter = item.link;
    } else if (icon.includes('linked')) {
      links.linkedin = item.link;
    } else if (icon.includes('facebook')) {
      links.facebook = item.link;
    } else if (icon.includes('instagram')) {
      links.instagram = item.link;
    } else if (icon.includes('github')) {
      links.github = item.link;
    } else {
      links.website = item.link;
    }
  }

  return Object.keys(links).length > 0 ? links : undefined;
}

function buildSessions(agenda: EventAgendaResponse): OutputSession[] {
  if (!agenda.sessions || agenda.sessions.length === 0) {
    return [];
  }

  return agenda.sessions.map((session) => ({
    id: session.id,
    title: session.title,
    description: session.description,
    speakers: session.speakers?.map((speaker) => ({
      id: speaker.id,
      name: speaker.name,
      photo: speaker.photo,
      position: speaker.position,
      company: speaker.company,
    })) ?? [],
    duration: session.duration,
    startTime: session.start_time ? unixToIso(session.start_time) : undefined,
    endTime: session.end_time ? unixToIso(session.end_time) : undefined,
    skills: session.skills?.map((skill) => ({
      id: skill.id,
      name: skill.name,
      slug: skill.slug,
    })) ?? [],
    streams: session.stream_struct?.map((stream) => ({
      url: stream.url,
      platform: stream.platform,
      language: stream.language,
    })) ?? [],
    sessionType: session.session_type,
    track: session.track,
  }));
}

export function mergeEventData(
  listEvent: EventListItem,
  detailsParts: EventDetailsResponse,
  agenda: EventAgendaResponse,
): MergedEvent {
  // Extract data from page parts
  const eventNavPart = detailsParts.find(part => part.type === 'EventNavigation');
  const mainPart = detailsParts.find(part => part.type === 'Main');

  const eventNavProps = eventNavPart?.properties && 'event' in eventNavPart.properties
    ? (eventNavPart.properties as { event?: { id: number; event_url?: string; title: string; on_the_web?: Array<{ title?: string; link: string; icon?: string }>; org_team?: string; is_past?: boolean } })
    : undefined;

  const mainProps = mainPart?.properties && 'details' in mainPart.properties
    ? (mainPart.properties as any)
    : undefined;

  // Collect all speakers from different sources
  const listSpeakers = listEvent.speakers?.photos?.map((photo) => ({
    id: typeof photo.id === 'string' ? parseInt(photo.id, 16) || 0 : photo.id,
    name: photo.name,
    photo: photo.avatar,
    position: photo.job_title ?? undefined,
    company: undefined,
  })) ?? [];

  const agendaSpeakers = agenda.sessions?.flatMap((session) =>
    session.speakers?.map((speaker) => ({
      id: speaker.id,
      name: speaker.name,
      photo: speaker.photo,
      position: speaker.position,
      company: speaker.company,
    })) ?? []
  ) ?? [];

  const allSpeakers = [...listSpeakers, ...agendaSpeakers];
  const speakers = deduplicateSpeakers(allSpeakers);

  // Build sessions
  const sessions = buildSessions(agenda);

  // Build social links from EventNavigation
  const onTheWeb = eventNavProps?.event?.on_the_web ?? [];
  const socialLinks = buildSocialLinks(onTheWeb);

  // Build registration object from Main properties
  const registrationData = mainProps?.registration?.attendee;
  const registration = registrationData
    ? {
        url: undefined, // Not available in this structure
        status: registrationData.registration_info?.button_type,
        isOpen: registrationData.open,
        capacity: registrationData.limit_info?.limit,
        registered: registrationData.limit_info?.registered_count,
      }
    : undefined;

  // Extract date/time information
  const detailsDates = mainProps?.details?.dates_timestamp;
  const dateTimestamp = listEvent.time_stamp.start || detailsDates?.start;
  const timezoneInfo = mainProps?.details?.timezones?.[0];
  const timezone = timezoneInfo?.id || timezoneInfo?.zone_name;
  const timezoneLabel = timezoneInfo?.zone_name || timezoneInfo?.id;
  const date = formatEventDate(dateTimestamp, timezone);
  const time = formatEventTime(dateTimestamp, timezone, timezoneLabel);

  const startTime = (listEvent.time_stamp.start || detailsDates?.start)
    ? unixToIso(listEvent.time_stamp.start || detailsDates!.start!)
    : undefined;

  const endTime = (listEvent.time_stamp.end || detailsDates?.end)
    ? unixToIso(listEvent.time_stamp.end || detailsDates!.end!)
    : undefined;

  // Build full href
  const href = listEvent.url.startsWith('http')
    ? listEvent.url
    : `${config.api.baseUrl}/events/${listEvent.url}`;

  // Extract image URL from branding or main
  const imageUrl = listEvent.branding?.images?.l ||
                   listEvent.branding?.images?.m ||
                   mainProps?.image;

  // Extract description from text items
  const descriptionText = mainProps?.text?.find((item: any) => item.type === 'description')?.text;

  // Extract location from details
  const location = mainProps?.details?.location;
  const participationFormat = mainProps?.details?.participation_format;
  const participationLocation = participationFormat?.location;
  const hasPhysicalLocation = Boolean(
    location?.address || location?.city || location?.venue || participationLocation,
  );
  const isOnline = participationFormat?.online ?? !hasPhysicalLocation;
  const eventFormat = isOnline ? 'Online' : 'Offline';
  const offlineLabel = [location?.city, location?.country].filter(Boolean).join(', ');

  return {
    id: listEvent.id,
    title: listEvent.title,
    description: descriptionText,
    date,
    time,
    startTime,
    endTime,
    timezone,
    organizedBy: isOnline
      ? 'Online'
      : offlineLabel || participationLocation || location?.venue || location?.address || 'Offline',
    organization: listEvent.community?.title || 'Rolling Scopes School',
    eventType: getEventType(listEvent.event_type, listEvent.title),
    eventStatus: listEvent.event_status,
    type: eventFormat,
    address: isOnline
      ? 'Online'
      : location?.address || location?.venue || participationLocation || '',
    city: isOnline ? '' : location?.city || '',
    country: location?.country,
    venue: location?.venue,
    href,
    imageUrl: imageUrl as string | undefined,
    socialLinks,
    registration,
    speakers,
    sessions,
    community: listEvent.community
      ? {
          id: 0, // API doesn't provide community ID in list endpoint
          name: listEvent.community.title,
          slug: undefined,
        }
      : undefined,
  };
}
