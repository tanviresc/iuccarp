import { z } from 'zod';

export const TOPIC_STATUSES = ['open', 'closed'] as const;
export type TopicStatus = (typeof TOPIC_STATUSES)[number];

export const IDEA_STATUSES = ['open', 'ready_for_proposal', 'closed'] as const;
export type IdeaStatus = (typeof IDEA_STATUSES)[number];

export const PROPOSAL_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'revision_requested',
  'approved',
  'rejected',
] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

export const MILESTONE_TYPES = [
  'proposal_doc',
  'progress_report',
  'final_report',
  'demo_link',
] as const;
export type MilestoneType = (typeof MILESTONE_TYPES)[number];

export const MILESTONE_STATUSES = ['pending', 'submitted', 'reviewed'] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];

export const createTopicSchema = z.object({
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(5000),
  requiredSkills: z.string().trim().max(1000).optional(),
  totalSlots: z.coerce.number().int().min(1).max(20),
});
export type CreateTopicInput = z.infer<typeof createTopicSchema>;

export const updateTopicSchema = z.object({
  title: z.string().trim().min(4).max(200).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  requiredSkills: z.string().trim().max(1000).nullable().optional(),
  totalSlots: z.coerce.number().int().min(1).max(20).optional(),
  status: z.enum(TOPIC_STATUSES).optional(),
});
export type UpdateTopicInput = z.infer<typeof updateTopicSchema>;

export const createIdeaSchema = z.object({
  title: z.string().trim().min(4).max(200),
  description: z.string().trim().min(10).max(5000),
  keywords: z.string().trim().max(255).optional(),
});
export type CreateIdeaInput = z.infer<typeof createIdeaSchema>;

export const createIdeaAdviceSchema = z.object({
  body: z.string().trim().min(3).max(3000),
});
export type CreateIdeaAdviceInput = z.infer<typeof createIdeaAdviceSchema>;

export const originalityCheckSchema = z.object({
  title: z.string().trim().min(2).max(200),
  keywords: z.string().trim().max(255).optional(),
  abstract: z.string().trim().min(5).max(8000),
});
export type OriginalityCheckInput = z.infer<typeof originalityCheckSchema>;

export const createTeamSchema = z.object({
  name: z.string().trim().min(2).max(100),
  memberEmails: z.array(z.string().trim().email()).max(5).default([]),
});
export type CreateTeamInput = z.infer<typeof createTeamSchema>;

export const createProposalDraftSchema = z.object({
  teamId: z.coerce.number().int().positive(),
  topicId: z.coerce.number().int().positive().nullable().optional(),
  supervisorId: z.coerce.number().int().positive(),
  title: z.string().trim().min(4).max(200),
  abstract: z.string().trim().min(10).max(8000),
});
export type CreateProposalDraftInput = z.infer<typeof createProposalDraftSchema>;

export const updateProposalDraftSchema = z.object({
  topicId: z.coerce.number().int().positive().nullable().optional(),
  supervisorId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(4).max(200).optional(),
  abstract: z.string().trim().min(10).max(8000).optional(),
});
export type UpdateProposalDraftInput = z.infer<typeof updateProposalDraftSchema>;

export const proposalDecisionSchema = z.object({
  status: z.enum(['under_review', 'revision_requested', 'approved', 'rejected']),
  decisionNote: z.string().trim().max(2000).optional(),
});
export type ProposalDecisionInput = z.infer<typeof proposalDecisionSchema>;

export const submitDemoMilestoneSchema = z.object({
  demoUrl: z.string().trim().url().max(255),
});
export type SubmitDemoMilestoneInput = z.infer<typeof submitDemoMilestoneSchema>;

export const createFeedbackSchema = z.object({
  comment: z.string().trim().min(2).max(3000),
});
export type CreateFeedbackInput = z.infer<typeof createFeedbackSchema>;

export const archiveProjectSchema = z.object({
  proposalId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(4).max(200),
  abstract: z.string().trim().min(10).max(8000),
  supervisorId: z.coerce.number().int().positive(),
  domainId: z.coerce.number().int().positive(),
  projectYear: z.coerce.number().int().min(2015).max(2040),
  tools: z.string().trim().max(1000).optional(),
  results: z.string().trim().max(4000).optional(),
  limitations: z.string().trim().min(1, 'Limitations are required before archiving'),
  futureWork: z.string().trim().min(1, 'Future work is required before archiving'),
  reportUrl: z.string().trim().url().max(255).optional().or(z.literal('')),
  githubUrl: z.string().trim().url().max(255).optional().or(z.literal('')),
  technologyIds: z.array(z.coerce.number().int().positive()).default([]),
});
export type ArchiveProjectInput = z.infer<typeof archiveProjectSchema>;

export const archiveCommentCreateSchema = z.object({
  body: z.string().trim().min(2, 'Comment must be at least 2 characters').max(2000),
});
export type ArchiveCommentCreateInput = z.infer<typeof archiveCommentCreateSchema>;

export const archiveCommentUpdateSchema = z.object({
  body: z.string().trim().min(2, 'Comment must be at least 2 characters').max(2000),
});
export type ArchiveCommentUpdateInput = z.infer<typeof archiveCommentUpdateSchema>;

export interface ArchiveCommentDto {
  commentId: number;
  archiveId: number;
  userId: number;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  isEdited: boolean;
}

export interface DomainDto {
  domainId: number;
  name: string;
}

export interface TechnologyDto {
  technologyId: number;
  name: string;
}

export interface FacultySupervisorDto {
  userId: number;
  fullName: string;
  email: string;
  designation: string;
  departmentName?: string;
}

export interface CapstoneLookupsDto {
  domains: DomainDto[];
  technologies: TechnologyDto[];
  supervisors: FacultySupervisorDto[];
  proposalDeadlineAt: string;
}

export interface ArchivedProjectDto {
  archiveId: number;
  proposalId: number | null;
  title: string;
  abstract: string;
  supervisorId: number;
  supervisorName: string;
  domainId: number;
  domainName: string;
  projectYear: number;
  tools: string | null;
  results: string | null;
  limitations: string;
  futureWork: string;
  reportUrl: string | null;
  githubUrl: string | null;
  technologies: TechnologyDto[];
  archivedBy: number | null;
  archivedAt: string;
  starCount?: number;
  starredByMe?: boolean;
  commentCount?: number;
}

export interface CapstoneTopicDto {
  topicId: number;
  facultyId: number;
  facultyName: string;
  title: string;
  description: string;
  requiredSkills: string | null;
  totalSlots: number;
  remainingSlots: number;
  status: TopicStatus;
  createdAt: string;
}

export interface IdeaCommentDto {
  commentId: number;
  ideaId: number;
  authorId: number;
  authorName: string;
  authorRole: string;
  commentType: 'peer' | 'faculty_advice';
  body: string;
  createdAt: string;
}

export interface IdeaDto {
  ideaId: number;
  studentId: number;
  studentName: string;
  title: string;
  description: string;
  keywords: string | null;
  status: IdeaStatus;
  createdAt: string;
  comments: IdeaCommentDto[];
}

export interface OriginalityMatchDto {
  archiveId: number;
  title: string;
  projectYear: number;
  score: number;
  matchedKeywords: string[];
  limitations: string;
  futureWork: string;
}

export interface TeamMemberDto {
  studentId: number;
  fullName: string;
  email: string;
  universityId: string | null;
  joinedAt: string;
}

export interface TeamDto {
  teamId: number;
  name: string;
  createdBy: number;
  createdAt: string;
  members: TeamMemberDto[];
}

export interface ProposalDto {
  proposalId: number;
  teamId: number;
  teamName: string;
  topicId: number | null;
  topicTitle: string | null;
  supervisorId: number;
  supervisorName: string;
  title: string;
  abstract: string;
  status: ProposalStatus;
  lastSavedAt: string;
  submittedAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
}

export interface SubmissionFileDto {
  fileId: number;
  milestoneId: number;
  uploadedBy: number;
  uploadedByName: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  scanStatus: 'pending' | 'clean' | 'infected';
  uploadedAt: string;
}

export interface FeedbackDto {
  feedbackId: number;
  milestoneId: number;
  supervisorId: number;
  supervisorName: string;
  comment: string;
  createdAt: string;
}

export interface MilestoneDto {
  milestoneId: number;
  proposalId: number;
  milestoneType: MilestoneType;
  title: string;
  dueAt: string;
  submittedAt: string | null;
  status: MilestoneStatus;
  demoUrl: string | null;
  files: SubmissionFileDto[];
  feedbacks: FeedbackDto[];
}

export interface SharedProjectRecordDto {
  proposal: ProposalDto;
  team: TeamDto;
  milestones: MilestoneDto[];
}
