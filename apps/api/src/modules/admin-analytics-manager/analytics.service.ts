import { eq } from 'drizzle-orm';
import type { AdminAnalyticsDto } from '@iuccarp/shared';
import type { InMemoryAccountRepository } from '../account-manager/account.repository.js';
import type { InMemoryAlumniRepository } from '../alumni-meetup-manager/alumni.repository.js';
import type { InMemoryCapstoneRepository } from '../capstone-manager/capstone.repository.js';
import type { InMemoryCareerRepository } from '../career-internship-manager/career.repository.js';
import { schema, type AppDatabase } from '../data-access-layer/index.js';
import type { InMemoryResearchRepository } from '../research-manager/research.repository.js';
import type { VerificationRequestRepository } from './verification-request.repository.js';

export interface AnalyticsDataSource {
  getSummary(): Promise<AdminAnalyticsDto>;
}

function roundConversion(offeredJobs: number, internshipApps: number): number {
  if (internshipApps <= 0) return 0;
  return Math.round((offeredJobs / internshipApps) * 1000) / 10;
}

export class DrizzleAnalyticsDataSource implements AnalyticsDataSource {
  constructor(private readonly db: AppDatabase) {}

  async getSummary(): Promise<AdminAnalyticsDto> {
    const [
      users,
      faculties,
      verifs,
      archives,
      topics,
      proposals,
      postings,
      apps,
      alumniRows,
      mentorships,
      feedPosts,
      meetups,
      bookings,
      departments,
      rProjects,
      raOpenings,
      raApps,
    ] = await Promise.all([
      this.db.select().from(schema.user),
      this.db.select().from(schema.facultyProfile),
      this.db.select().from(schema.verificationRequest),
      this.db.select({ archiveId: schema.archivedProject.archiveId }).from(schema.archivedProject),
      this.db.select({ status: schema.capstoneTopic.status }).from(schema.capstoneTopic),
      this.db.select({ status: schema.proposal.status }).from(schema.proposal),
      this.db.select().from(schema.posting),
      this.db.select().from(schema.application),
      this.db
        .select({
          userId: schema.alumniProfile.userId,
          industry: schema.alumniProfile.industry,
          status: schema.user.status,
        })
        .from(schema.alumniProfile)
        .innerJoin(schema.user, eq(schema.alumniProfile.userId, schema.user.userId)),
      this.db
        .select({ requestId: schema.mentorshipRequest.requestId })
        .from(schema.mentorshipRequest),
      this.db.select({ postId: schema.feedPost.postId }).from(schema.feedPost),
      this.db.select({ meetupId: schema.meetup.meetupId }).from(schema.meetup),
      this.db.select({ bookingId: schema.slotBooking.bookingId }).from(schema.slotBooking),
      this.db.select().from(schema.department),
      this.db.select().from(schema.researchProject),
      this.db.select().from(schema.raOpening),
      this.db.select({ raApplicationId: schema.raApplication.raApplicationId }).from(schema.raApplication),
    ]);

    const postingTypeById = new Map(postings.map((p) => [p.postingId, p.postingType]));
    let internshipApplications = 0;
    let offeredInternshipCount = 0;
    let offeredJobCount = 0;
    for (const a of apps) {
      const pType = postingTypeById.get(a.postingId);
      if (pType === 'internship') {
        internshipApplications++;
        if (a.status === 'offered') offeredInternshipCount++;
      } else if (pType === 'job' && a.status === 'offered') {
        offeredJobCount++;
      }
    }

    const activeAlumni = alumniRows.filter((a) => a.status === 'active');
    const industryCounts = new Map<string, number>();
    for (const a of activeAlumni) {
      const label = a.industry?.trim() || 'Unspecified';
      industryCounts.set(label, (industryCounts.get(label) ?? 0) + 1);
    }

    const deptNameById = new Map(departments.map((d) => [d.departmentId, d.name]));
    const deptByFacultyId = new Map(
      faculties.map((f) => [f.userId, deptNameById.get(f.departmentId) ?? 'General'])
    );
    const deptProjectCounts = new Map<string, number>();
    for (const rp of rProjects) {
      const dName = deptByFacultyId.get(rp.piId) ?? 'General';
      deptProjectCounts.set(dName, (deptProjectCounts.get(dName) ?? 0) + 1);
    }

    return {
      accounts: {
        totalUsers: users.length,
        activeStudents: users.filter((u) => u.role === 'student' && u.status === 'active').length,
        activeFaculty: users.filter((u) => u.role === 'faculty' && u.status === 'active').length,
        activeResearchers: faculties.filter((f) =>
          users.some((u) => u.userId === f.userId && u.status === 'active' && f.isResearcher)
        ).length,
        verifiedAlumni: activeAlumni.length,
        verifiedEmployers: users.filter((u) => u.role === 'employer' && u.status === 'active').length,
        pendingVerifications: verifs.filter((v) => v.status === 'pending').length,
      },
      capstone: {
        archivedProjects: archives.length,
        openTopics: topics.filter((t) => t.status === 'open').length,
        submittedOrApprovedProposals: proposals.filter((p) =>
          ['submitted', 'under_review', 'approved'].includes(p.status)
        ).length,
      },
      career: {
        publishedPostings: postings.filter((p) => p.status === 'published').length,
        pendingPostings: postings.filter((p) => p.status === 'pending_approval').length,
        totalApplications: apps.length,
        internshipApplications,
        offeredInternshipCount,
        offeredJobCount,
        internshipToJobConversionRate: roundConversion(offeredJobCount, internshipApplications),
      },
      alumniAndMeetup: {
        verifiedAlumniCount: activeAlumni.length,
        mentorshipRequests: mentorships.length,
        feedPosts: feedPosts.length,
        meetups: meetups.length,
        meetupSlotBookings: bookings.length,
        careerDistribution: [...industryCounts.entries()]
          .map(([industry, count]) => ({ industry, count }))
          .sort((a, b) => b.count - a.count),
      },
      research: {
        totalProjects: rProjects.length,
        activeProjects: rProjects.filter((p) => p.status === 'active').length,
        completedProjects: rProjects.filter((p) => p.status === 'completed').length,
        openRaPositions: raOpenings.filter((o) => o.status === 'open').length,
        totalRaApplications: raApps.length,
        byDepartment: [...deptProjectCounts.entries()]
          .map(([departmentName, projectCount]) => ({ departmentName, projectCount }))
          .sort((a, b) => b.projectCount - a.projectCount),
      },
    };
  }
}

export class InMemoryAnalyticsDataSource implements AnalyticsDataSource {
  constructor(
    private readonly accounts: InMemoryAccountRepository,
    private readonly verificationRequests: VerificationRequestRepository,
    private readonly capstone: InMemoryCapstoneRepository,
    private readonly career: InMemoryCareerRepository,
    private readonly alumni: InMemoryAlumniRepository,
    private readonly research: InMemoryResearchRepository
  ) {}

  async getSummary(): Promise<AdminAnalyticsDto> {
    const [
      allAccounts,
      pendingVerifs,
      archives,
      topics,
      postings,
      verifiedAlumni,
      feedPosts,
      meetups,
      researchProjects,
      raOpenings,
      raApps,
    ] = await Promise.all([
      this.accounts.listAllFullProfiles(),
      this.verificationRequests.list({ status: 'pending' }),
      this.capstone.searchArchive({}),
      this.capstone.listTopics(),
      this.career.listPostings({}),
      this.alumni.listVerifiedAlumni(),
      this.alumni.listFeedPosts(),
      this.alumni.listMeetups(),
      this.research.listAllResearchProjects(),
      this.research.listRaOpenings({}),
      this.research.listAllRaApplications(),
    ]);

    const proposals = await this.capstone.listAllProposals();
    const apps = this.career.listAllApplications();
    const postingTypeById = new Map(postings.map((p) => [p.postingId, p.postingType]));

    let internshipApplications = 0;
    let offeredInternshipCount = 0;
    let offeredJobCount = 0;
    for (const a of apps) {
      const pType = postingTypeById.get(a.postingId);
      if (pType === 'internship') {
        internshipApplications++;
        if (a.status === 'offered') offeredInternshipCount++;
      } else if (pType === 'job' && a.status === 'offered') {
        offeredJobCount++;
      }
    }

    const industryCounts = new Map<string, number>();
    for (const a of verifiedAlumni) {
      const label = a.industry?.trim() || 'Unspecified';
      industryCounts.set(label, (industryCounts.get(label) ?? 0) + 1);
    }

    const deptByFacultyId = new Map<number, string>();
    for (const acc of allAccounts) {
      if (acc.facultyProfile) {
        deptByFacultyId.set(
          acc.user.userId,
          acc.facultyProfile.departmentName ?? 'General'
        );
      }
    }
    const deptProjectCounts = new Map<string, number>();
    for (const rp of researchProjects) {
      const dName = deptByFacultyId.get(rp.piId) ?? 'General';
      deptProjectCounts.set(dName, (deptProjectCounts.get(dName) ?? 0) + 1);
    }

    return {
      accounts: {
        totalUsers: allAccounts.length,
        activeStudents: allAccounts.filter(
          (a) => a.user.role === 'student' && a.user.status === 'active'
        ).length,
        activeFaculty: allAccounts.filter(
          (a) => a.user.role === 'faculty' && a.user.status === 'active'
        ).length,
        activeResearchers: allAccounts.filter(
          (a) => a.user.role === 'faculty' && a.user.status === 'active' && a.user.isResearcher
        ).length,
        verifiedAlumni: verifiedAlumni.length,
        verifiedEmployers: allAccounts.filter(
          (a) => a.user.role === 'employer' && a.user.status === 'active'
        ).length,
        pendingVerifications: pendingVerifs.length,
      },
      capstone: {
        archivedProjects: archives.length,
        openTopics: topics.filter((t) => t.status === 'open').length,
        submittedOrApprovedProposals: proposals.filter((p) =>
          ['submitted', 'under_review', 'approved'].includes(p.status)
        ).length,
      },
      career: {
        publishedPostings: postings.filter((p) => p.status === 'published').length,
        pendingPostings: postings.filter((p) => p.status === 'pending_approval').length,
        totalApplications: apps.length,
        internshipApplications,
        offeredInternshipCount,
        offeredJobCount,
        internshipToJobConversionRate: roundConversion(offeredJobCount, internshipApplications),
      },
      alumniAndMeetup: {
        verifiedAlumniCount: verifiedAlumni.length,
        mentorshipRequests: this.alumni.countMentorshipRequests(),
        feedPosts: feedPosts.length,
        meetups: meetups.length,
        meetupSlotBookings: this.alumni.countSlotBookings(),
        careerDistribution: [...industryCounts.entries()]
          .map(([industry, count]) => ({ industry, count }))
          .sort((a, b) => b.count - a.count),
      },
      research: {
        totalProjects: researchProjects.length,
        activeProjects: researchProjects.filter((p) => p.status === 'active').length,
        completedProjects: researchProjects.filter((p) => p.status === 'completed').length,
        openRaPositions: raOpenings.filter((o) => o.status === 'open').length,
        totalRaApplications: raApps.length,
        byDepartment: [...deptProjectCounts.entries()]
          .map(([departmentName, projectCount]) => ({ departmentName, projectCount }))
          .sort((a, b) => b.projectCount - a.projectCount),
      },
    };
  }
}

export class AdminAnalyticsService {
  constructor(private readonly dataSource: AnalyticsDataSource) {}

  getSummary(): Promise<AdminAnalyticsDto> {
    return this.dataSource.getSummary();
  }
}
