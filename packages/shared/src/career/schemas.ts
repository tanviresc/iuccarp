import { z } from 'zod';

export const PORTFOLIO_VISIBILITY_ENUM = [
  'private',
  'all_users',
  'verified_employers',
] as const;
export type PortfolioVisibility = (typeof PORTFOLIO_VISIBILITY_ENUM)[number];

export const PORTFOLIO_ITEM_TYPE_ENUM = [
  'project',
  'internship',
  'certification',
  'eca',
  'experience',
] as const;
export type PortfolioItemType = (typeof PORTFOLIO_ITEM_TYPE_ENUM)[number];

export const POSTING_TYPE_ENUM = ['job', 'internship'] as const;
export type PostingType = (typeof POSTING_TYPE_ENUM)[number];

export const WORK_MODE_ENUM = ['onsite', 'remote', 'hybrid'] as const;
export type WorkMode = (typeof WORK_MODE_ENUM)[number];

export const POSTING_STATUS_ENUM = [
  'draft',
  'pending_approval',
  'published',
  'rejected',
  'closed',
] as const;
export type PostingStatus = (typeof POSTING_STATUS_ENUM)[number];

export const APPLICATION_STATUS_ENUM = [
  'applied',
  'shortlisted',
  'interview',
  'offered',
  'rejected',
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUS_ENUM)[number];

export const INTERVIEW_MODE_ENUM = ['onsite', 'online'] as const;
export type InterviewMode = (typeof INTERVIEW_MODE_ENUM)[number];

const optionalDateString = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null));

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

export const updatePortfolioSchema = z.object({
  headline: z.string().trim().max(200).nullable().optional(),
  summary: z.string().trim().max(5000).nullable().optional(),
  visibility: z.enum(PORTFOLIO_VISIBILITY_ENUM).optional(),
  skillIds: z.array(z.coerce.number().int().positive()).max(30).optional(),
});
export type UpdatePortfolioInput = z.infer<typeof updatePortfolioSchema>;

export const createPortfolioItemSchema = z.object({
  itemType: z.enum(PORTFOLIO_ITEM_TYPE_ENUM),
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).nullable().optional(),
  organization: z.string().trim().max(150).nullable().optional(),
  startDate: optionalDateString,
  endDate: optionalDateString,
  linkUrl: optionalHttpUrl,
});
export type CreatePortfolioItemInput = z.infer<typeof createPortfolioItemSchema>;

export const updatePortfolioItemSchema = createPortfolioItemSchema.partial();
export type UpdatePortfolioItemInput = z.infer<typeof updatePortfolioItemSchema>;

export const screeningQuestionSchema = z.object({
  questionId: z.string().trim().min(1).max(64),
  prompt: z.string().trim().min(3, 'Question prompt must be at least 3 characters').max(500),
  required: z.boolean().default(true),
});
export type ScreeningQuestionDto = z.infer<typeof screeningQuestionSchema>;

export const screeningAnswerSchema = z.object({
  questionId: z.string().trim().min(1).max(64),
  prompt: z.string().trim().max(500).optional(),
  answer: z.string().trim().max(3000),
});
export type ScreeningAnswerDto = z.infer<typeof screeningAnswerSchema>;

export const applyToPostingSchema = z.object({
  applicantDescription: z.string().trim().max(4000).optional().default(''),
  screeningAnswers: z.array(screeningAnswerSchema).max(10).optional().default([]),
});
export type ApplyToPostingInput = z.infer<typeof applyToPostingSchema>;

export const createPostingSchema = z.object({
  title: z.string().trim().min(4).max(200),
  postingType: z.enum(POSTING_TYPE_ENUM),
  field: z.string().trim().min(2).max(100),
  description: z.string().trim().min(10).max(8000),
  location: z.string().trim().max(150).nullable().optional(),
  workMode: z.enum(WORK_MODE_ENUM),
  duration: z.string().trim().max(50).nullable().optional(),
  isPaid: z.boolean().default(true),
  eligibility: z.string().trim().max(2000).nullable().optional(),
  screeningQuestions: z.array(screeningQuestionSchema).max(5).optional().default([]),
  deadlineAt: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid deadline'),
  recruitmentEmail: z
    .string()
    .trim()
    .email()
    .max(255)
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  skillIds: z.array(z.coerce.number().int().positive()).max(20).default([]),
  saveAsDraft: z.boolean().optional().default(false),
});
export type CreatePostingInput = z.infer<typeof createPostingSchema>;

export const updatePostingSchema = createPostingSchema
  .omit({ saveAsDraft: true })
  .partial();
export type UpdatePostingInput = z.infer<typeof updatePostingSchema>;

export const postingDecisionSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    decisionReason: z.string().trim().max(1000).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.decision === 'rejected' && (!data.decisionReason || data.decisionReason.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Rejection reason must be at least 3 characters',
        path: ['decisionReason'],
      });
    }
  });
export type PostingDecisionInput = z.infer<typeof postingDecisionSchema>;

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUS_ENUM),
});
export type UpdateApplicationStatusInput = z.infer<typeof updateApplicationStatusSchema>;

export const scheduleInterviewSchema = z.object({
  scheduledAt: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid interview date/time'),
  mode: z.enum(INTERVIEW_MODE_ENUM),
  locationOrLink: z.string().trim().min(2).max(255),
  notes: z.string().trim().max(2000).nullable().optional(),
});
export type ScheduleInterviewInput = z.infer<typeof scheduleInterviewSchema>;

export interface SkillDto {
  skillId: number;
  name: string;
}

export interface CareerLookupsDto {
  skills: SkillDto[];
}

export interface PortfolioItemDto {
  itemId: number;
  portfolioId: number;
  itemType: PortfolioItemType;
  title: string;
  description: string | null;
  organization: string | null;
  startDate: string | null;
  endDate: string | null;
  linkUrl: string | null;
}

export interface PortfolioDto {
  portfolioId: number;
  studentId: number;
  studentName: string;
  studentEmail: string;
  universityId: string | null;
  departmentName: string | null;
  admissionTerm: string | null;
  expectedGraduationYear: number | null;
  headline: string | null;
  summary: string | null;
  hasCv: boolean;
  visibility: PortfolioVisibility;
  skills: SkillDto[];
  items: PortfolioItemDto[];
  updatedAt: string;
}

export interface PostingDto {
  postingId: number;
  employerId: number;
  companyName: string;
  industry: string | null;
  website: string | null;
  title: string;
  postingType: PostingType;
  field: string;
  description: string;
  location: string | null;
  workMode: WorkMode;
  duration: string | null;
  isPaid: boolean;
  eligibility: string | null;
  screeningQuestions?: ScreeningQuestionDto[];
  deadlineAt: string;
  allowsDirectOutreach: boolean;
  directContactEmail: string | null;
  recruitmentEmail?: string | null;
  status: PostingStatus;
  reviewedBy: number | null;
  reviewedAt: string | null;
  createdAt: string;
  skills: SkillDto[];
  hasApplied?: boolean;
  applicantCount?: number;
}

export interface InterviewDto {
  interviewId: number;
  applicationId: number;
  scheduledAt: string;
  mode: InterviewMode;
  locationOrLink: string | null;
  notes: string | null;
}

export interface StudentApplicationDto {
  applicationId: number;
  postingId: number;
  postingTitle: string;
  postingType: PostingType;
  companyName: string;
  workMode: WorkMode;
  location: string | null;
  deadlineAt: string;
  status: ApplicationStatus;
  applicantDescription?: string | null;
  screeningAnswers?: ScreeningAnswerDto[];
  appliedAt: string;
  updatedAt: string;
  interviews: InterviewDto[];
}

export interface EmployerApplicantDto {
  applicationId: number;
  postingId: number;
  studentId: number;
  studentName: string;
  universityId: string | null;
  headline: string | null;
  hasCv: boolean;
  skills: SkillDto[];
  status: ApplicationStatus;
  applicantDescription?: string | null;
  screeningAnswers?: ScreeningAnswerDto[];
  appliedAt: string;
  updatedAt: string;
  interviews: InterviewDto[];
}
