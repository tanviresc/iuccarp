import { z } from 'zod';

export const ALUMNI_FIELD_VISIBILITY_ENUM = ['public', 'verified_users', 'private'] as const;
export type AlumniFieldVisibility = (typeof ALUMNI_FIELD_VISIBILITY_ENUM)[number];

export const ALUMNI_PRIVACY_FIELDS = [
  'organization',
  'batch_year',
  'graduation_year',
  'current_position',
  'industry',
  'career_path',
  'higher_studies',
  'linkedin_url',
  'email',
  'phone',
] as const;
export type AlumniPrivacyField = (typeof ALUMNI_PRIVACY_FIELDS)[number];

export type AlumniPrivacyMap = Record<AlumniPrivacyField, AlumniFieldVisibility>;

export const DEFAULT_ALUMNI_FIELD_PRIVACY: AlumniPrivacyMap = {
  organization: 'public',
  batch_year: 'private',
  graduation_year: 'private',
  current_position: 'private',
  industry: 'private',
  career_path: 'private',
  higher_studies: 'private',
  linkedin_url: 'private',
  email: 'private',
  phone: 'private',
};

export const ALUMNI_CONTACT_METHOD_ENUM = ['in_platform', 'linkedin', 'email'] as const;
export type AlumniContactMethod = (typeof ALUMNI_CONTACT_METHOD_ENUM)[number];

export const MENTORSHIP_REQUEST_TYPE_ENUM = ['mentorship', 'referral'] as const;
export type MentorshipRequestType = (typeof MENTORSHIP_REQUEST_TYPE_ENUM)[number];

export const MENTORSHIP_STATUS_ENUM = ['pending', 'accepted', 'declined'] as const;
export type MentorshipStatus = (typeof MENTORSHIP_STATUS_ENUM)[number];

export const FEED_POST_TYPE_ENUM = ['career_path', 'advice', 'job_referral'] as const;
export type FeedPostType = (typeof FEED_POST_TYPE_ENUM)[number];

export const MEETUP_SLOT_STATUS_ENUM = ['open', 'booked', 'cancelled'] as const;
export type MeetupSlotStatus = (typeof MEETUP_SLOT_STATUS_ENUM)[number];

const optionalHttpUrl = z
  .string()
  .trim()
  .max(255)
  .refine(
    (v) => v === '' || /^https?:\/\/.+/.test(v),
    'URL must start with http:// or https://'
  )
  .nullable()
  .optional()
  .transform((v) => (v === '' ? null : v));

const alumniPrivacyPatchSchema = z
  .object({
    organization: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    batch_year: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    graduation_year: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    current_position: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    industry: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    career_path: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    higher_studies: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    linkedin_url: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    email: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
    phone: z.enum(ALUMNI_FIELD_VISIBILITY_ENUM).optional(),
  })
  .optional();

export const updateAlumniProfileAndPrivacySchema = z.object({
  batchYear: z.coerce.number().int().min(1995).max(2035).optional(),
  graduationYear: z.coerce.number().int().min(1998).max(2040).optional(),
  currentPosition: z.string().trim().max(150).nullable().optional(),
  organization: z.string().trim().max(150).nullable().optional(),
  industry: z.string().trim().max(100).nullable().optional(),
  careerPath: z.string().trim().max(4000).nullable().optional(),
  higherStudies: z.string().trim().max(4000).nullable().optional(),
  preferredContact: z.enum(ALUMNI_CONTACT_METHOD_ENUM).optional(),
  linkedinUrl: optionalHttpUrl,
  privacy: alumniPrivacyPatchSchema,
});
export type UpdateAlumniProfileAndPrivacyInput = z.infer<typeof updateAlumniProfileAndPrivacySchema>;

export const createMentorshipRequestSchema = z.object({
  alumnusId: z.coerce.number().int().positive(),
  requestType: z.enum(MENTORSHIP_REQUEST_TYPE_ENUM),
  topic: z.string().trim().min(3).max(200),
  message: z.string().trim().min(10).max(3000),
});
export type CreateMentorshipRequestInput = z.infer<typeof createMentorshipRequestSchema>;

export const respondMentorshipSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
});
export type RespondMentorshipInput = z.infer<typeof respondMentorshipSchema>;

export const createFeedPostSchema = z.object({
  postType: z.enum(FEED_POST_TYPE_ENUM),
  title: z.string().trim().min(4).max(200),
  body: z.string().trim().min(10).max(5000),
});
export type CreateFeedPostInput = z.infer<typeof createFeedPostSchema>;

export const createMeetupSchema = z.object({
  title: z.string().trim().min(4).max(200),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Event date must be YYYY-MM-DD'),
  venue: z.string().trim().max(200).nullable().optional(),
  registrationOpen: z.boolean().default(true),
});
export type CreateMeetupInput = z.infer<typeof createMeetupSchema>;

export const updateMeetupSchema = createMeetupSchema.partial();
export type UpdateMeetupInput = z.infer<typeof updateMeetupSchema>;

export const createShowcaseSchema = z.object({
  businessName: z.string().trim().min(2).max(150),
  description: z.string().trim().max(4000).nullable().optional(),
  website: optionalHttpUrl,
});
export type CreateShowcaseInput = z.infer<typeof createShowcaseSchema>;

export const createMeetupSlotSchema = z
  .object({
    startAt: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid start time'),
    endAt: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid end time'),
  })
  .superRefine((data, ctx) => {
    if (Date.parse(data.endAt) <= Date.parse(data.startAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'End time must be after start time',
        path: ['endAt'],
      });
    }
  });
export type CreateMeetupSlotInput = z.infer<typeof createMeetupSlotSchema>;

export const bookMeetupSlotSchema = z.object({
  purpose: z.string().trim().max(255).nullable().optional(),
});
export type BookMeetupSlotInput = z.infer<typeof bookMeetupSlotSchema>;

export interface AlumniOwnProfileDto {
  userId: number;
  fullName: string;
  email: string;
  universityId: string | null;
  batchYear: number;
  graduationYear: number;
  currentPosition: string | null;
  organization: string | null;
  industry: string | null;
  careerPath: string | null;
  higherStudies: string | null;
  preferredContact: AlumniContactMethod;
  linkedinUrl: string | null;
  privacy: AlumniPrivacyMap;
}

export interface AlumniDirectoryItemDto {
  userId: number;
  fullName: string;
  organization: string | null;
  batchYear: number | null;
  graduationYear: number | null;
  currentPosition: string | null;
  industry: string | null;
  careerPath: string | null;
  higherStudies: string | null;
  linkedinUrl: string | null;
  preferredContact: AlumniContactMethod;
  publicEmail: string | null;
  publicPhone: string | null;
}

export interface MentorshipRequestDto {
  requestId: number;
  studentId: number;
  studentName: string;
  universityId: string | null;
  alumnusId: number;
  alumnusName: string;
  alumnusOrganization: string | null;
  requestType: MentorshipRequestType;
  topic: string;
  message: string;
  status: MentorshipStatus;
  createdAt: string;
  respondedAt: string | null;
}

export interface FeedPostDto {
  postId: number;
  alumnusId: number;
  alumnusName: string;
  alumnusOrganization: string | null;
  postType: FeedPostType;
  title: string;
  body: string;
  createdAt: string;
}

export interface MeetupSlotDto {
  slotId: number;
  showcaseId: number;
  startAt: string;
  endAt: string;
  status: MeetupSlotStatus;
  bookedByMe?: boolean;
  bookingPurpose?: string | null;
}

export interface BusinessShowcaseDto {
  showcaseId: number;
  meetupId: number;
  alumnusId: number;
  alumnusName: string;
  alumnusOrganization: string | null;
  businessName: string;
  description: string | null;
  website: string | null;
  slots: MeetupSlotDto[];
}

export interface MeetupDto {
  meetupId: number;
  title: string;
  eventDate: string;
  venue: string | null;
  registrationOpen: boolean;
  createdBy: number;
  hasRsvped: boolean;
  rsvpCount: number;
  showcases: BusinessShowcaseDto[];
}

export interface SlotBookingDto {
  bookingId: number;
  slotId: number;
  showcaseId: number;
  studentId: number;
  purpose: string | null;
  bookedAt: string;
  startAt: string;
  endAt: string;
}
