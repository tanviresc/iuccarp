import { z } from 'zod';

export const EXPERTISE_PROFICIENCY_ENUM = ['basic', 'intermediate', 'expert'] as const;
export type ExpertiseProficiency = (typeof EXPERTISE_PROFICIENCY_ENUM)[number];

export const RESEARCH_PROJECT_STATUS_ENUM = ['active', 'completed'] as const;
export type ResearchProjectStatus = (typeof RESEARCH_PROJECT_STATUS_ENUM)[number];

export const RA_OPENING_STATUS_ENUM = ['open', 'closed'] as const;
export type RaOpeningStatus = (typeof RA_OPENING_STATUS_ENUM)[number];

export const RA_APPLICATION_STATUS_ENUM = ['pending', 'accepted', 'declined'] as const;
export type RaApplicationStatus = (typeof RA_APPLICATION_STATUS_ENUM)[number];

export const CONTINUATION_STATUS_ENUM = ['pending', 'approved', 'declined'] as const;
export type ContinuationStatus = (typeof CONTINUATION_STATUS_ENUM)[number];

export const updateExpertiseTagsSchema = z.object({
  tags: z
    .array(
      z.object({
        domainId: z.coerce.number().int().positive(),
        proficiency: z.enum(EXPERTISE_PROFICIENCY_ENUM),
      })
    )
    .max(20),
});
export type UpdateExpertiseTagsInput = z.infer<typeof updateExpertiseTagsSchema>;

export const createResearchProjectSchema = z.object({
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().max(5000).nullable().optional(),
  domainId: z.coerce.number().int().positive(),
  status: z.enum(RESEARCH_PROJECT_STATUS_ENUM).default('active'),
  startYear: z.coerce.number().int().min(2000).max(2040),
  endYear: z.coerce.number().int().min(2000).max(2045).nullable().optional(),
});
export type CreateResearchProjectInput = z.infer<typeof createResearchProjectSchema>;

export const updateResearchProjectSchema = createResearchProjectSchema.partial();
export type UpdateResearchProjectInput = z.infer<typeof updateResearchProjectSchema>;

export const createRaOpeningSchema = z.object({
  rprojectId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(5000),
  requiredSkills: z.string().trim().max(2000).nullable().optional(),
  positions: z.coerce.number().int().min(1).max(25).default(1),
  deadlineAt: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid deadline'),
});
export type CreateRaOpeningInput = z.infer<typeof createRaOpeningSchema>;

export const applyRaOpeningSchema = z.object({
  statement: z.string().trim().max(3000).nullable().optional(),
});
export type ApplyRaOpeningInput = z.infer<typeof applyRaOpeningSchema>;

export const decideRaApplicationSchema = z.object({
  decision: z.enum(['accepted', 'declined']),
  teamRole: z.string().trim().max(100).nullable().optional(),
});
export type DecideRaApplicationInput = z.infer<typeof decideRaApplicationSchema>;

export const createContinuationRequestSchema = z.object({
  rprojectId: z.coerce.number().int().positive(),
  justification: z.string().trim().min(10).max(4000),
});
export type CreateContinuationRequestInput = z.infer<typeof createContinuationRequestSchema>;

export const decideContinuationRequestSchema = z.object({
  decision: z.enum(['approved', 'declined']),
});
export type DecideContinuationRequestInput = z.infer<typeof decideContinuationRequestSchema>;

export interface ResearchDomainDto {
  domainId: number;
  name: string;
}

export interface ResearchLookupsDto {
  domains: ResearchDomainDto[];
}

export interface FacultyExpertiseTagDto {
  domainId: number;
  domainName: string;
  proficiency: ExpertiseProficiency;
}

export interface ResearchProjectDto {
  rprojectId: number;
  piId: number;
  piName: string;
  title: string;
  description: string | null;
  domainId: number;
  domainName: string;
  status: ResearchProjectStatus;
  startYear: number;
  endYear: number | null;
}

export interface FacultyExpertiseProfileDto {
  facultyId: number;
  fullName: string;
  designation: string;
  departmentName: string | null;
  isResearcher: boolean;
  expertiseTags: FacultyExpertiseTagDto[];
  projects: ResearchProjectDto[];
}

export interface RaOpeningDto {
  openingId: number;
  piId: number;
  piName: string;
  rprojectId: number | null;
  projectTitle: string | null;
  title: string;
  description: string;
  requiredSkills: string | null;
  positions: number;
  deadlineAt: string;
  status: RaOpeningStatus;
  hasApplied?: boolean;
  applicantCount?: number;
}

export interface RaApplicationDto {
  raApplicationId: number;
  openingId: number;
  openingTitle: string;
  piName: string;
  studentId: number;
  studentName: string;
  universityId: string | null;
  statement: string | null;
  status: RaApplicationStatus;
  teamRole: string | null;
  appliedAt: string;
}

export interface ContinuationRequestDto {
  requestId: number;
  rprojectId: number;
  projectTitle: string;
  studentId: number;
  studentName: string;
  universityId: string | null;
  justification: string;
  status: ContinuationStatus;
  decidedBy: number | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface AdminAnalyticsDto {
  accounts: {
    totalUsers: number;
    activeStudents: number;
    activeFaculty: number;
    activeResearchers: number;
    verifiedAlumni: number;
    verifiedEmployers: number;
    pendingVerifications: number;
  };
  capstone: {
    archivedProjects: number;
    openTopics: number;
    submittedOrApprovedProposals: number;
  };
  career: {
    publishedPostings: number;
    pendingPostings: number;
    totalApplications: number;
    internshipApplications: number;
    offeredInternshipCount: number;
    offeredJobCount: number;
    internshipToJobConversionRate: number;
  };
  alumniAndMeetup: {
    verifiedAlumniCount: number;
    mentorshipRequests: number;
    feedPosts: number;
    meetups: number;
    meetupSlotBookings: number;
    careerDistribution: Array<{ industry: string; count: number }>;
  };
  research: {
    totalProjects: number;
    activeProjects: number;
    completedProjects: number;
    openRaPositions: number;
    totalRaApplications: number;
    byDepartment: Array<{ departmentName: string; projectCount: number }>;
  };
}
