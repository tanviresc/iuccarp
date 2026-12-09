import {
  type AuthUserDto,
  type FeedCategory,
  type FeedDeadlineDto,
  type FeedItemDto,
  type FeedResponseDto,
  type FeedStatDto,
} from '@iuccarp/shared';
import type {
  AdminAnalyticsService,
  AdminVerificationService,
} from '../admin-analytics-manager/index.js';
import type { AlumniService } from '../alumni-meetup-manager/index.js';
import type { ErrorLogger, SystemConfigService } from '../audit-logging/index.js';
import type { CapstoneService } from '../capstone-manager/index.js';
import type { CareerService } from '../career-internship-manager/index.js';
import type { ResearchService } from '../research-manager/index.js';

export interface FeedServiceDeps {
  capstoneService: CapstoneService;
  careerService: CareerService;
  alumniService: AlumniService;
  researchService: ResearchService;
  adminVerificationService: AdminVerificationService;
  adminAnalyticsService: AdminAnalyticsService;
  errorLogger: ErrorLogger;
  configService: SystemConfigService;
  nowProvider?: () => Date;
}

function truncateText(text: string | null | undefined, maxLen = 190): string {
  const clean = (text ?? '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

/**
 * Aggregates live, RBAC-scoped portal updates into a role-specific Handshake-style home feed.
 */
export class FeedService {
  private readonly nowProvider: () => Date;

  constructor(private readonly deps: FeedServiceDeps) {
    this.nowProvider = deps.nowProvider ?? (() => new Date());
  }

  private getTimeGreeting(firstName: string): string {
    const hour = this.nowProvider().getHours();
    const prefix = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    return `${prefix}, ${firstName}`;
  }

  async getFeedForUser(
    user: AuthUserDto,
    category: FeedCategory = 'all',
    q?: string
  ): Promise<FeedResponseDto> {
    const firstName = user.fullName.trim().split(/\s+/)[0] || user.fullName;
    const greeting = this.getTimeGreeting(firstName);
    const nowIso = this.nowProvider().toISOString();

    let items: FeedItemDto[] = [];
    let deadlines: FeedDeadlineDto[] = [];
    let quickStats: FeedStatDto[] = [];
    let statusLine = 'Explore live activity across your university portal.';

    if (user.role === 'student') {
      const [lookups, topics, ideas, archives, proposals, postings, openings, meetups, alumniPosts, apps] =
        await Promise.all([
          this.deps.capstoneService.getLookups(),
          this.deps.capstoneService.listTopics(),
          this.deps.capstoneService.listIdeas(),
          this.deps.capstoneService.searchArchive({ viewerUserId: user.userId }),
          this.deps.capstoneService.listProposalsForActor(user),
          this.deps.careerService.searchPublishedPostings({}, user),
          this.deps.researchService.listOpenings({}, user),
          this.deps.alumniService.listMeetups(user),
          this.deps.alumniService.listFeedPosts(),
          this.deps.careerService.listMyApplications(user),
        ]);

      const openTopics = topics.filter((t) => t.status === 'open' && t.remainingSlots > 0);
      statusLine = `${postings.length} live career roles · ${openTopics.length} open capstone topics · ${openings.length} RA openings`;
      quickStats = [
        { label: 'Active Applications', value: String(apps.length), to: '/app/career/applications' },
        { label: 'Open Topics', value: String(openTopics.length), to: '/app/capstone/topics' },
        { label: 'Published Roles', value: String(postings.length), to: '/app/career/jobs' },
        { label: 'RA Openings', value: String(openings.length), to: '/app/research/openings' },
      ];

      deadlines.push({
        id: 'proposal-deadline',
        title: 'Capstone Proposal Submission Window',
        category: 'capstone',
        dueAt: lookups.proposalDeadlineAt,
        to: '/app/capstone/proposals',
      });
      for (const p of postings.slice(0, 3)) {
        deadlines.push({
          id: `job-dl-${p.postingId}`,
          title: `${p.title} (${p.companyName})`,
          category: 'career',
          dueAt: p.deadlineAt,
          to: p.hasApplied ? '/app/career/applications' : `/app/career/jobs/${p.postingId}/apply`,
        });
      }
      for (const op of openings.slice(0, 2)) {
        deadlines.push({
          id: `ra-dl-${op.openingId}`,
          title: `${op.title} (RA)`,
          category: 'research',
          dueAt: op.deadlineAt,
          to: '/app/research/openings',
        });
      }

      for (const p of postings.slice(0, 5)) {
        items.push({
          id: `career-posting-${p.postingId}`,
          category: 'career',
          kind: p.postingType === 'internship' ? 'Internship' : 'Full-Time / Role',
          title: p.title,
          subtitle: p.companyName,
          summary: truncateText(p.description),
          metadata: [
            p.workMode,
            p.location ?? 'Dhaka / Hybrid',
            p.isPaid ? 'Paid' : 'Unpaid',
            `Due ${p.deadlineAt.slice(0, 10)}`,
          ],
          badge: p.hasApplied ? 'Applied' : p.postingType === 'internship' ? 'Internship' : 'Job',
          createdAt: p.createdAt,
          actionLabel: p.hasApplied ? 'View application' : 'View & apply',
          actionTo: p.hasApplied
            ? '/app/career/applications'
            : `/app/career/jobs/${p.postingId}/apply`,
        });
      }

      for (const prop of proposals.slice(0, 3)) {
        items.push({
          id: `capstone-proposal-${prop.proposalId}`,
          category: 'capstone',
          kind: 'Your Proposal',
          title: prop.title,
          subtitle: `Supervisor: ${prop.supervisorName}`,
          summary: truncateText(prop.abstract),
          metadata: [`Team ${prop.teamName}`, `Status: ${prop.status.replace(/_/g, ' ')}`],
          badge: prop.status.replace(/_/g, ' '),
          createdAt: prop.submittedAt ?? prop.lastSavedAt,
          actionLabel:
            prop.status === 'approved' ? 'Open project record' : 'Manage proposal',
          actionTo:
            prop.status === 'approved'
              ? `/app/capstone/projects/${prop.proposalId}`
              : '/app/capstone/proposals',
        });
      }

      for (const topic of openTopics.slice(0, 4)) {
        items.push({
          id: `capstone-topic-${topic.topicId}`,
          category: 'capstone',
          kind: 'Faculty Topic',
          title: topic.title,
          subtitle: topic.facultyName,
          summary: truncateText(topic.description),
          metadata: [`${topic.remainingSlots}/${topic.totalSlots} slots open`],
          badge: 'Open Slots',
          createdAt: topic.createdAt,
          actionLabel: 'Explore topic',
          actionTo: '/app/capstone/topics',
        });
      }

      for (const a of archives.slice(0, 4)) {
        items.push({
          id: `capstone-archive-${a.archiveId}`,
          category: 'capstone',
          kind: 'Capstone Archive',
          title: a.title,
          subtitle: `${a.domainName} · Supervised by ${a.supervisorName}`,
          summary: truncateText(a.abstract),
          metadata: [`Batch ${a.projectYear}`, `${a.starCount ?? 0} stars`, `${a.commentCount ?? 0} comments`],
          createdAt: a.archivedAt,
          actionLabel: 'Open archive record',
          actionTo: '/app/capstone/archive',
          archiveId: a.archiveId,
          starCount: a.starCount ?? 0,
          starredByMe: Boolean(a.starredByMe),
          commentCount: a.commentCount ?? 0,
        });
      }

      for (const idea of ideas.slice(0, 3)) {
        items.push({
          id: `capstone-idea-${idea.ideaId}`,
          category: 'capstone',
          kind: 'Idea Board',
          title: idea.title,
          subtitle: `Posted by ${idea.studentName}`,
          summary: truncateText(idea.description),
          metadata: [`${idea.comments.length} advice/comments`, idea.status.replace(/_/g, ' ')],
          createdAt: idea.createdAt,
          actionLabel: 'View discussion',
          actionTo: '/app/capstone/ideas',
        });
      }

      for (const op of openings.slice(0, 3)) {
        items.push({
          id: `research-opening-${op.openingId}`,
          category: 'research',
          kind: 'Research Opening',
          title: op.title,
          subtitle: `PI: ${op.piName}`,
          summary: truncateText(op.description),
          metadata: [
            op.projectTitle ?? 'Lab opening',
            `Due ${op.deadlineAt.slice(0, 10)}`,
          ],
          badge: op.hasApplied ? 'Applied' : 'RA Opening',
          createdAt: op.deadlineAt,
          actionLabel: 'View RA opening',
          actionTo: '/app/research/openings',
        });
      }

      for (const m of meetups.slice(0, 2)) {
        items.push({
          id: `alumni-meetup-${m.meetupId}`,
          category: 'alumni',
          kind: 'Annual Meetup',
          title: m.title,
          subtitle: m.venue ?? 'EWU Campus Venue',
          summary: `${m.rsvpCount} attending · ${m.showcases.length} alumni project showcases announced`,
          metadata: [m.eventDate.slice(0, 10), m.hasRsvped ? 'RSVP confirmed' : 'Open RSVP'],
          badge: m.hasRsvped ? 'Attending' : 'Upcoming Event',
          createdAt: nowIso,
          actionLabel: 'View meetup',
          actionTo: '/app/alumni/meetup',
        });
      }

      for (const fp of alumniPosts.slice(0, 3)) {
        items.push({
          id: `alumni-post-${fp.postId}`,
          category: 'alumni',
          kind: 'Alumni Community',
          title: fp.title,
          subtitle: `${fp.alumnusName}${fp.alumnusOrganization ? ` · ${fp.alumnusOrganization}` : ''}`,
          summary: truncateText(fp.body),
          metadata: [fp.postType.replace(/_/g, ' ')],
          createdAt: fp.createdAt,
          actionLabel: 'Read in Meetup & Feed',
          actionTo: '/app/alumni/meetup',
        });
      }
    } else if (user.role === 'faculty') {
      const [ideas, proposals, archives, postings, openings] = await Promise.all([
        this.deps.capstoneService.listIdeas(),
        this.deps.capstoneService.listProposalsForActor(user),
        this.deps.capstoneService.searchArchive({ viewerUserId: user.userId }),
        this.deps.careerService.searchPublishedPostings({}, user),
        this.deps.researchService.listOpenings({}, user),
      ]);

      const pendingProposals = proposals.filter(
        (p) => p.status === 'submitted' || p.status === 'under_review'
      );
      let piStatsExtra: FeedStatDto[] = [];
      if (user.isResearcher) {
        const [piOpenings, continuations] = await Promise.all([
          this.deps.researchService.listMyOpeningsWithApplicants(user),
          this.deps.researchService.listContinuations(user),
        ]);
        const pendingContinuations = continuations.filter((c) => c.status === 'pending');
        const totalRaApplicants = piOpenings.reduce((acc, o) => acc + o.applicants.length, 0);
        piStatsExtra = [
          { label: 'RA Applicants', value: String(totalRaApplicants), to: '/app/research/pi' },
          {
            label: 'Continuations',
            value: String(pendingContinuations.length),
            to: '/app/research/pi',
          },
        ];

        for (const op of piOpenings.slice(0, 3)) {
          if (op.applicants.length > 0) {
            items.push({
              id: `pi-ra-${op.openingId}`,
              category: 'research',
              kind: 'PI Workspace',
              title: op.title,
              subtitle: `${op.applicants.length} student applicant(s)`,
              summary: truncateText(op.description),
              metadata: [`Status: ${op.status}`, `Due ${op.deadlineAt.slice(0, 10)}`],
              badge: 'Action Required',
              createdAt: op.deadlineAt,
              actionLabel: 'Review applicants',
              actionTo: '/app/research/pi',
            });
          }
        }
        for (const cont of pendingContinuations.slice(0, 3)) {
          items.push({
            id: `pi-cont-${cont.requestId}`,
            category: 'research',
            kind: 'Continuation Request',
            title: cont.projectTitle,
            subtitle: `From ${cont.studentName}`,
            summary: truncateText(cont.justification),
            metadata: ['Pending PI decision'],
            badge: 'Pending Review',
            createdAt: cont.createdAt,
            actionLabel: 'Review request',
            actionTo: '/app/research/pi',
          });
        }
      }

      statusLine = `${pendingProposals.length} proposal(s) awaiting decision · ${ideas.length} student ideas on board`;
      quickStats = [
        {
          label: 'Pending Proposals',
          value: String(pendingProposals.length),
          to: '/app/capstone/supervision',
        },
        { label: 'Ideas on Board', value: String(ideas.length), to: '/app/capstone/ideas' },
        { label: 'Archived Projects', value: String(archives.length), to: '/app/capstone/archive' },
        ...piStatsExtra,
      ];

      for (const prop of proposals.slice(0, 5)) {
        items.push({
          id: `faculty-prop-${prop.proposalId}`,
          category: 'capstone',
          kind: 'Supervision Queue',
          title: prop.title,
          subtitle: `Team ${prop.teamName}`,
          summary: truncateText(prop.abstract),
          metadata: [`Status: ${prop.status.replace(/_/g, ' ')}`],
          badge: prop.status === 'submitted' ? 'Needs Decision' : prop.status.replace(/_/g, ' '),
          createdAt: prop.submittedAt ?? prop.lastSavedAt,
          actionLabel:
            prop.status === 'approved' ? 'Open project record' : 'Review in Supervision',
          actionTo:
            prop.status === 'approved'
              ? `/app/capstone/projects/${prop.proposalId}`
              : '/app/capstone/supervision',
        });
      }

      for (const idea of ideas.slice(0, 5)) {
        const hasAdvice = idea.comments.some((c) => c.commentType === 'faculty_advice');
        items.push({
          id: `faculty-idea-${idea.ideaId}`,
          category: 'capstone',
          kind: 'Student Idea',
          title: idea.title,
          subtitle: idea.studentName,
          summary: truncateText(idea.description),
          metadata: [
            hasAdvice ? 'Has faculty advice' : 'Needs faculty advice',
            `${idea.comments.length} comment(s)`,
          ],
          badge: hasAdvice ? undefined : 'Needs Advice',
          createdAt: idea.createdAt,
          actionLabel: 'Offer faculty advice',
          actionTo: '/app/capstone/ideas',
        });
      }

      for (const a of archives.slice(0, 4)) {
        items.push({
          id: `faculty-archive-${a.archiveId}`,
          category: 'capstone',
          kind: 'Capstone Archive',
          title: a.title,
          subtitle: `${a.domainName} · ${a.supervisorName}`,
          summary: truncateText(a.abstract),
          metadata: [`Batch ${a.projectYear}`, `${a.starCount ?? 0} stars`, `${a.commentCount ?? 0} comments`],
          createdAt: a.archivedAt,
          actionLabel: 'Open archive record',
          actionTo: '/app/capstone/archive',
          archiveId: a.archiveId,
          starCount: a.starCount ?? 0,
          starredByMe: Boolean(a.starredByMe),
          commentCount: a.commentCount ?? 0,
        });
      }

      for (const op of openings.slice(0, 2)) {
        items.push({
          id: `faculty-ra-${op.openingId}`,
          category: 'research',
          kind: 'Research Opening',
          title: op.title,
          subtitle: `PI: ${op.piName}`,
          summary: truncateText(op.description),
          metadata: [`Due ${op.deadlineAt.slice(0, 10)}`],
          createdAt: op.deadlineAt,
          actionLabel: 'View openings',
          actionTo: '/app/research/openings',
        });
      }

      for (const p of postings.slice(0, 2)) {
        items.push({
          id: `faculty-job-${p.postingId}`,
          category: 'career',
          kind: 'Career Board',
          title: p.title,
          subtitle: p.companyName,
          summary: truncateText(p.description),
          metadata: [p.workMode, `Due ${p.deadlineAt.slice(0, 10)}`],
          createdAt: p.createdAt,
          actionLabel: 'View job board',
          actionTo: '/app/career/jobs',
        });
      }
    } else if (user.role === 'alumni') {
      const [mentorships, meetups, posts] = await Promise.all([
        this.deps.alumniService.listMentorshipRequests(user),
        this.deps.alumniService.listMeetups(user),
        this.deps.alumniService.listFeedPosts(),
      ]);

      const pendingMentorship = mentorships.filter((m) => m.status === 'pending');
      statusLine = `${pendingMentorship.length} pending mentorship request(s) · ${meetups.length} meetup(s)`;
      quickStats = [
        {
          label: 'Mentorship Requests',
          value: String(pendingMentorship.length),
          to: '/app/alumni/mentorship',
        },
        { label: 'Annual Meetups', value: String(meetups.length), to: '/app/alumni/meetup' },
        { label: 'Community Posts', value: String(posts.length), to: '/app/alumni/meetup' },
      ];

      for (const req of mentorships.slice(0, 5)) {
        items.push({
          id: `alumni-mentor-${req.requestId}`,
          category: 'alumni',
          kind: 'Mentorship Request',
          title: `${req.requestType.toUpperCase()} request from ${req.studentName}`,
          subtitle: req.universityId ?? 'EWU Student',
          summary: truncateText(req.message),
          metadata: [`Status: ${req.status}`],
          badge: req.status === 'pending' ? 'Needs Response' : req.status,
          createdAt: req.createdAt,
          actionLabel: 'Respond',
          actionTo: '/app/alumni/mentorship',
        });
      }

      for (const m of meetups.slice(0, 3)) {
        deadlines.push({
          id: `alumni-meetup-dl-${m.meetupId}`,
          title: m.title,
          category: 'alumni',
          dueAt: m.eventDate,
          to: '/app/alumni/meetup',
        });
        items.push({
          id: `alumni-meetup-${m.meetupId}`,
          category: 'alumni',
          kind: 'Annual Meetup',
          title: m.title,
          subtitle: m.venue ?? 'EWU Campus Venue',
          summary: `${m.rsvpCount} RSVPs · Publish your project showcase or 1-on-1 mentorship slots.`,
          metadata: [m.eventDate.slice(0, 10), `${m.showcases.length} showcases`],
          badge: 'Meetup Hub',
          createdAt: nowIso,
          actionLabel: 'Manage showcases & slots',
          actionTo: '/app/alumni/meetup',
        });
      }

      for (const fp of posts.slice(0, 5)) {
        items.push({
          id: `alumni-feed-${fp.postId}`,
          category: 'alumni',
          kind: 'Community Feed',
          title: fp.title,
          subtitle: `${fp.alumnusName}${fp.alumnusOrganization ? ` · ${fp.alumnusOrganization}` : ''}`,
          summary: truncateText(fp.body),
          metadata: [fp.postType.replace(/_/g, ' ')],
          createdAt: fp.createdAt,
          actionLabel: 'Open meetup & feed',
          actionTo: '/app/alumni/meetup',
        });
      }
    } else if (user.role === 'employer') {
      const myPostings = await this.deps.careerService.listEmployerPostings(user);
      const totalApplicants = myPostings.reduce((acc, p) => acc + (p.applicantCount ?? 0), 0);
      const publishedCount = myPostings.filter((p) => p.status === 'published').length;
      statusLine = `${publishedCount} live posting(s) · ${totalApplicants} total applicant(s) received`;

      quickStats = [
        { label: 'Total Postings', value: String(myPostings.length), to: '/app/career/postings' },
        { label: 'Published', value: String(publishedCount), to: '/app/career/postings' },
        { label: 'Total Applicants', value: String(totalApplicants), to: '/app/career/postings' },
      ];

      for (const p of myPostings) {
        if (p.status === 'published') {
          deadlines.push({
            id: `emp-dl-${p.postingId}`,
            title: p.title,
            category: 'career',
            dueAt: p.deadlineAt,
            to: '/app/career/postings',
          });
        }
        items.push({
          id: `emp-posting-${p.postingId}`,
          category: 'career',
          kind: p.postingType === 'internship' ? 'Your Internship' : 'Your Job Posting',
          title: p.title,
          subtitle: `${p.applicantCount ?? 0} applicant(s) · ${p.screeningQuestions?.length ?? 0} screening question(s)`,
          summary: truncateText(p.description),
          metadata: [
            `Status: ${p.status.replace(/_/g, ' ')}`,
            p.workMode,
            `Due ${p.deadlineAt.slice(0, 10)}`,
          ],
          badge: p.status.replace(/_/g, ' '),
          createdAt: p.createdAt,
          actionLabel:
            (p.applicantCount ?? 0) > 0 ? 'Review applicants' : 'Manage posting',
          actionTo: '/app/career/postings',
        });
      }
    } else if (user.role === 'admin') {
      const [verifications, pendingPostings, archives, analytics] = await Promise.all([
        this.deps.adminVerificationService.listVerificationRequests({ status: 'pending' }),
        this.deps.careerService.listAdminPostings(user, 'pending_approval'),
        this.deps.capstoneService.searchArchive({ viewerUserId: user.userId }),
        this.deps.adminAnalyticsService.getSummary(),
      ]);

      statusLine = `${verifications.length} pending account verification(s) · ${pendingPostings.length} posting(s) awaiting approval`;
      quickStats = [
        { label: 'Account Queue', value: String(verifications.length), to: '/app/admin/queue' },
        { label: 'Posting Queue', value: String(pendingPostings.length), to: '/app/admin/queue' },
        { label: 'Total Users', value: String(analytics.accounts.totalUsers), to: '/app/admin/analytics' },
        { label: 'Archived Capstones', value: String(archives.length), to: '/app/capstone/archive' },
      ];

      for (const vr of verifications.slice(0, 5)) {
        items.push({
          id: `admin-ver-${vr.requestId}`,
          category: 'admin',
          kind: 'Verification Queue',
          title: `${vr.applicant.fullName} (${vr.requestType.replace(/_/g, ' ')})`,
          subtitle: vr.applicant.email,
          summary: `Awaiting Admin verification approval before portal access is activated.`,
          metadata: [vr.requestType.replace(/_/g, ' '), `Requested ${vr.submittedAt.slice(0, 10)}`],
          badge: 'Pending Approval',
          createdAt: vr.submittedAt,
          actionLabel: 'Review in queue',
          actionTo: '/app/admin/queue',
        });
      }

      for (const p of pendingPostings.slice(0, 5)) {
        items.push({
          id: `admin-post-${p.postingId}`,
          category: 'admin',
          kind: 'Posting Approval',
          title: p.title,
          subtitle: p.companyName,
          summary: truncateText(p.description),
          metadata: [p.postingType, p.workMode, `Due ${p.deadlineAt.slice(0, 10)}`],
          badge: 'Awaiting Approval',
          createdAt: p.createdAt,
          actionLabel: 'Approve or reject',
          actionTo: '/app/admin/queue',
        });
      }

      for (const a of archives.slice(0, 4)) {
        items.push({
          id: `admin-archive-${a.archiveId}`,
          category: 'capstone',
          kind: 'Capstone Archive',
          title: a.title,
          subtitle: `${a.domainName} · ${a.supervisorName}`,
          summary: truncateText(a.abstract),
          metadata: [`Batch ${a.projectYear}`, `${a.starCount ?? 0} stars`, `${a.commentCount ?? 0} comments`],
          createdAt: a.archivedAt,
          actionLabel: 'Open archive record',
          actionTo: '/app/capstone/archive',
          archiveId: a.archiveId,
          starCount: a.starCount ?? 0,
          starredByMe: Boolean(a.starredByMe),
          commentCount: a.commentCount ?? 0,
        });
      }
    } else if (user.role === 'maintenance') {
      const [errorsRes, configs] = await Promise.all([
        this.deps.errorLogger.list({ limit: 10, offset: 0 }),
        this.deps.configService.listAll(),
      ]);
      statusLine = `${errorsRes.total} logged error event(s) · ${configs.length} system configuration key(s)`;
      quickStats = [
        { label: 'Error Logs', value: String(errorsRes.total), to: '/app/maintenance' },
        { label: 'Config Keys', value: String(configs.length), to: '/app/maintenance' },
        { label: 'Audit Logs', value: 'View', to: '/app/audit-logs' },
      ];

      for (const err of errorsRes.items.slice(0, 6)) {
        items.push({
          id: `maint-err-${err.errorId}`,
          category: 'admin',
          kind: `Runtime ${err.severity}`,
          title: err.message,
          subtitle: err.module,
          summary: err.route ? `Route: ${err.route}` : 'System diagnostic event',
          metadata: [err.severity, err.occurredAt.slice(0, 10)],
          badge: err.severity,
          createdAt: err.occurredAt,
          actionLabel: 'Open Maintenance',
          actionTo: '/app/maintenance',
        });
      }
      if (items.length === 0) {
        items.push({
          id: 'maint-healthy',
          category: 'admin',
          kind: 'System Health',
          title: 'All monitored services operating normally',
          subtitle: `${configs.length} system configuration settings active`,
          summary: 'No recent unhandled server errors recorded in error_log.',
          metadata: ['Healthy'],
          badge: 'Healthy',
          createdAt: nowIso,
          actionLabel: 'Inspect maintenance console',
          actionTo: '/app/maintenance',
        });
      }
    }

    if (category !== 'all') {
      items = items.filter((i) => i.category === category);
    }
    if (q && q.trim()) {
      const needle = q.trim().toLowerCase();
      items = items.filter((i) =>
        `${i.title} ${i.subtitle} ${i.summary} ${i.kind} ${i.metadata.join(' ')}`
          .toLowerCase()
          .includes(needle)
      );
    }

    items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    deadlines.sort((a, b) => a.dueAt.localeCompare(b.dueAt));

    return {
      greeting,
      statusLine,
      quickStats,
      items: items.slice(0, 30),
      deadlines: deadlines.slice(0, 6),
    };
  }
}
